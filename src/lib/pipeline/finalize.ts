/**
 * finalize: turns a draft (what a writer said) into a guide (what we show).
 *
 * Everything that grades the draft happens here, in plain code:
 *  - each statement becomes a "claim" labelled Tested / Sourced / Uncertain
 *    from the evidence it cites (the writer never labels its own work);
 *  - waits, costs and user caps are kept only if that exact number appears
 *    in the cited evidence;
 *  - links outside the provider's own sites are dropped (a fetched page
 *    cannot smuggle in a link);
 *  - who does each step, minutes, difficulty and confidence are computed.
 */
import type { Draft, EvidenceItem } from "@/lib/schema/draft";
import {
  GuideSchema, STAGE_TITLES,
  type Claim, type EvidenceStatus, type Gate, type Guide, type Probe, type Source, type Stage, type Step,
} from "@/lib/schema/guide";
import { claimTerms, excerpt, numberSupported, waitSupported } from "@/lib/evidence/verify";
import { handsOnMinutes, ruleFor } from "@/lib/scoring/effort";
import { computeVerdict, toCalendarDays } from "@/lib/scoring/tier";
import { lookupComposio } from "@/lib/composio";
import { hostOf, isSafePublicUrl, registrableDomain } from "@/lib/research/urls";

export interface FinalizeInput {
  draft: Draft;
  evidence: EvidenceItem[];
  sources: Source[];
  probes: Probe[];
  slug: string;
  baseSlug: string;
  origin: "library" | "live";
  reviewed: Guide["meta"]["reviewed"];
  model: string | null;
  durationMs: number | null;
  runLog: string[];
  /** Registrable domains links may point to. Null allows any https link (curated library guides). */
  allowedDomains: string[] | null;
  generatedAt?: string;
}

const MAX_GATES = 6;
const MAX_STEPS = 16;
const WAITING = new Set(["provider_review", "marketplace_review", "business_verification", "paid_audit", "partner_gate"]);
/** Structural steps that need no source (everyone signs in; every review involves waiting). */
const NO_CLAIM_KINDS = new Set(["sign_in", "accept_terms", "wait", "copy_credentials"]);

const clampStage = (n: number) => Math.min(3, Math.max(1, Math.round(Number.isFinite(n) ? n : 1)));

/**
 * Reviews an app may never meet. Free models often mark these as needed by
 * every app (Slack's optional Marketplace review, Google's checks for extra
 * Gmail permissions), which makes a provider look harder than it is.
 */
const REVIEW_KINDS = new Set(["provider_review", "marketplace_review", "business_verification", "paid_audit", "partner_gate", "customer_admin_approval"]);
/** Page wording that says every app needs it: "All apps must be reviewed", "required for all", "production keys". */
const EVERY_APP =
  /\b(?:all|every)\s+(?:new\s+|public\s+|external\s+|third[- ]party\s+)?(?:apps?|applications?|integrations?|developers?)\b(?!\s+(?:that|which|with|using|requesting|listed|published|in)\b)|\b(?:required|mandatory)\s+for\s+(?:all|every)\b|\bproduction\s+(?:keys|credentials|access)\b/i;
/** Words in a review's own title or trigger that show only some apps meet it. */
const ONLY_SOME = /\b(?:optional|listing|listed|list your|marketplace|directory|app store|appexchange|sensitive|restricted|certain scopes|some scopes)\b/i;

export type ReviewScope = "every" | "some" | "unclear";

/**
 * Who has to pass a review: every app, only some apps, or unclear.
 * A review counts as "every app" only if a page it cites says so. If the
 * page doesn't say either way, it is "unclear": guessing "only some apps"
 * would under-warn, and guessing "every app" would over-warn.
 */
export function reviewScope(gate: { kind: string; conditional: boolean; title: string; appliesWhen: string }, citedTexts: string[]): ReviewScope {
  if (gate.conditional) return "some";
  if (!REVIEW_KINDS.has(gate.kind)) return "every";
  if (ONLY_SOME.test(`${gate.title} ${gate.appliesWhen}`)) return "some";
  return citedTexts.some((t) => EVERY_APP.test(t)) ? "every" : "unclear";
}

export function finalize(input: FinalizeInput): Guide {
  const { draft } = input;
  const evidence = new Map(input.evidence.map((e) => [e.id, e]));
  const sourceById = new Map(input.sources.map((s) => [s.id, s]));
  const claims: Claim[] = [];
  const unknowns: string[] = [...draft.unknowns];

  const safeLink = (url: string | null): string | null => {
    if (!url || !isSafePublicUrl(url)) return null;
    if (!input.allowedDomains) return url;
    const host = hostOf(url);
    return host && input.allowedDomains.includes(registrableDomain(host)) ? url : null;
  };

  /** Creates one claim from the evidence a writer cited; returns its id. */
  const claim = (text: string, cite: string[], keywords: string[] = [], extraNote: string | null = null): string => {
    const items = cite.map((id) => evidence.get(id)).filter((e): e is EvidenceItem => Boolean(e));
    const rank = (e: EvidenceItem) =>
      e.kind === "attempt" ? 0 : !e.found ? 9 : sourceById.get(e.sourceId ?? "")?.publisher === "official" ? 1 : 2;
    const best = [...items].sort((a, b) => rank(a) - rank(b))[0];
    let status: EvidenceStatus = "uncertain";
    let quoteCheck: Claim["quoteCheck"] = "not_applicable";
    let note: string | null = null;
    if (!best) {
      note = cite.length ? "The cited evidence does not exist, so this is treated as unsourced." : "No source was cited.";
    } else if (best.kind === "attempt") {
      status = "attempted";
    } else if (!best.found) {
      quoteCheck = "not_found";
      note = "The quoted words were not found on the saved copy of the page.";
    } else {
      status = sourceById.get(best.sourceId ?? "")?.publisher === "official" ? "official" : "third_party";
      quoteCheck = "found";
    }
    const id = `c${claims.length + 1}`;
    claims.push({
      id,
      text,
      status,
      sourceId: best?.sourceId ?? null,
      quote: best ? excerpt(best.text, [...keywords, ...claimTerms(text)]) : null,
      quoteCheck,
      note: [note, extraNote].filter(Boolean).join(" ") || null,
    });
    return id;
  };

  // Gates: keep a number only if the cited evidence contains it (and, for waits, its unit).
  const gates: Gate[] = draft.gates.slice(0, MAX_GATES).map((g, i) => {
    const texts = g.cite.map((id) => evidence.get(id)?.text).filter((t): t is string => Boolean(t));
    const removed: string[] = [];
    const unit = g.waitUnit;
    const keep = (v: number | null, label: string) => {
      if (v === null || v === undefined || !Number.isFinite(v)) return null;
      if (numberSupported(v, texts)) return v;
      removed.push(`${label} ${v}`);
      return null;
    };
    const keepWait = (v: number | null) => {
      if (g.kind === "none" || v === null || v === undefined || !Number.isFinite(v)) return null;
      if (unit && waitSupported(v, unit, texts)) return v;
      removed.push(`wait ${v}${unit ? ` ${unit.replace("_", " ")}` : ""}`);
      return null;
    };
    const waitMin = keepWait(g.waitMin);
    const waitMax = keepWait(g.waitMax);
    const costMin = keep(g.costMinUsd, "cost");
    const costMax = keep(g.costMaxUsd, "cost");
    const userCap = keep(g.userCap, "user cap");
    const lo = waitMin ?? waitMax;
    const hi = waitMax ?? waitMin;
    const waitDays = unit && lo !== null && hi !== null
      ? { min: toCalendarDays(Math.min(lo, hi), unit), max: toCalendarDays(Math.max(lo, hi), unit) }
      : null;
    const unitWord = unit === "business_days" ? "business days" : unit ?? "";
    const waitText = waitDays && lo !== null && hi !== null ? (lo === hi ? `${hi} ${unitWord}` : `${lo}–${hi} ${unitWord}`) : null;
    const cost = costMin !== null || costMax !== null
      ? { usdMin: costMin ?? costMax!, usdMax: costMax ?? costMin!, recurrence: g.costRecurrence ?? "one_time" }
      : null;
    if (WAITING.has(g.kind) && !waitDays) unknowns.push(`How long does "${g.title}" usually take, from submission to decision?`);
    if (g.kind === "paid_audit" && !cost) unknowns.push(`What does "${g.title}" cost, and how often must it be repeated?`);
    const text = [g.title, g.appliesWhen, waitText ? `Stated wait: ${waitText}.` : null, userCap ? `User limit: ${userCap}.` : null]
      .filter(Boolean)
      .join(". ")
      .replace(/\.\./g, ".");
    const scope = reviewScope(g, texts);
    // Unclear reviews stay out of the "every app" floor, but are labelled unclear and asked about.
    const conditional = scope !== "every";
    if (scope === "unclear") unknowns.push(`Does every app need "${g.title}", or only some apps?`);
    const note = [
      removed.length ? `Removed because the cited source does not state it: ${removed.join(", ")}.` : null,
      scope === "unclear" ? "Marked unclear, because the cited page does not say whether every app needs it." : null,
      scope === "some" && !g.conditional ? "Shown as only for some apps, because the review itself is optional (like a marketplace listing or certain scopes)." : null,
    ].filter(Boolean).join(" ") || null;
    return {
      id: `g${i + 1}`,
      kind: g.kind,
      stage: clampStage(g.stage),
      title: g.title,
      appliesWhen: g.appliesWhen,
      conditional,
      ...(scope === "unclear" ? { unclear: true } : {}),
      waitDays,
      waitText,
      cost,
      userCap,
      claimIds: [claim(text, g.cite, ["review", "verif", "approv", "day", "week"], note)],
    };
  });

  // Steps: who does each one comes from the rules table, not from the writer.
  const steps: Step[] = draft.steps.slice(0, MAX_STEPS).map((s, i) => {
    const rule = ruleFor(s.kind);
    const needsClaim = !(NO_CLAIM_KINDS.has(s.kind) && s.cite.length === 0);
    return {
      id: `s${i + 1}`,
      stage: clampStage(s.stage),
      kind: s.kind,
      title: s.title,
      detail: s.detail,
      url: safeLink(s.url),
      actor: rule.actor,
      handoffReason: rule.handoffReason,
      actorBasis: rule.actorBasis,
      minutes: rule.minutes,
      claimIds: needsClaim ? [claim(s.title + (s.detail ? `: ${s.detail}` : ""), s.cite)] : [],
    };
  });
  steps.sort((a, b) => a.stage - b.stage);

  const consoleUrl = safeLink(draft.consoleUrl);
  const docsUrl = safeLink(draft.docsUrl);

  // Every OAuth path starts by creating the app; writers sometimes skip it. Added by code, so it carries no source.
  if (draft.authModel !== "api_key_only" && !steps.some((s) => s.kind === "create_app")) {
    const rule = ruleFor("create_app");
    const at = steps.findIndex((s) => s.kind !== "sign_in" && s.kind !== "create_account");
    steps.splice(at === -1 ? steps.length : at, 0, {
      id: `s${steps.length + 1}`,
      stage: 1,
      kind: "create_app",
      title: `Create the OAuth app in ${draft.providerName}'s developer console`,
      detail: consoleUrl ? "" : "The agent did not find the exact page, so this links to the developer docs.",
      url: consoleUrl ?? docsUrl,
      actor: rule.actor,
      handoffReason: rule.handoffReason,
      actorBasis: rule.actorBasis,
      minutes: rule.minutes,
      claimIds: [claim(`Create the OAuth app in ${draft.providerName}'s developer console`, [], [], "Added because every OAuth setup starts here; the agent's sources did not describe this step.")],
    });
  }

  const requirements = draft.requirements.slice(0, 10).map((r) => ({
    kind: r.kind,
    detail: r.detail,
    claimIds: [claim(r.detail, r.cite)],
  }));
  const blockers = draft.blockers.slice(0, 8).map((b) => ({
    problem: b.problem,
    fix: b.fix,
    claimIds: [claim(`${b.problem} Fix: ${b.fix}`, b.cite)],
  }));
  const ownTeamShortcut = draft.ownTeamShortcutText
    ? { text: draft.ownTeamShortcutText, claimIds: [claim(draft.ownTeamShortcutText, draft.ownTeamShortcutCite)] }
    : null;

  // Live probes are tested facts in their own right. Two metadata documents on one host
  // (OpenID and OAuth) often say the same thing, so each fact is listed once.
  const probed = (text: string) => claims.some((c) => c.status === "probed" && c.text === text);
  for (const p of input.probes.filter((x) => x.ok)) {
    const quote = `authorization_endpoint: ${p.authorizationEndpoint}; token_endpoint: ${p.tokenEndpoint}` +
      (p.pkceMethods.length ? `; code_challenge_methods_supported: ${p.pkceMethods.join(", ")}` : "");
    const endpoints = `The provider publishes its OAuth endpoints${p.pkceMethods.includes("S256") ? " and advertises PKCE (S256)" : ""}.`;
    if (!probed(endpoints)) {
      claims.push({
        id: `c${claims.length + 1}`,
        text: endpoints,
        status: "probed", sourceId: null, quote: `${p.url} → ${quote}`, quoteCheck: "not_applicable", note: null,
      });
    }
    const registration = p.registrationEndpoint
      ? "Software can register an OAuth client automatically (dynamic client registration is advertised). Review rules still apply to it."
      : "Automatic client registration is not advertised, so expect a person to create the app in the developer console.";
    if (!probed(registration)) {
      claims.push({
        id: `c${claims.length + 1}`,
        text: registration,
        status: "probed", sourceId: null,
        quote: `${p.url} → registration_endpoint: ${p.registrationEndpoint ?? "(not present)"}`,
        quoteCheck: "not_applicable",
        note: p.registrationEndpoint ? null : "Not advertised does not always mean not supported.",
      });
    }
  }

  if (gates.length === 0) unknowns.push("Is any review or verification required before people outside our own account can authorise the app?");

  const stages: Stage[] = [1, 2, 3].map((n) => {
    const s = draft.stages.find((x) => clampStage(x.stage) === n);
    return {
      stage: n,
      title: STAGE_TITLES[n],
      status: s?.status ?? "unknown",
      outcome: s?.outcome || "Not found in the evidence.",
      limits: s?.limits ?? null,
    };
  });

  const first = steps.find((s) => s.stage === 1 && s.actor !== "provider" && s.kind !== "sign_in" && s.kind !== "create_account") ?? steps[0];
  const nextStep = first
    ? { text: first.title, url: first.url ?? consoleUrl ?? docsUrl }
    : { text: "Read the provider's developer documentation for OAuth apps", url: docsUrl };

  const verdict = computeVerdict({ gates, claims, sources: input.sources, handsOn: handsOnMinutes(steps) });
  const composio = lookupComposio(draft.productName, draft.providerName);
  const sourced = claims.filter((c) => c.status !== "uncertain").length;
  const mode: Guide["meta"]["mode"] = draft.authModel === "api_key_only" ? "not_oauth" : sourced < 4 ? "thin" : "full";

  return GuideSchema.parse({
    slug: input.slug,
    baseSlug: input.baseSlug,
    schemaVersion: 1,
    app: { name: draft.productName, provider: draft.providerName, website: safeLink(draft.website), consoleUrl, docsUrl },
    authModel: draft.authModel,
    summary: draft.summary,
    nextStep,
    ownTeamShortcut,
    stages,
    gates,
    steps,
    requirements,
    blockers,
    whileWaiting: draft.whileWaiting.slice(0, 6),
    unknowns: [...new Set(unknowns)].slice(0, 8),
    verdict,
    composio: {
      managed: composio.managed,
      toolkitSlug: composio.toolkitSlug,
      managedRatePerCall: composio.managedRatePerCall,
      snapshotDate: composio.snapshotDate,
    },
    claims,
    sources: input.sources,
    probes: input.probes,
    meta: {
      origin: input.origin,
      mode,
      generatedAt: input.generatedAt ?? new Date().toISOString(),
      reviewed: input.reviewed,
      model: input.model,
      durationMs: input.durationMs,
      runLog: input.runLog,
      evidencePassages: null,
    },
  });
}
