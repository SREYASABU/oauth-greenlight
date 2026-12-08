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
  2: "Moderate",
  3: "Involved",
  4: "Hard",
  5: "Very hard",
};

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
