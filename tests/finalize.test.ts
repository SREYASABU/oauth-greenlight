import { describe, expect, it } from "vitest";
import { finalize, type FinalizeInput } from "@/lib/pipeline/finalize";
import type { Draft, EvidenceItem } from "@/lib/schema/draft";
import type { Source } from "@/lib/schema/guide";

const draft: Draft = {
  productName: "Example",
  providerName: "Example Inc",
  website: "https://example.com",
  consoleUrl: "https://developer.example.com/apps",
  docsUrl: "https://evil.test/phish",
  authModel: "oauth2",
  summary: "Moderate.",
  ownTeamShortcutText: null,
  ownTeamShortcutCite: [],
  stages: [{ stage: 1, status: "applies", outcome: "Works for you", limits: null }],
  gates: [
    {
      kind: "provider_review", stage: 3, title: "App review", appliesWhen: "Always", conditional: false,
      waitMin: null, waitMax: 10, waitUnit: "business_days", costMinUsd: 999, costMaxUsd: null, costRecurrence: "one_time",
      userCap: null, cite: ["p1"],
    },
  ],
  steps: [
    { stage: 1, kind: "create_app", title: "Create the app", detail: "Name it.", url: "https://developer.example.com/apps/new", cite: ["p2"] },
    { stage: 1, kind: "sign_in", title: "Sign in", detail: "", url: null, cite: [] },
    { stage: 3, kind: "submit_for_review", title: "Submit", detail: "", url: "https://evil.test/x", cite: ["p99"] },
  ],
  requirements: [{ kind: "privacy_policy", detail: "A privacy policy URL", cite: ["q1"] }],
  blockers: [],
  whileWaiting: [],
  unknowns: [],
};

const evidence: EvidenceItem[] = [
  { id: "p1", kind: "passage", sourceId: "s1", text: "Review takes up to 10 business days.", found: true },
  { id: "p2", kind: "passage", sourceId: "s2", text: "Click New app to create an app.", found: true },
  { id: "q1", kind: "quote", sourceId: "s1", text: "You must provide a privacy policy.", found: false },
];

const sources: Source[] = [
  { id: "s1", url: "https://docs.example.com/review", title: "Review", publisher: "official", fetchedAt: "2026-12-06", via: "direct", readOk: true },
  { id: "s2", url: "https://blog.other.com/post", title: "Blog", publisher: "third_party", fetchedAt: "2026-12-06", via: "direct", readOk: true },
];

const input: FinalizeInput = {
  draft, evidence, sources, probes: [], slug: "example-ab12", baseSlug: "example", origin: "live",
  reviewed: null, model: "test", durationMs: 1, runLog: [], allowedDomains: ["example.com"],
};

describe("finalize", () => {
  const guide = finalize(input);
  const claimFor = (id: string) => guide.claims.find((c) => c.id === id)!;

  it("keeps numbers the source states and drops ones it does not", () => {
    const gate = guide.gates[0];
    expect(gate.waitDays).toEqual({ min: 14, max: 14 }); // 10 business days ≈ 14 calendar days
    expect(gate.cost).toBeNull(); // $999 is not in the cited passage
    expect(claimFor(gate.claimIds[0]).note).toContain("cost 999");
  });

  it("labels claims from evidence, not from the writer", () => {
    expect(claimFor(guide.gates[0].claimIds[0]).status).toBe("official");
    expect(claimFor(guide.steps[0].claimIds[0]).status).toBe("third_party");
    expect(claimFor(guide.requirements[0].claimIds[0]).status).toBe("uncertain"); // quote not found on page
    const submit = guide.steps.find((s) => s.kind === "submit_for_review")!;
    expect(claimFor(submit.claimIds[0]).status).toBe("uncertain"); // p99 does not exist
  });

  it("decides who does each step in code", () => {
    expect(guide.steps.find((s) => s.kind === "create_app")?.actor).toBe("agent");
    expect(guide.steps.find((s) => s.kind === "submit_for_review")?.actor).toBe("you");
    expect(guide.steps.find((s) => s.kind === "sign_in")?.claimIds).toEqual([]);
  });

  it("drops links outside the provider's own sites", () => {
    expect(guide.app.docsUrl).toBeNull();
    expect(guide.steps.find((s) => s.kind === "submit_for_review")?.url).toBeNull();
    expect(guide.steps[0].url).toBe("https://developer.example.com/apps/new");
  });

  it("always returns three stages and a next step", () => {
    expect(guide.stages.map((s) => s.stage)).toEqual([1, 2, 3]);
    expect(guide.stages[2].status).toBe("unknown");
    expect(guide.nextStep.text).toBe("Create the app");
  });

  it("computes the verdict", () => {
    expect(guide.verdict.tier).toEqual({ min: 3, max: 3 });
    expect(guide.verdict.calendarDays).toEqual({ min: 14, max: 14 });
  });

  it("adds a 'create the app' step when the writer skipped it, marked Uncertain", () => {
    const noCreate = { ...draft, consoleUrl: null, docsUrl: "https://docs.example.com/oauth", steps: draft.steps.filter((s) => s.kind !== "create_app") };
    const g = finalize({ ...input, draft: noCreate });
    const added = g.steps.find((s) => s.kind === "create_app")!;
    expect(g.steps.map((s) => s.kind)).toEqual(["sign_in", "create_app", "submit_for_review"]);
    expect(added.url).toBe("https://docs.example.com/oauth"); // no console found, so the docs
    expect(g.claims.find((c) => c.id === added.claimIds[0])!.status).toBe("uncertain");
    expect(g.nextStep).toEqual({ text: added.title, url: "https://docs.example.com/oauth" });
  });
});
