/**
 * Every claim in the guide, grouped the way the brief asks:
 * what we tested, what sources support, and what remains uncertain.
 * Then the sources we read and the live checks of the provider's OAuth address.
 */
import { evidenceGroup, type Guide } from "@/lib/schema/guide";
import { Card, EvidenceBadge, SectionTitle } from "./ui";

const GROUPS = [
  { key: "Tested", blurb: "We did it ourselves: a hand test in the real console, or a live check of the provider's public OAuth address." },
  { key: "Sourced", blurb: "A source says so, and code found the quoted words on the saved copy of that page." },
  { key: "Uncertain", blurb: "We could not check it: no source, or the quote was not on the page. Treat as a lead, not a fact." },
] as const;

export function EvidenceLedger({ guide }: { guide: Guide }) {
  const sourceById = new Map(guide.sources.map((s) => [s.id, s]));
  return (
    <Card>
      <SectionTitle sub="Click any evidence label on this page to see the words it rests on. Here is the full list.">How we know</SectionTitle>
      <div className="space-y-5">
        {GROUPS.map(({ key, blurb }) => {
          const claims = guide.claims.filter((c) => evidenceGroup(c.status) === key);
          return (
            <div key={key}>
              <h3 className="font-semibold">
                {key} <span className="font-normal text-stone-500">({claims.length})</span>
              </h3>
              <p className="text-xs text-stone-500">{blurb}</p>
              {claims.length === 0 ? (
                <p className="mt-2 text-sm text-stone-500">None.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {claims.map((c) => {
                    const src = c.sourceId ? sourceById.get(c.sourceId) : undefined;
                    return (
                      <li key={c.id} className="rounded-lg border border-stone-100 bg-stone-50/60 p-3 text-sm">
                        <div className="flex flex-wrap items-start gap-2">
                          <EvidenceBadge status={c.status} />
                          <span className="min-w-0 flex-1">{c.text}</span>
                        </div>
                        {c.quote ? <blockquote className="mt-1.5 border-l-2 border-stone-300 pl-2 text-xs italic text-stone-600">“{c.quote}”</blockquote> : null}
                        {src ? (
                          <p className="mt-1 text-xs text-stone-500">
                            <a href={src.url} target="_blank" rel="noreferrer" className="underline">
                              {src.title}
                            </a>{" "}
                            · read {src.fetchedAt.slice(0, 10)}
                          </p>
                        ) : null}
                        {c.note ? <p className="mt-1 text-xs text-amber-800">{c.note}</p> : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      {guide.meta.evidencePassages?.length ? (
        <details className="mt-6" open>
          <summary className="cursor-pointer font-semibold">Raw evidence we gathered ({guide.meta.evidencePassages.length} passages)</summary>
          <ul className="mt-2 space-y-2">
            {guide.meta.evidencePassages.map((p, i) => (
              <li key={i} className="rounded-lg border border-stone-100 p-3 text-xs">
                <div className="font-medium text-stone-700">On: {p.question}</div>
                <p className="mt-1 whitespace-pre-line text-stone-600">{p.text}</p>
                {sourceById.get(p.sourceId) ? (
                  <a href={sourceById.get(p.sourceId)!.url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-stone-500 underline">
                    {sourceById.get(p.sourceId)!.title}
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      <details className="mt-6">
        <summary className="cursor-pointer font-semibold">
          Sources read ({guide.sources.filter((s) => s.readOk).length}) and live checks ({guide.probes.length})
        </summary>
        <ul className="mt-2 space-y-1 text-sm">
          {guide.sources.map((s) => (
            <li key={s.id} className="flex flex-wrap gap-x-2">
              <a href={s.url} target="_blank" rel="noreferrer" className="underline">
                {s.title}
              </a>
              <span className="text-xs text-stone-500">
                {s.publisher === "official" ? "provider's own site" : "third-party"} · read {s.fetchedAt.slice(0, 10)}
                {s.readOk ? "" : " · could not read the page"}
              </span>
            </li>
          ))}
        </ul>
        {guide.probes.length ? (
          <div className="mt-4 space-y-2">
            {guide.probes.map((p) => (
              <div key={p.url} className="rounded-lg border border-stone-100 p-3 font-mono text-xs text-stone-600">
                <div>
                  GET {p.url} → {p.httpStatus ?? "no answer"} · checked {p.checkedAt.slice(0, 16).replace("T", " ")} UTC
                </div>
                {p.ok ? (
                  <>
                    <div>authorization: {p.authorizationEndpoint ?? "-"}</div>
                    <div>token: {p.tokenEndpoint ?? "-"}</div>
                    <div>PKCE: {p.pkceMethods.length ? p.pkceMethods.join(", ") : "not advertised"}</div>
                    <div>self-registration: {p.registrationEndpoint ?? "not offered"}</div>
                  </>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
      </details>

      {guide.meta.runLog.length ? (
        <details className="mt-4">
          <summary className="cursor-pointer font-semibold">What the agent did ({guide.meta.runLog.length} steps)</summary>
          <ol className="mt-2 list-decimal space-y-0.5 pl-5 font-mono text-xs text-stone-600">
            {guide.meta.runLog.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ol>
        </details>
      ) : null}
    </Card>
  );
}
