/**
 * The final shape of a guide, the thing the guide page renders and the
 * thing we save. Library guides (reviewed by a person) and live guides
 * (written by the agent) share this shape, so they can sit side by side.
 *
 * Rule of thumb for this file: anything the AI writes is plain content;
 * anything that grades the content (evidence labels, difficulty, minutes,
 * who does each step) is filled in by code in finalize.ts, never by the AI.
 */
import { z } from "zod";

/** The kinds of "gate" that stand between a developer and approved. */
export const GATE_KINDS = [
  "none", // no review: anyone can authorise the app once it exists
  "customer_admin_approval", // each customer's admin must allow the app
  "user_threshold", // works for N users, then needs review or stops
  "provider_review", // the provider reviews the app or its permissions
  "marketplace_review", // review to be listed in the provider's marketplace
  "business_verification", // prove your company's identity
  "paid_audit", // a paid third-party security assessment
  "partner_gate", // access only through a partner programme application
] as const;
export type GateKind = (typeof GATE_KINDS)[number];

/** Fixed step kinds, so code can decide who does a step and roughly how long it takes. */
export const STEP_KINDS = [
  "create_account",
  "sign_in",
  "accept_terms",
  "create_app",
  "configure_settings",
  "configure_scopes",
  "set_redirect_uri",
  "copy_credentials",
  "prepare_material", // privacy policy, demo video, scope justification...
  "verify_domain",
  "verify_identity",
  "submit_for_review",
  "respond_to_reviewer",
  "pay",
  "wait",
  "test_flow",
] as const;
export type StepKind = (typeof STEP_KINDS)[number];

export const REQUIREMENT_KINDS = [
  "privacy_policy",
  "terms_of_service",
  "homepage",
  "verified_domain",
  "demo_video",
  "scope_justification",
  "test_account_for_reviewer",
  "security_assessment",
  "business_verification",
  "minimum_installs",
  "paid_plan",
  "other",
] as const;

export const AUTH_MODELS = [
  "oauth2",
  "oauth2_and_api_key",
  "api_key_only",
  "partner_only",
  "unknown",
] as const;
export type AuthModel = (typeof AUTH_MODELS)[number];

/**
 * How we know a claim. These map onto the brief's three words:
 *   Tested    = attempted (we did it by hand) | probed (code checked it live)
 *   Sourced   = official (provider's own docs) | third_party (anyone else)
 *   Uncertain = uncertain (no source we could check)
 */
export const EVIDENCE_STATUS = ["attempted", "probed", "official", "third_party", "uncertain"] as const;
export type EvidenceStatus = (typeof EVIDENCE_STATUS)[number];

export const ACTORS = ["agent", "you", "provider"] as const;
export type Actor = (typeof ACTORS)[number];

const Range = z.object({ min: z.number(), max: z.number() });
export type Range = z.infer<typeof Range>;

export const SourceSchema = z.object({
  id: z.string(),
  url: z.string(),
  title: z.string(),
  publisher: z.enum(["official", "third_party"]),
  fetchedAt: z.string(),
  via: z.enum(["search", "direct", "reader", "manual"]),
  readOk: z.boolean(),
  /** The page's own date ("2019-03-04"), when we could tell. Older guides do not have it. */
  publishedOn: z.string().nullable().optional(),
});
export type Source = z.infer<typeof SourceSchema>;

export const ProbeSchema = z.object({
  url: z.string(),
  checkedAt: z.string(),
  httpStatus: z.number().nullable(),
  ok: z.boolean(),
  authorizationEndpoint: z.string().nullable(),
  tokenEndpoint: z.string().nullable(),
  registrationEndpoint: z.string().nullable(),
  pkceMethods: z.array(z.string()),
  grantTypes: z.array(z.string()),
});
export type Probe = z.infer<typeof ProbeSchema>;

export const ClaimSchema = z.object({
  id: z.string(),
  text: z.string(),
  status: z.enum(EVIDENCE_STATUS),
  sourceId: z.string().nullable(),
  /** The exact words from the source (or the hand-test note) that back the claim. */
  quote: z.string().nullable(),
  /** Whether code found `quote` in the saved copy of the source. */
  quoteCheck: z.enum(["found", "not_found", "not_applicable"]),
  note: z.string().nullable(),
});
export type Claim = z.infer<typeof ClaimSchema>;

export const GateSchema = z.object({
  id: z.string(),
  kind: z.enum(GATE_KINDS),
  stage: z.number(),
  title: z.string(),
  appliesWhen: z.string(),
  conditional: z.boolean(),
  /** True when the cited pages don't say whether every app needs this review. */
  unclear: z.boolean().optional(),
  waitDays: Range.nullable(),
  waitText: z.string().nullable(),
  cost: z
    .object({ usdMin: z.number(), usdMax: z.number(), recurrence: z.enum(["one_time", "yearly", "per_attempt"]) })
    .nullable(),
  userCap: z.number().nullable(),
  claimIds: z.array(z.string()),
});
export type Gate = z.infer<typeof GateSchema>;

export const StepSchema = z.object({
  id: z.string(),
  stage: z.number(),
  kind: z.enum(STEP_KINDS),
  title: z.string(),
  detail: z.string(),
  url: z.string().nullable(),
  actor: z.enum(ACTORS),
  handoffReason: z.string().nullable(),
  /** "observed" when our hand tests saw who had to do this kind of step; "rule" otherwise. */
  actorBasis: z.enum(["observed", "rule"]),
  minutes: Range.nullable(),
  claimIds: z.array(z.string()),
});
export type Step = z.infer<typeof StepSchema>;

export const StageSchema = z.object({
  stage: z.number(),
  title: z.string(),
  status: z.enum(["applies", "not_needed", "unknown"]),
  outcome: z.string(),
  limits: z.string().nullable(),
});
export type Stage = z.infer<typeof StageSchema>;

export const VerdictSchema = z.object({
  tier: Range.nullable(),
  tierReasons: z.array(z.string()),
  handsOnMinutes: Range.nullable(),
  calendarDays: Range.nullable(),
  calendarNote: z.string().nullable(),
  cost: z.string(),
  biggestBlocker: z.string(),
  confidence: z.enum(["high", "medium", "low"]),
  confidenceReasons: z.array(z.string()),
});
export type Verdict = z.infer<typeof VerdictSchema>;

export const GuideSchema = z.object({
  slug: z.string(),
  baseSlug: z.string(),
  schemaVersion: z.literal(1),
  app: z.object({
    name: z.string(),
    provider: z.string(),
    website: z.string().nullable(),
    consoleUrl: z.string().nullable(),
    docsUrl: z.string().nullable(),
  }),
  authModel: z.enum(AUTH_MODELS),
  summary: z.string(),
  nextStep: z.object({ text: z.string(), url: z.string().nullable() }),
  ownTeamShortcut: z.object({ text: z.string(), claimIds: z.array(z.string()) }).nullable(),
  stages: z.array(StageSchema),
  gates: z.array(GateSchema),
  steps: z.array(StepSchema),
  requirements: z.array(
    z.object({ kind: z.enum(REQUIREMENT_KINDS), detail: z.string(), claimIds: z.array(z.string()) }),
  ),
  blockers: z.array(z.object({ problem: z.string(), fix: z.string(), claimIds: z.array(z.string()) })),
  whileWaiting: z.array(z.string()),
  unknowns: z.array(z.string()),
  verdict: VerdictSchema,
  composio: z.object({
    managed: z.boolean().nullable(),
    toolkitSlug: z.string().nullable(),
    managedRatePerCall: z.number().nullable(),
    snapshotDate: z.string(),
  }),
  claims: z.array(ClaimSchema),
  sources: z.array(SourceSchema),
  probes: z.array(ProbeSchema),
  meta: z.object({
    origin: z.enum(["library", "live"]),
    mode: z.enum(["full", "thin", "evidence_only", "not_oauth"]),
    generatedAt: z.string(),
    reviewed: z.object({ by: z.string(), at: z.string(), note: z.string() }).nullable(),
    model: z.string().nullable(),
    durationMs: z.number().nullable(),
    runLog: z.array(z.string()),
    /** Raw evidence shown when the AI could not write the guide (free limits hit). */
    evidencePassages: z
      .array(z.object({ question: z.string(), sourceId: z.string(), text: z.string() }))
      .nullable(),
    /** Live guides: which app the agent took the search to mean, and what else it could have meant. */
    identified: z
      .object({
        input: z.string(),
        description: z.string(),
        alternatives: z.array(z.object({ name: z.string(), domain: z.string(), description: z.string() })),
      })
      .nullable()
      .optional(),
  }),
});
export type Guide = z.infer<typeof GuideSchema>;

/** The stages worth showing: one marked "not needed" with no steps or reviews in it is left out. */
export function visibleStages(g: Pick<Guide, "stages" | "steps" | "gates">): Stage[] {
  return g.stages.filter(
    (st) =>
      st.status !== "not_needed" ||
      g.steps.some((s) => s.stage === st.stage) ||
      g.gates.some((x) => x.stage === st.stage && x.kind !== "none"),
  );
}

export const STAGE_TITLES: Record<number, string> = {
  1: "Set it up and test it yourself",
  2: "Open it to real users",
  3: "Get fully approved",
};

/** Groups the five evidence statuses into the brief's three words. */
export function evidenceGroup(status: EvidenceStatus): "Tested" | "Sourced" | "Uncertain" {
  if (status === "attempted" || status === "probed") return "Tested";
  if (status === "official" || status === "third_party") return "Sourced";
  return "Uncertain";
}
