/**
 * The little evidence label next to every statement in a guide.
 * Click it to see the exact words the claim rests on and where they came from.
 */
import type { Claim, Source } from "@/lib/schema/guide";
import { EvidenceBadge } from "./ui";

export function ClaimChip({ claim, source }: { claim: Claim | undefined; source?: Source }) {
  if (!claim) return null;
  return (
    <details className="group inline-block align-middle">
      <summary className="inline-flex items-center gap-1" title="Show the evidence">
        <EvidenceBadge status={claim.status} />
        <span className="text-[11px] text-stone-400 group-open:hidden">evidence</span>
      </summary>
      <div className="mt-2 max-w-xl rounded-lg border border-stone-200 bg-stone-50 p-3 text-xs leading-relaxed text-stone-700">
        {claim.quote ? (
          <blockquote className="border-l-2 border-stone-300 pl-2 italic">“{claim.quote}”</blockquote>
        ) : (
          <p className="italic text-stone-500">No source text backs this statement.</p>
        )}
        {source ? (
          <p className="mt-2">
            <a href={source.url} target="_blank" rel="noreferrer" className="font-medium text-stone-900 underline">
              {source.title}
            </a>{" "}
            <span className="text-stone-500">
              · {source.publisher === "official" ? "provider's own site" : "third-party site"} · read {source.fetchedAt.slice(0, 10)}
              {claim.quoteCheck === "found" ? " · quote found on the saved page" : ""}
            </span>
          </p>
        ) : null}
        {claim.note ? <p className="mt-2 text-amber-800">{claim.note}</p> : null}
      </div>
    </details>
  );
}
