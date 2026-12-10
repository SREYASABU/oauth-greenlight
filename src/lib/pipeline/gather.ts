/**
 * The research steps of the live agent: identify the app, then gather
 * evidence (searches, page reads, probes) and pick the useful passages.
 * Plain code except for one AI call in identify().
 */
import { generateJson } from "@/lib/llm/client";
import { IDENTIFY_INSTRUCTIONS, IdentifySchema, identifyPrompt, type Identity } from "@/lib/llm/prompts";
import { webSearch, type SearchResult } from "@/lib/research/search";
import { readPage, type PageRead } from "@/lib/research/read";
import { dateFromText, dateFromUrl, isBlogPost, isOld, OLD_AFTER_YEARS } from "@/lib/research/dates";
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

/** One key per page: the plain-text twin (page.md) and an English locale segment (/en/, /en-us/) count as the same page. */
export function dedupeKey(url: string): string {
  try {
    const u = new URL(url);
    const path = u.pathname.replace(/\/(en|en-us|en-gb)(?=\/)/i, "").replace(/\.md$/i, "").replace(/\/$/, "");
    return `${u.hostname.replace(/^www\./, "")}${path}`.toLowerCase();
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

  // Docs before blog posts: a blog post describes the setup on the day it was written.
  const all = [...candidates.values()];
  const docsFirst = (list: Candidate[]) => [...list.filter((c) => !isBlogPost(c.url)), ...list.filter((c) => isBlogPost(c.url))];
  const picks = [...docsFirst(all.filter((c) => c.official)).slice(0, 7), ...docsFirst(all.filter((c) => !c.official)).slice(0, 3)];
  ctx.log(`Reading ${picks.length} pages (${picks.filter((p) => p.official).length} from ${identity.providerName}'s own sites)…`);

  const reads = await Promise.all(picks.map((c) => readPage(c.url, { searchText: c.rawContent ?? undefined, searchTitle: c.title })));
  const probes = await probesPromise;
  ctx.log(probes.length ? `Probe found OAuth metadata at ${probes.map((p) => new URL(p.url).hostname).join(", ")}.` : "No public OAuth metadata document found.");
  return buildEvidence(identity, reads, probes, undefined, ctx.log);
}

/** Old blog posts are skipped only if at least this many other pages were read. */
const MIN_PAGES_WITHOUT_OLD = 3;

/** The page's date: from its HTML or reader, its address, or (for blog posts) the top of its text. */
function pageDate(r: PageRead): string | null {
  return r.published ?? dateFromUrl(r.url) ?? (isBlogPost(r.url) && r.ok ? dateFromText(r.text) : null);
}

export function buildEvidence(
  identity: Identity,
  reads: PageRead[],
  probes: Probe[],
  existing?: Evidence,
  log?: (message: string) => void,
  today: Date = new Date(),
): Evidence {
  const sources: Source[] = existing ? [...existing.sources] : [];
  const snapshots = existing ? new Map(existing.snapshots) : new Map<string, string>();
  const known = new Set(sources.map((s) => dedupeKey(s.url)));
  const now = today.toISOString();

  // Skip blog posts older than OLD_AFTER_YEARS, unless they are nearly all we have.
  const dates = new Map(reads.map((r) => [r.url, pageDate(r)]));
  const old = reads.filter((r) => r.ok && isBlogPost(r.url) && dates.get(r.url) && isOld(dates.get(r.url)!, today));
  const others = sources.filter((s) => s.readOk).length + reads.filter((r) => r.ok && !old.includes(r)).length;
  const skip = new Set(others >= MIN_PAGES_WITHOUT_OLD ? old.map((r) => r.url) : []);
  if (skip.size) {
    const years = [...skip].map((u) => dates.get(u)!.slice(0, 4)).sort();
    log?.(`Skipped ${skip.size} blog post${skip.size === 1 ? "" : "s"} from ${years[0]}${years.at(-1) !== years[0] ? `–${years.at(-1)}` : ""}: older than ${OLD_AFTER_YEARS} years, so possibly out of date.`);
  }

  for (const r of reads) {
    if (known.has(dedupeKey(r.url)) || skip.has(r.url)) continue;
    known.add(dedupeKey(r.url));
    const id = `s${sources.length + 1}`;
    sources.push({
      id,
      url: r.url,
      title: r.title.slice(0, 160),
      publisher: classifyPublisher(r.url, identity.providerDomain, identity.docsDomains),
      fetchedAt: now,
      via: r.via,
      readOk: r.ok,
      publishedOn: dates.get(r.url) ?? null,
    });
    if (r.ok) snapshots.set(id, r.text);
  }
  const raw = sources
    .filter((s) => snapshots.has(s.id))
    // Blog posts score like third-party pages, so the provider's docs win when both cover a question.
    .flatMap((s) => splitPassages(snapshots.get(s.id)!, s.id).map((p) => scorePassage(p, s.publisher === "official" && !isBlogPost(s.url))));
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
  return buildEvidence(identity, reads, [], evidence, ctx.log);
}
