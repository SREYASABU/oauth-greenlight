/**
 * The answer first: difficulty, hands-on time, waiting time, cost and the biggest blocker.
 * Each value that comes from the provider's approval steps (gates) points to their references.
 * Hands-on time is our own estimate from the steps, so it has none.
 */
import type { ReactNode } from "react";
import type { Gate, Guide, Range } from "@/lib/schema/guide";
import { handsOnText, waitText } from "@/lib/export";
import { buildReferences } from "@/lib/references";
import { currentTierWords, decidingSteps, ratingRows, TIER_LABELS } from "@/lib/scoring/tier";
import { RefLinks } from "./ClaimChip";
import { Card, Stat, TierBadge } from "./ui";

export function VerdictCard({ guide }: { guide: Guide }) {
  const v = guide.verdict;
  const refs = buildReferences(guide).claim;
  const base = `/g/${guide.slug}/references`;
  const cite = (items: { claimIds: string[] }[]) => <RefLinks numbers={items.flatMap((x) => x.claimIds.map((id) => refs[id]))} base={base} />;
  const blocker = guide.gates.find((g) => g.kind !== "none" && v.biggestBlocker.startsWith(g.title));
  const withWait = guide.gates.filter((g: Gate) => g.waitDays !== null);
  const costly = [...guide.gates.filter((g) => g.cost !== null), ...guide.requirements.filter((r) => r.kind === "paid_plan" || r.kind === "security_assessment")];
  const spread = v.tier !== null && v.tier.min < v.tier.max;
  // "No provider review was found" repeats the table's "Every app" row, so it is left out here.
  const notes = [
    v.calendarNote && v.calendarNote !== "No provider review was found." ? v.calendarNote : null,
    ...v.confidenceReasons.map((r) => `Less sure because: ${r}`),
  ].filter((n): n is string => Boolean(n));
  return (
    <Card>
      <h2 className="text-lg font-semibold tracking-tight">The short answer</h2>
      <p className="mt-2 text-stone-700">{guide.summary}</p>
      <div className="mt-5 grid grid-cols-2 gap-5 md:grid-cols-3">
        <Stat
          label={spread ? "Difficulty · hardest case" : "Difficulty"}
          value={
            <>
              <TierBadge tier={v.tier} /> {cite(guide.gates)}
            </>
          }
          hint={spread && v.tier ? `Easiest case: ${TIER_LABELS[v.tier.min]}` : undefined}
        />
        <Stat label="Hands-on work" value={handsOnText(guide)} />
        <Stat label="Waiting on the provider" value={<>{waitText(guide)} {cite(withWait)}</>} />
        <Stat
          label="Cost"
          value={
            <span className="text-sm">
              {v.cost} {cite(costly)}
            </span>
          }
        />
        <Stat
          label="Biggest blocker"
          value={
            <span className="text-sm">
              {v.biggestBlocker} {blocker ? cite([blocker]) : null}
            </span>
          }
        />
      </div>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer text-stone-500 underline decoration-dotted">
          {v.tier ? `Why ${TIER_LABELS[v.tier.max]}?` : "Why not rated?"}
        </summary>
        {v.tier ? (
          <WhyRating gates={guide.gates} tier={v.tier} cite={cite} />
        ) : (
          <p className="mt-2 text-stone-600">{currentTierWords(v.tierReasons[0] ?? "")}</p>
        )}
        {notes.length ? (
          <ul className="mt-3 space-y-0.5 border-t border-stone-100 pt-2 text-xs text-stone-500">
            {notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        ) : null}
      </details>
    </Card>
  );
}

/**
 * Inside "Why <level>?": one sentence naming the step that sets the rating, then a
 * table of when each step applies and how hard the app is then, easiest first.
 */
function WhyRating({ gates, tier, cite }: { gates: Gate[]; tier: Range; cite: (items: { claimIds: string[] }[]) => ReactNode }) {
  const rows = ratingRows(gates, tier);
  const deciding = decidingSteps(rows);
  const spread = tier.min < tier.max;
  const hasWait = gates.some((g) => g.waitText);
  const names = deciding.map((g, i) => (
    <span key={g.title}>
      {i > 0 ? " and " : null}
      <strong className="font-semibold text-stone-800">{g.title}</strong>
    </span>
  ));
  return (
    <div className="mt-2 text-stone-600">
      <p>
        {deciding.some((g) => g.kind !== "none") ? (
          <>
            The hardest {deciding.length > 1 ? "steps are" : "step is"} {names}, so the rating is {TIER_LABELS[tier.max]}.
          </>
        ) : (
          <>No step needs anyone&apos;s approval, so it&apos;s {TIER_LABELS[tier.max]}.</>
        )}
        {spread ? (
          rows[0]?.when === "Every app" ? (
            <> If only the &ldquo;Every app&rdquo; row applies to you, it&apos;s {TIER_LABELS[tier.min]}.</>
          ) : (
            <> If none of these apply to you, it&apos;s {TIER_LABELS[tier.min]}.</>
          )
        ) : null}
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[30rem] text-left">
          <thead>
            <tr className="text-xs uppercase tracking-wide text-stone-500">
              <th className="pb-1 pr-3 font-medium">When</th>
              <th className="pb-1 pr-3 font-medium">Difficulty</th>
              <th className="pb-1 pr-3 font-medium">What happens</th>
              {hasWait ? <th className="pb-1 font-medium">Wait</th> : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.when}-${r.gates[0]?.title}`} className="border-t border-stone-100 align-top">
                <td className="py-2 pr-3 text-stone-700">{r.when}</td>
                <td className="py-2 pr-3">
                  <TierBadge tier={{ min: r.level, max: r.level }} />
                  {spread && r.setsRating ? <div className="mt-1 whitespace-nowrap text-xs text-stone-500">sets the rating</div> : null}
                </td>
                <td className="py-2 pr-3 text-stone-700">
                  {r.gates.map((g) => (
                    <div key={g.title}>
                      {g.title}
                      {g.kind === "customer_admin_approval" ? " (each customer's admin decides, not the provider)" : ""} {cite([g])}
                    </div>
                  ))}
                </td>
                {hasWait ? <td className="whitespace-nowrap py-2 text-stone-600">{r.gates.map((g) => g.waitText).filter(Boolean).join(", ") || "–"}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
