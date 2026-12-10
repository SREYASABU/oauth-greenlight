/**
 * The live agent, start to finish. A fixed set of steps (not an open-ended
 * loop), so a run is predictable, fits free usage limits, and finishes
 * inside the hosting time limit:
 *
 *   identify (AI) -> gather (code) -> follow up (code) -> write (AI) -> check (code)
 *
 * Saving is left to the caller (the API route or the command-line script).
 */
import { generateJson, NoModelAvailableError } from "@/lib/llm/client";
import { SYNTH_INSTRUCTIONS, synthPrompt, type Identity } from "@/lib/llm/prompts";
import { DraftSchema, type Draft, type EvidenceItem } from "@/lib/schema/draft";
import type { Guide } from "@/lib/schema/guide";
import { QUESTIONS } from "@/lib/research/passages";
import { hostOf, officialDomains, parseUserInput, registrableDomain, slugify } from "@/lib/research/urls";
import { lookupComposio } from "@/lib/composio";
import { finalize } from "./finalize";
import { followUp, gather, identify, type Evidence } from "./gather";

export type StepId = "identify" | "gather" | "followup" | "write" | "check";

export type ProgressEvent =
  | { type: "step"; step: StepId; status: "running" | "done" | "skipped" | "failed"; detail?: string }
  | { type: "log"; message: string }
  | { type: "candidates"; candidates: { name: string; domain: string; description: string }[] }
  | { type: "done"; slug: string }
  | { type: "error"; code: string; message: string }
  | { type: "ping" };

export class NotAnAppError extends Error {}

const BUDGET_MS = 240_000; // stop well before the 300-second hosting limit
const SKIP_FOLLOWUP_AFTER_MS = 110_000;

export function liveSlug(base: string): string {
  return `${base}-${Math.random().toString(36).slice(2, 6)}`;
}

/** A guide made only of raw evidence, used when every AI model is out of free quota. */
function evidenceOnlyGuide(identity: Identity, ev: Evidence, slug: string, base: string, runLog: string[], started: number): Guide {
  const draft: Draft = {
    productName: identity.productName,
    providerName: identity.providerName,
    website: `https://${identity.providerDomain}`,
    consoleUrl: null,
    docsUrl: ev.sources.find((s) => s.publisher === "official" && s.readOk)?.url ?? null,
    authModel: "unknown",
    summary:
      "The AI writing step was unavailable (the free AI models were busy or out of quota), so this page shows the raw evidence the agent gathered, grouped by question. Nothing below has been interpreted.",
    ownTeamShortcutText: null,
    ownTeamShortcutCite: [],
    stages: [],
    gates: [],
    steps: [],
    requirements: [],
    blockers: [],
    whileWaiting: [],
    unknowns: [],
  };
  const guide = finalize({
    draft, evidence: [], sources: ev.sources, probes: ev.probes, slug, baseSlug: base, origin: "live",
    reviewed: null, model: null, durationMs: Date.now() - started, runLog, allowedDomains: officialDomains(identity.providerDomain, identity.docsDomains),
  });
  const evidencePassages = QUESTIONS.flatMap((q) =>
    ev.passages.filter((p) => p.questions.includes(q.id)).slice(0, 2).map((p) => ({ question: q.label, sourceId: p.sourceId, text: p.text })),
  );
  return { ...guide, meta: { ...guide.meta, mode: "evidence_only", evidencePassages } };
}

/** Which app the agent took the search to mean, and what else it could have meant ("Not the app you meant?"). */
export function identifiedAs(rawInput: string, identity: Identity): NonNullable<Guide["meta"]["identified"]> {
  const same = (name: string) => name.trim().toLowerCase() === identity.productName.trim().toLowerCase();
  const alternatives = identity.candidates
    .filter((c) => c.name && !same(c.name))
    .map((c) => {
      const host = hostOf(/^https?:\/\//i.test(c.domain) ? c.domain : `https://${c.domain}`);
      return { name: c.name.slice(0, 80), domain: host ? registrableDomain(host) : "", description: c.description.slice(0, 120) };
    })
    .slice(0, 3);
  return { input: rawInput.trim().slice(0, 80), description: identity.productDescription.slice(0, 120), alternatives };
}

export async function investigate(rawInput: string, emit: (e: ProgressEvent) => void, opts: { choice?: string } = {}): Promise<Guide | null> {
  const started = Date.now();
  const deadline = started + BUDGET_MS;
  const runLog: string[] = [];
  const log = (message: string) => {
    runLog.push(`${Math.round((Date.now() - started) / 1000)}s ${message}`);
    emit({ type: "log", message });
  };
  const ctx = { deadline, log };

  // 1. Identify
  const { query, domain } = parseUserInput(opts.choice ?? rawInput);
  emit({ type: "step", step: "identify", status: "running" });
  const { identity, model: idModel } = await identify(query, domain, ctx);
  if (!identity.isSoftwareProduct) throw new NotAnAppError(`"${rawInput}" does not look like a software product or online service.`);
  if (identity.ambiguous && identity.candidates.length > 1 && !opts.choice) {
    emit({ type: "step", step: "identify", status: "done", detail: "Several products match" });
    emit({ type: "candidates", candidates: identity.candidates.slice(0, 3) });
    return null;
  }
  const what = identity.productDescription ? `, ${identity.productDescription}` : "";
  emit({ type: "step", step: "identify", status: "done", detail: `${identity.productName}${what} (OAuth apps from ${identity.providerName}, ${identity.providerDomain})` });
  const identified = identifiedAs(rawInput, identity);

  // 2. Gather
  emit({ type: "step", step: "gather", status: "running" });
  let ev = await gather(identity, ctx);
  emit({ type: "step", step: "gather", status: "done", detail: `${ev.sources.filter((s) => s.readOk).length} pages read, ${ev.passages.length} useful passages, ${ev.probes.length} live probe(s)` });

  // 3. Follow up on questions with no evidence
  if (Date.now() - started < SKIP_FOLLOWUP_AFTER_MS) {
    emit({ type: "step", step: "followup", status: "running" });
    // Count pages, not passages: the passage list is capped, so it can stay the same size while better passages replace weaker ones.
    const before = ev.sources.filter((s) => s.readOk).length;
    ev = await followUp(identity, ev, ctx);
    const added = ev.sources.filter((s) => s.readOk).length - before;
    emit({ type: "step", step: "followup", status: "done", detail: added > 0 ? `${added} more page${added === 1 ? "" : "s"} read` : "No new pages needed or found" });
  } else {
    emit({ type: "step", step: "followup", status: "skipped", detail: "Skipped to stay within the time limit" });
  }

  const base = slugify(identity.productName);
  const slug = liveSlug(base);
  const composio = lookupComposio(identity.productName, identity.providerName);

  // 4. Write
  emit({ type: "step", step: "write", status: "running" });
  let draft: Draft;
  let model: string;
  try {
    const result = await generateJson({
      schema: DraftSchema,
      instructions: SYNTH_INSTRUCTIONS,
      // Groq's free tier allows far fewer tokens per minute, so it gets the 10 best passages only.
      prompt: (provider) =>
        synthPrompt({ identity, passages: ev.passages, sources: ev.sources, probes: ev.probes, composioManaged: composio.managed, maxPassages: provider === "groq" ? 10 : 40 }),
      // On 2026-12-06 Gemini 3.8 Flash finished within 90 s in 2 of 9 tries (10 s and 89 s); the rest
      // timed out or were "unavailable". 60 s keeps the quick successes without a long wait on an
      // overloaded model, and "best" then drops straight to the fast Lite models.
      timeoutMs: 60_000,
      deadline,
      prefer: "best",
      onAttempt: log,
    });
    draft = result.output;
    model = result.model;
  } catch (err) {
    if (err instanceof NoModelAvailableError) {
      log(err.message);
      emit({ type: "step", step: "write", status: "failed", detail: "AI busy or out of quota; showing raw evidence instead" });
      const raw = evidenceOnlyGuide(identity, ev, slug, base, runLog, started);
      return { ...raw, meta: { ...raw.meta, identified } };
    }
    throw err;
  }
  emit({ type: "step", step: "write", status: "done", detail: "Draft written" });

  // 5. Check
  emit({ type: "step", step: "check", status: "running" });
  const evidence: EvidenceItem[] = ev.passages.map((p) => ({ id: p.id, kind: "passage", sourceId: p.sourceId, text: p.text, found: true }));
  const guide = finalize({
    draft, evidence, sources: ev.sources, probes: ev.probes, slug, baseSlug: base, origin: "live", reviewed: null,
    model: `${idModel} + ${model}`, durationMs: Date.now() - started, runLog,
    allowedDomains: officialDomains(identity.providerDomain, identity.docsDomains),
  });
  const counts = guide.claims.reduce<Record<string, number>>((acc, c) => ({ ...acc, [c.status]: (acc[c.status] ?? 0) + 1 }), {});
  emit({
    type: "step", step: "check", status: "done",
    detail: `${guide.claims.length} claims: ${counts.probed ?? 0} probed, ${(counts.official ?? 0) + (counts.third_party ?? 0)} sourced, ${counts.uncertain ?? 0} uncertain`,
  });
  return { ...guide, meta: { ...guide.meta, identified } };
}
