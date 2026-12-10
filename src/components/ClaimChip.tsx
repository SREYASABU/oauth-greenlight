/**
 * What follows a statement: how we know it (Tested, Sourced or Uncertain) and
 * "[n]", a link to the page or check it comes from on the References page.
 * Hover the label to read the exact words the statement rests on.
 */
import { evidenceGroup, type Claim } from "@/lib/schema/guide";
import { EVIDENCE_DOT } from "./ui";

export function ClaimChip({ claim, refNo, base }: { claim: Claim | undefined; refNo?: number; base: string }) {
  if (!claim) return null;
  const group = evidenceGroup(claim.status);
  const tip = claim.quote ? `“${claim.quote.length > 240 ? `${claim.quote.slice(0, 240)}…` : claim.quote}”` : "No source text backs this statement.";
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap align-baseline text-[11px] font-normal text-stone-500">
      <span title={tip} className="inline-flex cursor-help items-center gap-1">
        <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${EVIDENCE_DOT[group]}`} />
        {group}
      </span>
      <RefLinks numbers={refNo ? [refNo] : []} base={base} />
    </span>
  );
}

/** "[3][5]": links to entries on the References page. */
export function RefLinks({ numbers, base }: { numbers: (number | undefined)[]; base: string }) {
  const list = [...new Set(numbers.filter((n): n is number => typeof n === "number"))].sort((a, b) => a - b);
  if (list.length === 0) return null;
  return (
    <span className="whitespace-nowrap align-baseline text-[11px] font-normal tabular-nums text-stone-500">
      {list.map((n) => (
        <a key={n} href={`${base}#ref-${n}`} title="See this on the References page" className="hover:text-stone-900">
          [{n}]
        </a>
      ))}
    </span>
  );
}
