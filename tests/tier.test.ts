import { describe, expect, it } from "vitest";
import { computeTier, computeVerdict, gateLevel, toCalendarDays } from "@/lib/scoring/tier";
import type { Claim, Gate, Source } from "@/lib/schema/guide";

function gate(partial: Partial<Gate> & Pick<Gate, "kind">): Gate {
  return {
    id: partial.id ?? `g-${partial.kind}`,
    stage: 3,
    title: partial.title ?? partial.kind,
    appliesWhen: "Always",
    conditional: false,
    waitDays: null,
    waitText: null,
    cost: null,
    userCap: null,
    claimIds: ["c1"],
    ...partial,
  };
}

const sourced: Claim = { id: "c1", text: "x", status: "official", sourceId: "s1", quote: "x", quoteCheck: "found", note: null };
const unsourced: Claim = { ...sourced, status: "uncertain", quoteCheck: "not_applicable" };
const claims = new Map([["c1", sourced]]);

describe("difficulty range", () => {
  it("is not rated when nothing was found", () => {
    expect(computeTier([], claims).tier).toBeNull();
  });

  it("is not rated when no gate is backed by a source", () => {
    expect(computeTier([gate({ kind: "none" })], new Map([["c1", unsourced]])).tier).toBeNull();
  });

  it("uses always-on gates for the low end and conditional gates for the high end", () => {
    const gates = [
      gate({ kind: "provider_review", waitDays: { min: 3, max: 3 } }),
      gate({ kind: "paid_audit", conditional: true, appliesWhen: "Only for restricted scopes" }),
    ];
    expect(computeTier(gates, claims).tier).toEqual({ min: 3, max: 5 });
  });

  it("treats a review of more than two weeks as hard", () => {
    expect(gateLevel(gate({ kind: "marketplace_review", waitDays: { min: 14, max: 70 } }))).toBe(4);
    expect(gateLevel(gate({ kind: "marketplace_review", waitDays: { min: 1, max: 14 } }))).toBe(3);
  });

  it("rates a no-review app as easy", () => {
    expect(computeTier([gate({ kind: "none" })], claims).tier).toEqual({ min: 1, max: 1 });
  });
});

describe("verdict", () => {
  const sources: Source[] = ["s1", "s2"].map((id) => ({
    id, url: `https://example.com/${id}`, title: id, publisher: "official", fetchedAt: "2026-12-06", via: "direct", readOk: true,
  }));

  it("adds calendar time for reviews and flags reviews with no published wait", () => {
    const v = computeVerdict({
      gates: [
        gate({ id: "a", kind: "provider_review", waitDays: { min: 3, max: 4 } }),
        gate({ id: "b", kind: "marketplace_review", conditional: true, title: "Marketplace listing" }),
      ],
      claims: [sourced],
      sources,
      handsOn: { min: 20, max: 40 },
    });
    expect(v.calendarDays).toEqual({ min: 3, max: 4 });
    expect(v.calendarNote).toContain("Marketplace listing");
    expect(v.confidence).toBe("medium");
  });

  it("is highly confident only when waits, costs and two official pages are all present", () => {
    const v = computeVerdict({ gates: [gate({ kind: "none" })], claims: [sourced], sources, handsOn: null });
    expect(v.confidence).toBe("high");
    expect(v.calendarDays).toEqual({ min: 0, max: 0 });
    expect(v.cost).toBe("No fees found");
  });

  it("says when a paid assessment has no published price", () => {
    const v = computeVerdict({ gates: [gate({ kind: "paid_audit", title: "CASA" })], claims: [sourced], sources, handsOn: null });
    expect(v.cost).toContain("price not published");
  });

  it("calls a $0 review free instead of '$0 if you need it'", () => {
    const review = gate({ kind: "marketplace_review", title: "Security review", conditional: true, cost: { usdMin: 0, usdMax: 0, recurrence: "one_time" } });
    const v = computeVerdict({ gates: [review], claims: [sourced], sources, handsOn: null });
    expect(v.cost).toBe("Security review is free");
  });
});

describe("toCalendarDays", () => {
  it("converts business days and weeks", () => {
    expect(toCalendarDays(10, "business_days")).toBe(14);
    expect(toCalendarDays(6, "weeks")).toBe(42);
    expect(toCalendarDays(3, "days")).toBe(3);
  });
});
