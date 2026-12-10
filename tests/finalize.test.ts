import { describe, expect, it } from "vitest";
import { finalize, reviewScope, type FinalizeInput } from "@/lib/pipeline/finalize";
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
  { id: "p1", kind: "passage", sourceId: "s1", text: "All apps must pass review, which takes up to 10 business days.", found: true },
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

describe("who has to pass a review: every app, some apps, or unclear", () => {
  const review = (title: string, appliesWhen: string, conditional = false) => ({ kind: "marketplace_review", title, appliesWhen, conditional });

  it("says 'every app' only when the page says all apps need it", () => {
    expect(reviewScope(review("App review", "Before other workspaces can install it"), ["All apps must be reviewed before they can be installed."])).toBe("every");
    expect(reviewScope(review("Production review", "Before going live"), ["To get production keys, complete the app assessment."])).toBe("every");
  });

  it("says 'unclear' when the page doesn't say either way, instead of guessing", () => {
    expect(reviewScope(review("App review", "Before other workspaces can install it"), ["Review takes up to 10 business days."])).toBe("unclear");
    // "All apps that ..." describes some apps, not all of them.
    expect(reviewScope(review("Verification", "Before launch"), ["All apps that request restricted scopes must be verified."])).toBe("unclear");
  });

  it("says 'some apps' when the review's own trigger is optional", () => {
    expect(reviewScope(review("Slack Marketplace review", "To be listed"), ["All apps must be reviewed."])).toBe("some");
    expect(reviewScope(review("Verification", "If you request sensitive scopes"), ["All apps must be verified."])).toBe("some");
  });

  it("never touches limits that are not reviews, or what the writer already marked as some apps", () => {
    expect(reviewScope({ kind: "user_threshold", title: "Testing mode", appliesWhen: "Every app starts here", conditional: false }, [])).toBe("every");
    expect(reviewScope(review("App review", "Always", true), ["All apps must be reviewed."])).toBe("some");
  });

  it("explains an optional review on the claim", () => {
    const optional = { ...draft, gates: [{ ...draft.gates[0], title: "Marketplace review", appliesWhen: "To be listed in the Marketplace" }] };
    const g = finalize({ ...input, draft: optional });
    expect(g.gates[0].conditional).toBe(true);
    expect(g.gates[0].unclear).toBeUndefined();
    expect(g.claims.find((c) => c.id === g.gates[0].claimIds[0])!.note).toContain("only for some apps");
  });

  it("labels an unclear review, and asks the provider about it", () => {
    // p2 is a real passage, but it doesn't say whether every app is reviewed.
    const silent = { ...draft, gates: [{ ...draft.gates[0], title: "App review", appliesWhen: "Before going live", waitMax: null, costMinUsd: null, cite: ["p2"] }] };
    const g = finalize({ ...input, draft: silent });
    expect(g.gates[0].unclear).toBe(true);
    expect(g.gates[0].conditional).toBe(true);
    expect(g.claims.find((c) => c.id === g.gates[0].claimIds[0])!.note).toContain("unclear");
    expect(g.unknowns).toContain('Does every app need "App review", or only some apps?');
  });
});

describe("live probes", () => {
  const probe = (url: string, auth: string) => ({
    url, checkedAt: "2026-12-10", httpStatus: 200, ok: true, authorizationEndpoint: auth,
    tokenEndpoint: "https://accounts.example.com/api/token", registrationEndpoint: null, pkceMethods: ["S256"], grantTypes: [],
  });
  it("lists each probed fact once when two metadata documents agree", () => {
    const guide = finalize({
      ...input,
      probes: [
        probe("https://accounts.example.com/.well-known/openid-configuration", "https://accounts.example.com/oauth2/v2/auth"),
        probe("https://accounts.example.com/.well-known/oauth-authorization-server", "https://accounts.example.com/authorize"),
      ],
    });
    const probed = guide.claims.filter((c) => c.status === "probed").map((c) => c.text);
    expect(probed).toHaveLength(2);
    expect(new Set(probed).size).toBe(2);
  });
});
