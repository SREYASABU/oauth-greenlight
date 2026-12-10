/**
 * The References page: one numbered list that every "[n]" on the Overview and
 * Steps pages points to.
 *  - Sources: the pages the guide was written from.
 *  - Live checks: calls to the provider's public OAuth address, and our hand
 *    tests in its console.
 */
import type { Guide } from "@/lib/schema/guide";
import { buildReferences, type SourceRef } from "@/lib/references";
import { Card, hostOf, SectionTitle, shortDate } from "./ui";

function originLabel(s: SourceRef): string {
  if (s.origin === "provider") return s.blog ? "Provider's blog" : "Provider's own docs";
  return s.blog ? "Third-party blog" : "Third-party site";
}

/** "Mar 2019" */
function monthYear(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
}

const NUM = "w-5 shrink-0 text-right text-sm tabular-nums text-stone-400";
const ROW = "flex scroll-mt-20 gap-3 rounded py-2.5 first:pt-0 last:pb-0 target:bg-emerald-50";
const LINK = "text-sm font-medium text-stone-900 underline decoration-stone-300 underline-offset-2 hover:decoration-stone-900";

export function EvidenceLedger({ guide }: { guide: Guide }) {
  const { sources, checks } = buildReferences(guide);
  return (
    <>
      <Card>
        <SectionTitle>Sources</SectionTitle>
        <ol className="divide-y divide-stone-100">
          {sources.map((s) => (
            <li key={s.n} id={`ref-${s.n}`} className={ROW}>
              <span className={NUM}>{s.n}</span>
              <div className="min-w-0">
                <a href={s.url} target="_blank" rel="noreferrer" className={LINK}>
                  {s.title}
                </a>
                <p className="mt-0.5 text-xs text-stone-500">
                  {hostOf(s.url)} · {originLabel(s)}
                  {s.datedOn ? ` · Dated ${monthYear(s.datedOn)}` : s.blog ? " · Date unknown" : ""} · Read {shortDate(s.readOn)}
                  {s.readOk ? "" : " · We couldn't open the page"}
                  {s.old ? <span className="font-medium text-amber-700"> · May be out of date</span> : null}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </Card>

      {checks.length ? (
        <Card>
          <SectionTitle>Live checks</SectionTitle>
          <ol className="divide-y divide-stone-100">
            {checks.map((c) => (
              <li key={c.n} id={`ref-${c.n}`} className={ROW}>
                <span className={NUM}>{c.n}</span>
                <div className="min-w-0">
                  {c.kind === "probe" && c.url ? (
                    <a href={c.url} target="_blank" rel="noreferrer" className={`break-all ${LINK}`}>
                      {c.url.replace(/^https?:\/\//, "")}
                    </a>
                  ) : (
                    <p className="text-sm font-medium text-stone-900">{c.result}</p>
                  )}
                  <p className="mt-0.5 text-xs text-stone-500">
                    {c.kind === "probe" ? `We called the provider's public OAuth address · ${c.result}` : `Hand test${c.url ? ` · ${hostOf(c.url)}` : ""}`} ·{" "}
                    {shortDate(c.on)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      ) : null}
    </>
  );
}
