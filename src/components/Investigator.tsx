"use client";
/**
 * The search box and the live run. Type an app name or website:
 *  1. we check for a library guide or an earlier live guide (you choose);
 *  2. otherwise the agent runs live and streams each step here;
 *  3. when it finishes you land on the new guide's permanent page.
 * If the stream drops (flaky network, hosting timeout), we poll for the
 * saved guide, because the server saves it before sending "done".
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { ProgressEvent, StepId } from "@/lib/pipeline/run";

const STEPS: { id: StepId; label: string; how: string }[] = [
  { id: "identify", label: "Work out which app and provider you mean", how: "AI call 1" },
  { id: "gather", label: "Search and read the provider's docs, and probe its OAuth address", how: "code" },
  { id: "followup", label: "Fill gaps with targeted searches", how: "code" },
  { id: "write", label: "Write the guide, citing numbered passages", how: "AI call 2" },
  { id: "check", label: "Check every quote and number, label the evidence, rate difficulty", how: "code" },
];

type StepStatus = "waiting" | "running" | "done" | "skipped" | "failed";
interface Lookup {
  library: { slug: string; name: string } | null;
  live: { slug: string; name: string; generatedAt: string } | null;
}
type Candidate = { name: string; domain: string; description: string };

export function Investigator({ autoRun }: { autoRun?: string }) {
  const router = useRouter();
  const [query, setQuery] = useState(autoRun ?? "");
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<Record<string, StepStatus>>({});
  const [details, setDetails] = useState<Record<string, string>>({});
  const [log, setLog] = useState<string[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const started = useRef(0);
  const autoStarted = useRef(false);
  /** When a run ends early, stop the spinner on whichever step was running. */
  const settle = (to: StepStatus) =>
    setStatus((s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v === "running" ? to : v])));

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setElapsed(Math.round((Date.now() - started.current) / 1000)), 500);
    return () => clearInterval(t);
  }, [running]);

  /** After a dropped stream: look for a live guide saved after this run started. */
  const recover = useCallback(
    async (q: string) => {
      for (let i = 0; i < 24; i++) {
        await new Promise((r) => setTimeout(r, 5000));
        const res = await fetch(`/api/lookup?q=${encodeURIComponent(q)}`).then((r) => r.json() as Promise<Lookup>).catch(() => null);
        if (res?.live && Date.parse(res.live.generatedAt) >= started.current - 1000) {
          router.push(`/g/${res.live.slug}`);
          return;
        }
      }
      setRunning(false);
      setError("Lost the connection to the agent and no saved guide appeared. Please try again.");
    },
    [router],
  );

  const run = useCallback(
    async (q: string, choice?: string) => {
      setLookup(null);
      setCandidates([]);
      setError(null);
      setLog([]);
      setStatus({});
      setDetails({});
      setRunning(true);
      started.current = Date.now();
      setElapsed(0);
      let finished = false;
      try {
        const res = await fetch("/api/investigate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ query: q, choice }),
        });
        if (!res.ok || !res.body) {
          const body = await res.json().catch(() => null);
          throw new Error(body?.error ?? `The server answered ${res.status}.`);
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.trim()) continue;
            const e = JSON.parse(line) as ProgressEvent;
            if (e.type === "step") {
              setStatus((s) => ({ ...s, [e.step]: e.status }));
              if (e.detail) setDetails((d) => ({ ...d, [e.step]: e.detail! }));
            } else if (e.type === "log") {
              setLog((l) => [...l, e.message]);
            } else if (e.type === "candidates") {
              finished = true;
              settle("done");
              setCandidates(e.candidates);
              setRunning(false);
            } else if (e.type === "error") {
              finished = true;
              settle("failed");
              setError(e.message);
              setRunning(false);
            } else if (e.type === "done") {
              finished = true;
              router.push(`/g/${e.slug}`);
            }
          }
        }
      } catch (err) {
        if (!finished && err instanceof Error && !/network|fetch|aborted|terminated/i.test(err.message)) {
          finished = true;
          settle("failed");
          setError(err.message);
          setRunning(false);
        }
      }
      if (!finished) recover(q);
    },
    [recover, router],
  );

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    start(query.trim());
  };

  /** Opens a saved guide if there is one (with the option to run live anyway); otherwise runs live. */
  const start = async (q: string) => {
    if (!q || running) return;
    const res = await fetch(`/api/lookup?q=${encodeURIComponent(q)}`).then((r) => r.json() as Promise<Lookup>).catch(() => null);
    if (res && (res.library || res.live)) setLookup(res);
    else run(q);
  };

  useEffect(() => {
    if (autoRun && !autoStarted.current) {
      autoStarted.current = true;
      run(autoRun);
    }
  }, [autoRun, run]);

  const examples = ["Shopify", "Xero", "Notion", "zoom.us"];

  return (
    <div>
      <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          maxLength={200}
          placeholder="An app name or website, e.g. Shopify or xero.com"
          aria-label="App name or website"
          className="flex-1 rounded-xl border border-stone-300 bg-white px-4 py-3 text-base shadow-sm focus:border-emerald-500 focus:outline-none"
          disabled={running}
        />
        <button
          type="submit"
          disabled={running || !query.trim()}
          className="rounded-xl bg-emerald-600 px-5 py-3 font-medium text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
        >
          {running ? "Investigating…" : "Get the guide"}
        </button>
      </form>
      {!running && !lookup && !error && candidates.length === 0 ? (
        <p className="mt-2 text-sm text-stone-500">
          Try one that is not in the library:{" "}
          {examples.map((x, i) => (
            <span key={x}>
              {i > 0 ? ", " : ""}
              <button type="button" className="underline hover:text-stone-800" onClick={() => {
                  setQuery(x);
                  start(x);
                }}>
                {x}
              </button>
            </span>
          ))}
          . A live run takes one to two minutes.
        </p>
      ) : null}

      {lookup ? (
        <div className="mt-4 rounded-xl border border-stone-200 bg-white p-4 text-sm">
          <p className="font-medium">We already have a guide for this.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {lookup.library ? (
              <a href={`/g/${lookup.library.slug}`} className="rounded-lg bg-stone-900 px-3 py-1.5 font-medium text-white">
                Open the library guide for {lookup.library.name}
              </a>
            ) : null}
            {lookup.live ? (
              <a href={`/g/${lookup.live.slug}`} className="rounded-lg border border-stone-300 px-3 py-1.5 font-medium">
                Open the live guide from {lookup.live.generatedAt.slice(0, 10)}
              </a>
            ) : null}
            <button type="button" onClick={() => run(query.trim())} className="rounded-lg border border-emerald-500 px-3 py-1.5 font-medium text-emerald-700">
              Watch the agent research it live
            </button>
          </div>
        </div>
      ) : null}

      {candidates.length ? (
        <div className="mt-4 rounded-xl border border-stone-200 bg-white p-4 text-sm">
          <p className="font-medium">That name could mean more than one app. Which one?</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {candidates.map((c) => (
              <button
                key={c.name + c.domain}
                type="button"
                onClick={() => run(query.trim(), c.name)}
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-left hover:border-emerald-500"
              >
                <span className="font-medium">{c.name}</span> <span className="text-stone-500">· {c.domain}</span>
                {c.description ? <span className="block text-xs text-stone-500">{c.description}</span> : null}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {running || Object.keys(status).length ? (
        <div className="mt-4 rounded-xl border border-stone-200 bg-white p-4">
          <div className="flex items-baseline justify-between">
            <p className="font-medium">The agent at work</p>
            <span className="tabular-nums text-sm text-stone-500">{elapsed} s</span>
          </div>
          <ol className="mt-3 space-y-2">
            {STEPS.map((s) => {
              const st = status[s.id] ?? "waiting";
              const icon = { waiting: "○", running: "◐", done: "●", skipped: "–", failed: "×" }[st];
              const color = { waiting: "text-stone-300", running: "text-emerald-500 animate-pulse", done: "text-emerald-600", skipped: "text-stone-400", failed: "text-red-600" }[st];
              return (
                <li key={s.id} className="flex gap-3 text-sm">
                  <span className={`w-4 shrink-0 text-center ${color}`} aria-hidden>
                    {icon}
                  </span>
                  <div className="min-w-0">
                    <span className={st === "waiting" ? "text-stone-400" : ""}>{s.label}</span>{" "}
                    <span className="text-xs text-stone-400">({s.how})</span>
                    {details[s.id] ? <div className="text-xs text-stone-500">{details[s.id]}</div> : null}
                  </div>
                </li>
              );
            })}
          </ol>
          {log.length ? (
            <details className="mt-3" open={running}>
              <summary className="cursor-pointer text-xs text-stone-500">Live log ({log.length})</summary>
              <ol className="mt-1 max-h-48 space-y-0.5 overflow-y-auto font-mono text-xs text-stone-600">
                {log.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ol>
            </details>
          ) : null}
        </div>
      ) : null}

      {error ? <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p> : null}
    </div>
  );
}
