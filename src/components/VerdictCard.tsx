/** The answer first: difficulty, hands-on time, waiting time, cost, blocker, confidence. */
import type { Guide } from "@/lib/schema/guide";
import { handsOnText, minutesText, waitText } from "@/lib/export";
import { handsOnMinutes } from "@/lib/scoring/effort";
import { Card, Stat, TierBadge } from "./ui";

export function VerdictCard({ guide }: { guide: Guide }) {
  const v = guide.verdict;
  // Review prep can dwarf setup (Pipedrive: 61 min–4.5 h in all, 16–43 min to set up), so say how much is setup.
  const setup = handsOnMinutes(guide.steps.filter((s) => s.stage === 1));
  const handsOnHint =
    setup && v.handsOnMinutes && setup.max < v.handsOnMinutes.max
      ? `Setting it up and testing: ${minutesText(setup)}. The rest is getting approved.`
      : "You and an agent, setting it up and testing";
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-semibold tracking-tight">The short answer</h2>
        <TierBadge tier={v.tier} />
        <span className="text-xs text-stone-500">
          Confidence: <strong className="font-medium text-stone-700">{v.confidence}</strong>
        </span>
      </div>
      <p className="mt-2 text-stone-700">{guide.summary}</p>
      <div className="mt-5 grid grid-cols-2 gap-5 md:grid-cols-4">
        <Stat label="Hands-on work" value={handsOnText(guide)} hint={handsOnHint} />
        <Stat label="Waiting on the provider" value={waitText(guide)} hint={v.calendarDays && v.calendarDays.max > 0 ? "Best case to worst case" : undefined} />
        <Stat label="Cost" value={<span className="text-sm">{v.cost}</span>} />
        <Stat
          label="Biggest blocker"
          value={<span className="text-sm">{v.biggestBlocker}</span>}
          hint={guide.gates.find((g) => g.kind !== "none" && v.biggestBlocker.startsWith(g.title))?.appliesWhen}
        />
      </div>
      <details className="mt-4 text-sm">
        <summary className="text-stone-500 underline decoration-dotted">Why this rating?</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-stone-600">
          {v.tierReasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
          {v.calendarNote ? <li>{v.calendarNote}</li> : null}
          {v.confidenceReasons.map((r) => (
            <li key={r}>Confidence lowered: {r}</li>
          ))}
        </ul>
      </details>
    </Card>
  );
}
