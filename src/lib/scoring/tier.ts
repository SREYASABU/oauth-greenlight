/**
 * Turns the gates a guide found into the verdict at the top of the page:
 * difficulty range, calendar wait, cost, biggest blocker and confidence.
 *
 * Why a range and not one number: difficulty depends on what you ask for.
 * Google Calendar read access is easy; reading Gmail needs weeks and a paid
 * security check. So the low end comes from gates every app hits, and the
 * high end from gates that only some apps hit ("conditional").
 */
import type { Claim, Gate, GateKind, Range, Source, Verdict } from "@/lib/schema/guide";

export const TIER_LABELS: Record<number, string> = {
  1: "Easy",
  2: "Fairly easy",
  3: "Medium",
  4: "Hard",
  5: "Very hard",
};

/** Guides saved before the labels were renamed still start their reasons with the old words. */
const OLD_TIER_WORDS: Record<string, string> = { Moderate: TIER_LABELS[2], Involved: TIER_LABELS[3] };
export function currentTierWords(reason: string): string {
  return reason.replace(/^(Moderate|Involved):/, (_, w: string) => `${OLD_TIER_WORDS[w]}:`);
}

const BASE_LEVEL: Record<GateKind, number> = {
  none: 1,
  customer_admin_approval: 2,
  user_threshold: 2,
  business_verification: 3,
  provider_review: 3,
  marketplace_review: 3,
  paid_audit: 5,
  partner_gate: 5,
};

const KIND_LABELS: Record<GateKind, string> = {
  none: "no review needed",
  customer_admin_approval: "each customer's admin must allow it",
  user_threshold: "user limit before review",
  provider_review: "provider review",
  marketplace_review: "marketplace review",
  business_verification: "business verification",
  paid_audit: "paid security assessment",
  partner_gate: "partner programme approval",
};

/** Gates that mean somebody else has to say yes, so they add calendar time. */
const WAITING_KINDS: GateKind[] = [
  "provider_review",
  "marketplace_review",
  "business_verification",
  "paid_audit",
  "partner_gate",
];

export function gateLevel(gate: Gate): number {
  let level = BASE_LEVEL[gate.kind];
  // A review that can take more than two weeks is harder to plan around.
  if ((gate.kind === "provider_review" || gate.kind === "marketplace_review") && gate.waitDays && gate.waitDays.max > 14) {
    level = 4;
  }
  return level;
}

/**
 * One row of the "Why <level>?" table on the Overview page: when it applies,
 * how hard the app is then, and the steps behind it. Steps every app hits share
 * one "Every app" row; each step that only some apps hit gets its own row.
 */
export type RatingRow = { when: string; level: number; gates: Gate[]; setsRating: boolean };

/** "Only if you request X. More detail." becomes "If you request X." */
export function whenItApplies(gate: Gate): string {
  if (gate.unclear) return "Unclear if every app needs this";
  if (!gate.conditional) return "Every app";
  const first = gate.appliesWhen.trim().split(/(?<=\.)\s+(?=[A-Z])/)[0] ?? "";
  const text = first.replace(/^only\s+/i, "").trim();
  return text ? text[0].toUpperCase() + text.slice(1) : "Only some apps";
}

/** The rows, easiest first. A row's level never goes below what every app faces, or above the rating shown. */
export function ratingRows(gates: Gate[], tier: Range): RatingRow[] {
  const clamp = (n: number) => Math.min(tier.max, Math.max(tier.min, n));
  const always = gates.filter((g) => !g.conditional);
  const rows: RatingRow[] = always.length ? [{ when: "Every app", level: tier.min, gates: always, setsRating: false }] : [];
  const some = gates
    .filter((g) => g.conditional)
    .map((g) => ({ when: whenItApplies(g), level: clamp(gateLevel(g)), gates: [g], setsRating: false }))
    .sort((a, b) => a.level - b.level);
  return [...rows, ...some].map((r) => ({ ...r, setsRating: r.level === tier.max }));
}

/** The steps that set the rating: the hardest ones, at most two. */
export function decidingSteps(rows: RatingRow[]): Gate[] {
  const top = rows.filter((r) => r.setsRating).flatMap((r) => r.gates);
  const max = Math.max(...top.map(gateLevel));
  return top.filter((g) => gateLevel(g) === max).slice(0, 2);
}

function isBacked(gate: Gate, claimsById: Map<string, Claim>): boolean {
  return gate.claimIds.some((id) => {
    const c = claimsById.get(id);
    return c !== undefined && c.status !== "uncertain";
  });
}

export function computeTier(gates: Gate[], claimsById: Map<string, Claim>): { tier: Range | null; reasons: string[] } {
  if (gates.length === 0) {
    return { tier: null, reasons: ["No information about review requirements was found, so difficulty is not rated."] };
  }
  if (!gates.some((g) => isBacked(g, claimsById))) {
    return { tier: null, reasons: ["None of the review requirements could be backed by a source, so difficulty is not rated."] };
  }
  const always = gates.filter((g) => !g.conditional);
  const min = always.length ? Math.max(...always.map(gateLevel)) : 1;
  const max = Math.max(min, ...gates.map(gateLevel));
  const reasons = [...gates]
    .sort((a, b) => gateLevel(b) - gateLevel(a))
    .map((g) => {
      const when = g.conditional ? ` (only ${g.appliesWhen.replace(/^only\s+/i, "")})` : "";
      return `${TIER_LABELS[gateLevel(g)]}: ${g.title}, ${KIND_LABELS[g.kind]}${when}`;
    });
  return { tier: { min, max }, reasons };
}

function calendar(gates: Gate[]): { days: Range | null; note: string | null } {
  const waiting = gates.filter((g) => WAITING_KINDS.includes(g.kind));
  if (waiting.length === 0) return { days: { min: 0, max: 0 }, note: "No provider review was found." };
  const known = waiting.filter((g) => g.waitDays);
  const missing = waiting.filter((g) => !g.waitDays);
  // Best case: the longest wait that every app faces. Worst case: every review, one after another.
  const alwaysKnown = known.filter((g) => !g.conditional);
  const min = alwaysKnown.length ? Math.max(...alwaysKnown.map((g) => g.waitDays!.min)) : 0;
  const max = known.reduce((sum, g) => sum + g.waitDays!.max, 0);
  const notes: string[] = [];
  if (known.length) notes.push("Best case is the longest review every app needs; worst case is every review back to back.");
  if (missing.length) notes.push(`No published wait for: ${missing.map((g) => g.title).join("; ")}.`);
  return { days: known.length ? { min, max: Math.max(min, max) } : null, note: notes.join(" ") || null };
}

function costText(gates: Gate[]): string {
  const priced = gates.filter((g) => g.cost);
  const unpriced = gates.filter((g) => g.kind === "paid_audit" && !g.cost);
  if (priced.length === 0 && unpriced.length === 0) return "No fees found";
  const parts = priced.map((g) => {
    const c = g.cost!;
    if (c.usdMax === 0) return `${g.title} is free`;
    const amount = c.usdMin === c.usdMax ? `$${c.usdMin.toLocaleString()}` : `$${c.usdMin.toLocaleString()}–$${c.usdMax.toLocaleString()}`;
    const per = c.recurrence === "yearly" ? " a year" : c.recurrence === "per_attempt" ? " per attempt" : "";
    return `${amount}${per}${g.conditional ? " if you need it" : ""}`;
  });
  for (const g of unpriced) parts.push(`${g.title}: price not published`);
  return parts.join("; ");
}

function confidence(gates: Gate[], claimsById: Map<string, Claim>, sources: Source[]) {
  const reasons: string[] = [];
  let score = 0;
  if (gates.some((g) => isBacked(g, claimsById))) score++;
  else reasons.push("Review requirements are not backed by a source.");
  const waiting = gates.filter((g) => WAITING_KINDS.includes(g.kind));
  if (waiting.every((g) => g.waitDays)) score++;
  else reasons.push("Some review waits are not published.");
  // A third-party guide can describe a process the provider has since changed (Spotify, Dec 2026).
  const thirdPartyOnly = waiting.filter((g) => g.claimIds.length > 0 && g.claimIds.every((id) => claimsById.get(id)?.status === "third_party"));
  if (thirdPartyOnly.length) {
    score = Math.max(0, score - 1);
    reasons.push(`Only a third-party page describes ${thirdPartyOnly.map((g) => g.title).join(" and ")}, and it may be out of date.`);
  }
  if (gates.filter((g) => g.kind === "paid_audit").every((g) => g.cost)) score++;
  else reasons.push("A required assessment has no published price.");
  if (sources.filter((s) => s.publisher === "official" && s.readOk).length >= 2) score++;
  else reasons.push("Fewer than two of the provider's own pages could be read.");
  const level = score === 4 ? "high" : score >= 2 ? "medium" : "low";
  return { level: level as Verdict["confidence"], reasons };
}

export function computeVerdict(input: {
  gates: Gate[];
  claims: Claim[];
  sources: Source[];
  handsOn: Range | null;
}): Verdict {
  const claimsById = new Map(input.claims.map((c) => [c.id, c]));
  const { tier, reasons } = computeTier(input.gates, claimsById);
  const cal = calendar(input.gates);
  const conf = confidence(input.gates, claimsById, input.sources);
  const hardest = [...input.gates].sort((a, b) => gateLevel(b) - gateLevel(a))[0];
  const biggestBlocker = hardest
    ? hardest.kind === "none"
      ? "Nothing found that blocks external users"
      : `${hardest.title}${hardest.conditional ? " (only in some cases)" : ""}`
    : "Unknown";
  return {
    tier,
    tierReasons: reasons,
    handsOnMinutes: input.handsOn,
    calendarDays: cal.days,
    calendarNote: cal.note,
    cost: costText(input.gates),
    biggestBlocker,
    confidence: conf.level,
    confidenceReasons: conf.reasons,
  };
}

/** Turns a wait in the provider's units into calendar days. */
export function toCalendarDays(n: number, unit: "business_days" | "days" | "weeks"): number {
  if (unit === "weeks") return n * 7;
  if (unit === "business_days") return Math.ceil((n * 7) / 5);
  return n;
}
