/** /audit: what we checked by hand, what we learned, corrected, and could not verify. */
import type { Metadata } from "next";
import Link from "next/link";
import { audit } from "@/lib/audit";
import { Card, SectionTitle, ActorBadge } from "@/components/ui";

export const metadata: Metadata = { title: "What we checked" };

const KIND_TITLE = {
  learned: "What we learned",
  corrected: "What we corrected",
  unverified: "What we could not verify",
} as const;

const VERDICT_STYLE = {
  confirmed: "bg-emerald-100 text-emerald-800",
  partly: "bg-amber-100 text-amber-800",
  wrong: "bg-red-100 text-red-800",
  unverifiable: "bg-stone-100 text-stone-600",
} as const;

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-stone-500">{children}</p>;
}

export default function AuditPage() {
  const counts = { confirmed: 0, partly: 0, wrong: 0, unverifiable: 0 };
  for (const c of audit.claimChecks) counts[c.verdict]++;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">What we checked</h1>
        <p className="mt-2 max-w-2xl text-stone-600">
          A guide is only useful if you can tell which parts to trust. Here is what we did by hand to check the guides and the agent that writes them, and what
          that changed. {audit.updatedAt ? `Last updated ${audit.updatedAt}.` : ""}
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        {(Object.keys(KIND_TITLE) as (keyof typeof KIND_TITLE)[]).map((k) => {
          const items = audit.learned.filter((l) => l.kind === k);
          return (
            <Card key={k}>
              <SectionTitle>{KIND_TITLE[k]}</SectionTitle>
              {items.length === 0 ? (
                <Empty>Nothing yet.</Empty>
              ) : (
                <ul className="space-y-3 text-sm text-stone-700">
                  {items.map((l, i) => (
                    <li key={i}>
                      {l.text}{" "}
                      {l.link ? (
                        <a href={l.link} target="_blank" rel="noreferrer" className="text-xs text-emerald-700 underline">
                          source
                        </a>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          );
        })}
      </div>

      <Card>
        <SectionTitle sub="A browser agent worked through the real developer console on a personal account. A person took over for sign-in, two-factor codes, legal terms and the client secret, and we stopped before submitting anything for review. These hand-offs set the 'Agent can do' and 'You' labels in every guide.">
          Setups we attempted
        </SectionTitle>
        {audit.attempts.length === 0 ? (
          <Empty>Not done yet.</Empty>
        ) : (
          <div className="space-y-5">
            {audit.attempts.map((a) => (
              <div key={a.id}>
                <h3 className="font-semibold">
                  {a.provider} <span className="text-sm font-normal text-stone-500">· {a.date}{a.minutes ? ` · ${a.minutes} min` : ""}</span>
                </h3>
                <p className="text-sm text-stone-600">{a.outcome}</p>
                <ol className="mt-2 space-y-1 text-sm">
                  {a.steps.map((s, i) => (
                    <li key={i} className="flex flex-wrap items-center gap-2">
                      <span className="w-5 text-right text-xs text-stone-400">{i + 1}.</span>
                      <ActorBadge actor={s.actor} />
                      <span>{s.what}</span>
                      {s.note ? <span className="text-xs text-stone-500">({s.note})</span> : null}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <SectionTitle
          sub={
            audit.claimChecks.length
              ? `${audit.claimChecks.length} claims checked: ${counts.confirmed} confirmed, ${counts.partly} partly right, ${counts.wrong} wrong, ${counts.unverifiable} could not be checked.`
              : "A sample of guide claims checked against the source page or the real console."
          }
        >
          Claims we checked
        </SectionTitle>
        {audit.claimChecks.length === 0 ? (
          <Empty>Not done yet.</Empty>
        ) : (
          <ul className="divide-y divide-stone-100 text-sm">
            {audit.claimChecks.map((c, i) => (
              <li key={i} className="py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded px-1.5 py-px text-[11px] font-medium ${VERDICT_STYLE[c.verdict]}`}>{c.verdict}</span>
                  <Link href={`/g/${c.guide}`} className="text-xs text-stone-500 underline">
                    {c.guide}
                  </Link>
                  <span>{c.claim}</span>
                </div>
                <p className="mt-0.5 text-xs text-stone-500">
                  How: {c.how}
                  {c.fix ? ` · Fixed: ${c.fix}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <SectionTitle sub="We ran the live agent on apps that have a library guide and compared the two, to see what the agent gets right and where it slips.">
          The live agent against the library
        </SectionTitle>
        {audit.pipelineDiffs.length === 0 ? (
          <Empty>Not done yet.</Empty>
        ) : (
          <div className="space-y-4">
            {audit.pipelineDiffs.map((d) => (
              <div key={d.app} className="text-sm">
                <h3 className="font-semibold">
                  {d.app}{" "}
                  <span className="font-normal text-stone-500">
                    · library: {d.library} · live: {d.live}
                  </span>
                </h3>
                <div className="mt-1 grid gap-3 md:grid-cols-3">
                  {(
                    [
                      ["Matched", d.matched, "text-emerald-800"],
                      ["Missed", d.missed, "text-amber-800"],
                      ["Wrong", d.wrong, "text-red-800"],
                    ] as const
                  ).map(([label, items, color]) => (
                    <div key={label}>
                      <div className={`text-xs font-semibold uppercase ${color}`}>{label}</div>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-stone-700">
                        {items.length ? items.map((x) => <li key={x}>{x}</li>) : <li className="list-none text-stone-400">None</li>}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
