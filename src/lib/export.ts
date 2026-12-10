/**
 * Shareable versions of a guide:
 *  - Markdown, to paste into a doc, ticket or chat;
 *  - a brief for a coding agent (built only from structured fields, so text
 *    from fetched web pages never reaches another agent as instructions);
 *  - an email to the provider's developer support, built from the questions
 *    the evidence could not answer.
 */
import { evidenceGroup, visibleStages, type Claim, type Guide } from "@/lib/schema/guide";
import { TIER_LABELS } from "@/lib/scoring/tier";
import { COMPOSIO_CALLBACK_URL } from "@/lib/composio";

export function range(r: { min: number; max: number } | null, unit: string, unknown = "unknown"): string {
  if (!r) return unknown;
  return r.min === r.max ? `${r.min} ${unit}` : `${r.min}–${r.max} ${unit}`;
}

/** One word for difficulty: the hardest case (tier.max). "Why this rating?" says when it's easier. */
export function tierText(g: Guide): string {
  const t = g.verdict.tier;
  return t ? TIER_LABELS[t.max] : "Not rated";
}

export function minutesText(m: { min: number; max: number }): string {
  const fmt = (n: number) => (n >= 90 ? `${Math.round(n / 6) / 10} h` : `${n} min`);
  return m.min === m.max ? fmt(m.min) : `${fmt(m.min)}–${fmt(m.max)}`;
}

export function handsOnText(g: Guide): string {
  return g.verdict.handsOnMinutes ? minutesText(g.verdict.handsOnMinutes) : "unknown";
}

export function waitText(g: Guide): string {
  const d = g.verdict.calendarDays;
  if (!d) return "Not published";
  if (d.max === 0) return "None found";
  const fmt = (n: number) => (n >= 21 ? `${Math.round(n / 7)} weeks` : `${n} days`);
  return d.min === d.max ? fmt(d.max) : `${d.min === 0 ? "0" : fmt(d.min)}–${fmt(d.max)}`;
}

function claimTag(c: Claim | undefined): string {
  return c ? ` _(${evidenceGroup(c.status)})_` : "";
}

export function guideToMarkdown(g: Guide, pageUrl: string): string {
  const claims = new Map(g.claims.map((c) => [c.id, c]));
  const first = (ids: string[]) => claims.get(ids[0]);
  const lines: string[] = [];
  lines.push(`# ${g.app.name}: OAuth app setup and approval`, "");
  lines.push(`> ${g.summary}`, "");
  lines.push(`- **Difficulty:** ${tierText(g)}`);
  lines.push(`- **Hands-on work:** ${handsOnText(g)}`);
  lines.push(`- **Waiting on the provider:** ${waitText(g)}`);
  lines.push(`- **Cost:** ${g.verdict.cost}`);
  lines.push(`- **Biggest blocker:** ${g.verdict.biggestBlocker}`);
  lines.push(`- **Confidence:** ${g.verdict.confidence}`);
  lines.push(`- **Next step:** ${g.nextStep.text}${g.nextStep.url ? ` (${g.nextStep.url})` : ""}`, "");
  if (g.composio.managed !== null) {
    lines.push(
      g.composio.managed
        ? `Composio offers a shared OAuth app for ${g.app.name}, so you can start today and apply for your own in parallel.`
        : `Composio does not offer a shared OAuth app for ${g.app.name}; you need your own.`,
      "",
    );
  }
  if (g.ownTeamShortcut) lines.push(`**Only your own team?** ${g.ownTeamShortcut.text}`, "");
  for (const stage of visibleStages(g)) {
    lines.push(`## Stage ${stage.stage}: ${stage.title}`, "");
    lines.push(`${stage.outcome}${stage.limits ? ` Limits: ${stage.limits}` : ""}`, "");
    for (const s of g.steps.filter((x) => x.stage === stage.stage)) {
      const who = s.actor === "agent" ? "Agent can do" : s.actor === "you" ? "You" : "Provider";
      lines.push(`- [ ] **${s.title}** (${who})${s.detail ? `: ${s.detail}` : ""}${s.url ? ` ${s.url}` : ""}${claimTag(first(s.claimIds))}`);
    }
    for (const gate of g.gates.filter((x) => x.stage === stage.stage)) {
      lines.push(`- ${gate.kind === "none" ? "✓" : "⏳"} **${gate.title}**: ${gate.appliesWhen}${gate.unclear ? " (Unclear if every app needs this.)" : ""}${gate.waitText ? ` Wait: ${gate.waitText}.` : ""}${claimTag(first(gate.claimIds))}`);
    }
    lines.push("");
  }
  if (g.requirements.length) {
    lines.push("## Requirements", "", ...g.requirements.map((r) => `- ${r.detail}${claimTag(first(r.claimIds))}`), "");
  }
  if (g.blockers.length || g.whileWaiting.length) {
    lines.push("## If you get stuck", "", ...g.blockers.map((b) => `- **${b.problem}** ${b.fix}`), ...g.whileWaiting.map((w) => `- While waiting: ${w}`), "");
  }
  if (g.unknowns.length) lines.push("## Still unknown", "", ...g.unknowns.map((u) => `- ${u}`), "");
  lines.push("## Sources", "", ...g.sources.filter((s) => s.readOk).map((s) => `- ${s.title}: ${s.url} (${s.publisher}, read ${s.fetchedAt.slice(0, 10)})`), "");
  lines.push(`_Generated ${g.meta.generatedAt.slice(0, 10)} · ${g.meta.reviewed ? `reviewed by a person on ${g.meta.reviewed.at}` : "machine-generated, not reviewed"} · ${pageUrl}_`);
  return lines.join("\n");
}

export function agentBrief(g: Guide): string {
  const agentSteps = g.steps.filter((s) => s.actor === "agent");
  const humanSteps = g.steps.filter((s) => s.actor === "you");
  return [
    `You are helping a developer set up a ${g.app.provider} OAuth app for ${g.app.name}, to be used through Composio.`,
    "",
    "Rules:",
    "- Never ask for, read, store or print passwords, two-factor codes or the client secret.",
    "- Stop and hand over to the developer for every step marked HUMAN.",
    "- Do not submit anything for review; prepare it and let the developer submit.",
    "",
    `Console: ${g.app.consoleUrl ?? "find it in the provider's developer documentation"}`,
    `Redirect URI to register (Composio's callback): ${COMPOSIO_CALLBACK_URL}`,
    "",
    "Steps you may do:",
    ...agentSteps.map((s) => `- [stage ${s.stage}] ${s.title}${s.detail ? `: ${s.detail}` : ""}`),
    "",
    "Steps the developer must do (HUMAN):",
    ...humanSteps.map((s) => `- [stage ${s.stage}] ${s.title}${s.handoffReason ? ` (${s.handoffReason})` : ""}`),
    "",
    "Known gates:",
    ...g.gates.map((gate) => `- ${gate.title}: ${gate.appliesWhen}${gate.unclear ? " (unclear if every app needs this)" : ""}`),
  ].join("\n");
}

export function unblockEmail(g: Guide): { subject: string; body: string } | null {
  if (g.unknowns.length === 0) return null;
  return {
    subject: `Questions about OAuth app review for ${g.app.name}`,
    body: [
      `Hello ${g.app.provider} developer support team,`,
      "",
      `We are building an AI agent that lets our users connect their ${g.app.name} accounts through OAuth. Before we plan our launch, we could not find answers to these questions in your documentation:`,
      "",
      ...g.unknowns.map((u, i) => `${i + 1}. ${u}`),
      "",
      "Could you point us to the right documentation or answer these directly?",
      "",
      "Thank you,",
      "[Your name, company and app ID]",
    ].join("\n"),
  };
}
