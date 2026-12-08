/**
 * The research steps of the live agent: identify the app, then gather
 * evidence (searches, page reads, probes) and pick the useful passages.
 * Plain code except for one AI call in identify().
 */
import { generateJson } from "@/lib/llm/client";
import { IDENTIFY_INSTRUCTIONS, IdentifySchema, identifyPrompt, type Identity } from "@/lib/llm/prompts";
import { webSearch, type SearchResult } from "@/lib/research/search";
import { readPage, type PageRead } from "@/lib/research/read";
import { probeProvider } from "@/lib/research/probe";
import { coverage, scorePassage, selectPassages, splitPassages, type Passage } from "@/lib/research/passages";
import { classifyPublisher, isSafePublicUrl, officialDomains, registrableDomain } from "@/lib/research/urls";
import type { Probe, Source } from "@/lib/schema/guide";

export interface Ctx {
  deadline: number;
  log: (message: string) => void;
}

export async function identify(input: string, pinnedDomain: string | null, ctx: Ctx): Promise<{ identity: Identity; model: string }> {
  let results: SearchResult[] = [];
  try {
    results = await webSearch(`${input} developer API OAuth app`, {
      maxResults: 6,
      includeDomains: pinnedDomain ? [pinnedDomain] : undefined,
    });
  } catch (err) {
    ctx.log(`Search failed (${err instanceof Error ? err.message : "error"}); identifying from the name alone.`);
  }
  const { output, model } = await generateJson({
    schema: IdentifySchema,
    instructions: IDENTIFY_INSTRUCTIONS,
    prompt: () => identifyPrompt(input, pinnedDomain, results),
    timeoutMs: 30_000,
    deadline: ctx.deadline,
    prefer: "fast",
    onAttempt: ctx.log,
  });
  const resultUrls = new Set(results.map((r) => r.url));
  const identity: Identity = {
    ...output,
    providerDomain: registrableDomain((pinnedDomain ?? output.providerDomain).replace(/^https?:\/\//, "").split("/")[0]),
    docsDomains: output.docsDomains.map((d) => registrableDomain(d.replace(/^https?:\/\//, "").split("/")[0])).slice(0, 3),
    // URLs must come from the search results, never from the model's memory.
    docUrls: output.docUrls.filter((u) => resultUrls.has(u) && isSafePublicUrl(u)).slice(0, 5),
    searchQueries: output.searchQueries.slice(0, 3),
  };
  return { identity, model };
}

interface Candidate {
  url: string;
  title: string;
  rawContent: string | null;
  official: boolean;
}

function dedupeKey(url: string): string {
  try {
    const u = new URL(url);
    return `${u.hostname}${u.pathname.replace(/\/$/, "")}`.toLowerCase();
  } catch {
    return url;
  }
}

export interface Evidence {
  sources: Source[];
  snapshots: Map<string, string>; // sourceId -> page text
  probes: Probe[];
  passages: Passage[];
}

/** Runs searches, reads up to `maxReads` pages and probes the provider, all in parallel where possible. */
export async function gather(identity: Identity, ctx: Ctx): Promise<Evidence> {
  const official = officialDomains(identity.providerDomain, identity.docsDomains);
  const probesPromise = probeProvider([identity.providerDomain, ...identity.docsDomains]);

  const queries = identity.searchQueries.length
    ? identity.searchQueries
    : [`${identity.providerName} create OAuth app`, `${identity.providerName} OAuth app review verification`];
  const searches = await Promise.allSettled([
    ...queries.map((q) => webSearch(q, { includeDomains: official, rawContent: true, maxResults: 5 })),
    webSearch(`${identity.providerName} OAuth app review approval how long developer experience`, { rawContent: true, maxResults: 4 }),
  ]);
  const results = searches.flatMap((s) => (s.status === "fulfilled" ? s.value : []));
  const failed = searches.filter((s) => s.status === "rejected").length;
  if (failed) ctx.log(`${failed} of ${searches.length} searches failed.`);

  const candidates = new Map<string, Candidate>();
  const add = (url: string, title: string, rawContent: string | null) => {
    if (!isSafePublicUrl(url)) return;
    const key = dedupeKey(url);
    if (candidates.has(key)) return;
    candidates.set(key, { url, title, rawContent, official: classifyPublisher(url, identity.providerDomain, identity.docsDomains) === "official" });
  };
  for (const u of identity.docUrls) add(u, u, null);
  for (const r of results) add(r.url, r.title, r.rawContent);

  const all = [...candidates.values()];
  const picks = [...all.filter((c) => c.official).slice(0, 7), ...all.filter((c) => !c.official).slice(0, 3)];
  ctx.log(`Reading ${picks.length} pages (${picks.filter((p) => p.official).length} from ${identity.providerName}'s own sites)…`);

  const reads = await Promise.all(picks.map((c) => readPage(c.url, { searchText: c.rawContent ?? undefined, searchTitle: c.title })));
  const probes = await probesPromise;
  ctx.log(probes.length ? `Probe found OAuth metadata at ${probes.map((p) => new URL(p.url).hostname).join(", ")}.` : "No public OAuth metadata document found.");
  return buildEvidence(identity, reads, probes);
}

export function buildEvidence(identity: Identity, reads: PageRead[], probes: Probe[], existing?: Evidence): Evidence {
  const sources: Source[] = existing ? [...existing.sources] : [];
  const snapshots = existing ? new Map(existing.snapshots) : new Map<string, string>();
  const known = new Set(sources.map((s) => dedupeKey(s.url)));
  const now = new Date().toISOString();
  for (const r of reads) {
    if (known.has(dedupeKey(r.url))) continue;
    const id = `s${sources.length + 1}`;
    sources.push({
      id,
      url: r.url,
      title: r.title.slice(0, 160),
      publisher: classifyPublisher(r.url, identity.providerDomain, identity.docsDomains),
      fetchedAt: now,
      via: r.via,
      readOk: r.ok,
    });
    if (r.ok) snapshots.set(id, r.text);
  }
  const raw = sources
    .filter((s) => snapshots.has(s.id))
    .flatMap((s) => splitPassages(snapshots.get(s.id)!, s.id).map((p) => scorePassage(p, s.publisher === "official")));
  return { sources, snapshots, probes: existing ? [...existing.probes, ...probes] : probes, passages: selectPassages(raw) };
}

const FOLLOW_UPS: Record<string, (provider: string) => string> = {
  review: (p) => `${p} OAuth app verification review process`,
  timeline: (p) => `${p} app review how long business days`,
  limits: (p) => `${p} OAuth unverified app user limit development mode`,
  requirements: (p) => `${p} app review requirements privacy policy`,
};

/** If key questions have no evidence yet, runs up to two targeted searches on the provider's own sites. */
export async function followUp(identity: Identity, evidence: Evidence, ctx: Ctx): Promise<Evidence> {
  const cov = coverage(evidence.passages);
  const missing = Object.keys(FOLLOW_UPS).filter((q) => (cov[q] ?? 0) === 0).slice(0, 2);
  if (missing.length === 0) {
    ctx.log("Every key question has at least one passage; no follow-up needed.");
    return evidence;
  }
  ctx.log(`No evidence yet for: ${missing.join(", ")}. Searching again…`);
  const official = officialDomains(identity.providerDomain, identity.docsDomains);
  const settled = await Promise.allSettled(
    missing.map((q) => webSearch(FOLLOW_UPS[q](identity.providerName), { includeDomains: official, rawContent: true, maxResults: 3 })),
  );
  const results = settled.flatMap((s) => (s.status === "fulfilled" ? s.value.slice(0, 2) : []));
  const reads = await Promise.all(results.map((r) => readPage(r.url, { searchText: r.rawContent ?? undefined, searchTitle: r.title })));
  return buildEvidence(identity, reads, [], evidence);
}
