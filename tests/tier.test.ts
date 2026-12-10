import { describe, expect, it } from "vitest";
import { computeTier, computeVerdict, decidingSteps, gateLevel, ratingRows, toCalendarDays, whenItApplies } from "@/lib/scoring/tier";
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

describe("the Why table", () => {
  const github = [
    gate({ kind: "none", title: "No review to register or use the app" }),
    gate({
      kind: "customer_admin_approval",
      title: "Organisation owner approval",
      conditional: true,
      appliesWhen: "Only for organisations with OAuth app access restrictions on, which is the default for new organisations. Owners can also approve requests later.",
    }),
  ];

  it("turns the condition into a short 'when' phrase", () => {
    expect(whenItApplies(github[0])).toBe("Every app");
    expect(whenItApplies(github[1])).toBe("For organisations with OAuth app access restrictions on, which is the default for new organisations.");
    expect(whenItApplies(gate({ kind: "provider_review", conditional: true, appliesWhen: "Only if you request gmail.readonly. More text." }))).toBe(
      "If you request gmail.readonly.",
    );
    expect(whenItApplies(gate({ kind: "provider_review", conditional: true, unclear: true, appliesWhen: "Before going live" }))).toBe(
      "Unclear if every app needs this",
    );
  });

  it("lists every-app steps first, then the rest easiest first, and marks the row that sets the rating", () => {
    const rows = ratingRows(github, { min: 1, max: 2 });
    expect(rows.map((r) => [r.when, r.level, r.setsRating])).toEqual([
      ["Every app", 1, false],
      ["For organisations with OAuth app access restrictions on, which is the default for new organisations.", 2, true],
    ]);
    expect(decidingSteps(rows).map((g) => g.title)).toEqual(["Organisation owner approval"]);
  });

  it("never shows a row easier than what every app faces, or harder than the rating", () => {
    const gates = [
      gate({ kind: "provider_review", title: "Review" }),
      gate({ kind: "customer_admin_approval", title: "Admin", conditional: true, appliesWhen: "Only in some workspaces." }),
      gate({ kind: "paid_audit", title: "Audit", conditional: true, appliesWhen: "Only for restricted scopes." }),
    ];
    const rows = ratingRows(gates, { min: 3, max: 4 });
    expect(rows.map((r) => r.level)).toEqual([3, 3, 4]);
    expect(decidingSteps(rows).map((g) => g.title)).toEqual(["Audit"]);
  });
});

describe("confidence", () => {
  it("is lower when a review is described only by a third-party page", () => {
    const thirdParty: Claim = { ...sourced, id: "c2", status: "third_party" };
    const sources: Source[] = [1, 2].map((n) => ({ id: `s${n}`, url: `https://docs.example.com/${n}`, title: "Docs", publisher: "official", fetchedAt: "2026-12-10", via: "direct", readOk: true }));
    const review = gate({ kind: "provider_review", title: "Extended Quota Review", conditional: true, waitDays: { min: 42, max: 42 }, claimIds: ["c2"] });
    const v = computeVerdict({ gates: [gate({ kind: "none" }), review], claims: [sourced, thirdParty], sources, handsOn: null });
    expect(v.confidence).toBe("medium");
    expect(v.confidenceReasons.join(" ")).toContain("Only a third-party page describes Extended Quota Review");
  });
});
