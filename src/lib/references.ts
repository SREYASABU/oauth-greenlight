/**
 * The numbered References list behind every guide, and the number each
 * statement points to. One sequence, in this order:
 *   1. the pages the guide was written from;
 *   2. live checks: calls to the provider's public OAuth address, and our
 *      hand tests in the provider's console.
 * Every statement on the Overview and Steps pages shows "[n]" for one of these.
 * Client components get plain number maps, worked out on the server.
 */
import type { Claim, Guide } from "@/lib/schema/guide";
import { isBlogPost, isOld } from "@/lib/research/dates";

export interface SourceRef {
  n: number;
  title: string;
  url: string;
  origin: "provider" | "third_party";
  /** Blog posts describe one day; docs are kept up to date. */
  blog: boolean;
  /** The page's own date, when we could tell. */
  datedOn: string | null;
  /** Dated more than two years before we read it. */
  old: boolean;
  readOn: string;
  readOk: boolean;
}

export interface CheckRef {
  n: number;
  kind: "probe" | "hand";
  url: string | null;
  on: string;
  /** What happened, in a few words. */
  result: string;
}

/** "2026-12-07" from a hand-test note like "Hand test, 2026-12-07: …". */
function handTestDate(claim: Claim): string | null {
  return claim.quote?.match(/^Hand test, (\d{4}-\d{2}-\d{2})/)?.[1] ?? null;
}

/** The probe address a live-check claim came from: its quote starts with "<url> → …". */
function probeUrl(claim: Claim): string | null {
  return claim.quote?.split(" → ")[0] ?? null;
}

export interface References {
  sources: SourceRef[];
  checks: CheckRef[];
  /** Claim id → the reference number it points to. Claims with nothing to point to are left out. */
  claim: Record<string, number>;
  /** Source id → its reference number. */
  source: Record<string, number>;
}

export function buildReferences(guide: Pick<Guide, "sources" | "probes" | "claims" | "app">): References {
  let n = 0;
  const sources: SourceRef[] = guide.sources.map((s) => ({
    n: ++n,
    title: s.title,
    url: s.url,
    origin: s.publisher === "official" ? "provider" : "third_party",
    blog: isBlogPost(s.url),
    datedOn: s.publishedOn ?? null,
    old: Boolean(s.publishedOn && isOld(s.publishedOn, new Date(s.fetchedAt))),
    readOn: s.fetchedAt,
    readOk: s.readOk,
  }));
  const sourceNo = Object.fromEntries(guide.sources.map((s, i) => [s.id, i + 1]));

  const checks: CheckRef[] = [];
  const probeNo: Record<string, number> = {};
  for (const p of guide.probes) {
    probeNo[p.url] = ++n;
    checks.push({ n, kind: "probe", url: p.url, on: p.checkedAt, result: p.ok ? "Answered with its OAuth details" : `No OAuth details (${p.httpStatus ?? "no answer"})` });
  }
  const handNo: Record<string, number> = {};
  for (const date of [...new Set(guide.claims.filter((c) => c.status === "attempted").map(handTestDate))]) {
    if (!date) continue;
    handNo[date] = ++n;
    checks.push({ n, kind: "hand", url: guide.app.consoleUrl, on: date, result: `We followed this guide by hand in ${guide.app.provider}'s console` });
  }

  const claim: Record<string, number> = {};
  for (const c of guide.claims) {
    const num =
      (c.sourceId ? sourceNo[c.sourceId] : undefined) ??
      (c.status === "probed" ? probeNo[probeUrl(c) ?? ""] : undefined) ??
      (c.status === "attempted" ? handNo[handTestDate(c) ?? ""] : undefined);
    if (num) claim[c.id] = num;
  }
  return { sources, checks, claim, source: sourceNo };
}
