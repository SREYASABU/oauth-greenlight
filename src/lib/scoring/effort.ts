/**
 * Who does each kind of step, and roughly how long it takes.
 *
 * The AI only says what kind of step something is ("create_app",
 * "verify_domain"...). This table decides the rest, so the answer to "what
 * can an agent do for me?" is consistent across every guide and can be
 * corrected in one place.
 *
 * "observed" rows were confirmed by our hand tests (src/data/audit.json):
 * we watched a browser agent try these steps and noted where a person had
 * to take over. The rest follow the rule in their `reason`.
 */
import type { Actor, StepKind } from "@/lib/schema/guide";
import audit from "@/data/audit.json";

interface StepRule {
  actor: Actor;
  /** Why a person must take over (empty for agent and provider steps). */
  reason: string | null;
  minutes: [number, number];
}

export const STEP_RULES: Record<StepKind, StepRule> = {
  create_account: { actor: "you", reason: "Needs your identity and email verification", minutes: [5, 10] },
  sign_in: { actor: "you", reason: "Needs your password and two-factor code", minutes: [1, 3] },
  accept_terms: { actor: "you", reason: "Legal consent must come from you", minutes: [1, 3] },
  create_app: { actor: "agent", reason: null, minutes: [3, 10] },
  configure_settings: { actor: "agent", reason: null, minutes: [2, 10] },
  configure_scopes: { actor: "agent", reason: null, minutes: [5, 15] },
  set_redirect_uri: { actor: "agent", reason: null, minutes: [1, 3] },
  copy_credentials: {
    actor: "you",
    reason: "The client secret should go straight into your secret store, not through an agent",
    minutes: [2, 5],
  },
  prepare_material: { actor: "agent", reason: null, minutes: [30, 180] },
  verify_domain: { actor: "you", reason: "Needs access to your domain's DNS settings", minutes: [10, 30] },
  verify_identity: { actor: "you", reason: "Identity or business documents must come from you", minutes: [15, 45] },
  submit_for_review: { actor: "you", reason: "You attest that the submission is true", minutes: [15, 45] },
  respond_to_reviewer: { actor: "you", reason: "Reviewers expect answers from the app's owner", minutes: [15, 60] },
  pay: { actor: "you", reason: "Payment must come from you", minutes: [5, 15] },
  wait: { actor: "provider", reason: null, minutes: [0, 0] },
  test_flow: { actor: "you", reason: "Approving the consent screen means signing in as yourself", minutes: [5, 15] },
};

interface AuditFile {
  attempts: { steps: { kind: string; actor: string }[] }[];
}

/** Step kinds whose actor our hand tests actually observed. */
const OBSERVED: Set<string> = new Set(
  (audit as AuditFile).attempts.flatMap((a) => a.steps.map((s) => `${s.kind}:${s.actor}`)),
);

export function ruleFor(kind: StepKind) {
  const rule = STEP_RULES[kind];
  return {
    actor: rule.actor,
    handoffReason: rule.reason,
    minutes: { min: rule.minutes[0], max: rule.minutes[1] },
    actorBasis: OBSERVED.has(`${kind}:${rule.actor}`) ? ("observed" as const) : ("rule" as const),
  };
}

/** Total hands-on time for the steps a person or an agent actually works on. */
export function handsOnMinutes(steps: { actor: Actor; minutes: { min: number; max: number } | null }[]) {
  const worked = steps.filter((s) => s.actor !== "provider" && s.minutes);
  if (worked.length === 0) return null;
  return {
    min: worked.reduce((sum, s) => sum + s.minutes!.min, 0),
    max: worked.reduce((sum, s) => sum + s.minutes!.max, 0),
  };
}
