/**
 * POST /api/investigate  { query: "Shopify", choice?: "Shopify (shopify.com)" }
 *
 * Runs the live agent and streams its progress as newline-delimited JSON:
 * one event per line ({"type":"step",...}, {"type":"log",...}, {"type":"done","slug":"..."}).
 * The guide is saved before the "done" event, so if the connection drops the
 * browser can still find it.
 */
import { investigate, NotAnAppError, type ProgressEvent } from "@/lib/pipeline/run";
import { NoModelAvailableError } from "@/lib/llm/client";
import { SearchUnavailableError } from "@/lib/research/search";
import { saveLiveGuide } from "@/lib/store/guides";
import { acquireRunLock, checkAndCountRun, releaseRunLock } from "@/lib/store/limits";

export const maxDuration = 300;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function errorEvent(err: unknown): ProgressEvent {
  if (err instanceof NotAnAppError) return { type: "error", code: "not_an_app", message: err.message };
  if (err instanceof NoModelAvailableError) return { type: "error", code: "ai_limit", message: "The free AI models are busy or out of quota right now. Saved guides still work, so try again in a few minutes." };
  if (err instanceof SearchUnavailableError) return { type: "error", code: "search_limit", message: `Web search is unavailable right now: ${err.message}` };
  return { type: "error", code: "failed", message: "Something went wrong during the run. Please try again." };
}

export async function POST(req: Request) {
  let body: { query?: unknown; choice?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Send JSON like {\"query\": \"Shopify\"}." }, { status: 400 });
  }
  const query = typeof body.query === "string" ? body.query.trim() : "";
  const choice = typeof body.choice === "string" ? body.choice.trim().slice(0, 120) : undefined;
  if (!query || query.length > 200) {
    return Response.json({ error: "Type an app name or website (up to 200 characters)." }, { status: 400 });
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const encoder = new TextEncoder();
      let open = true;
      const send = (e: ProgressEvent) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
        } catch {
          open = false; // the browser went away; keep working so the guide is still saved
        }
      };
      const heartbeat = setInterval(() => send({ type: "ping" }), 10_000);
      let lock: string | null = null;
      try {
        const allowed = await checkAndCountRun(ip);
        if (!allowed.ok) {
          send({ type: "error", code: "daily_limit", message: allowed.reason });
          return;
        }
        for (let i = 0; i < 12 && !lock; i++) {
          lock = await acquireRunLock();
          if (!lock) {
            if (i === 0) send({ type: "log", message: "Another live run is in progress (one at a time protects the free limits). Waiting…" });
            await sleep(5_000);
          }
        }
        if (!lock) {
          send({ type: "error", code: "busy", message: "Another live run is still going. Please try again in a minute." });
          return;
        }
        const guide = await investigate(query, send, { choice });
        if (guide) {
          await saveLiveGuide(guide);
          send({ type: "done", slug: guide.slug });
        }
      } catch (err) {
        console.error("investigate failed", err);
        send(errorEvent(err));
      } finally {
        clearInterval(heartbeat);
        if (lock) await releaseRunLock(lock);
        if (open) controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store",
      "x-accel-buffering": "no",
    },
  });
}
