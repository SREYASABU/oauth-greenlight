/** /method: how a guide is made, and why you can (and can't) trust each part. */
import type { Metadata } from "next";
import Link from "next/link";
import { Card, EvidenceBadge, SectionTitle } from "@/components/ui";

export const metadata: Metadata = { title: "How it works" };

const PIPELINE = [
  ["Identify", "AI", "Works out which app you mean and who issues its OAuth app (Gmail → Google). If the name is ambiguous, you choose."],
  ["Gather", "code", "Searches the provider's own docs plus one open search for other developers' experience, reads up to ten pages, and probes the provider's public OAuth address."],
  ["Fill gaps", "code", "Lists which questions (review, timeline, limits, requirements) have no evidence yet and runs targeted searches for them."],
  ["Write", "AI", "Fills in a fixed guide shape and points every statement at numbered passages from the saved pages. It has no tools and cannot browse."],
  ["Check", "code", "Labels each statement from the passages it cites, deletes any wait, cost or user limit whose number is not in those passages, drops links outside the provider's sites, and computes difficulty, time and who does each step."],
] as const;

export default function MethodPage() {
  return (
    <div className="max-w-3xl space-y-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">How it works</h1>
        <p className="mt-2 text-stone-600">
          Every guide has the same shape, whether a person wrote it from the provider&apos;s docs (the library) or the agent wrote it while you watched (live).
          The rule behind both: <strong>the writer never grades its own work.</strong> Code decides how each statement is labelled, how hard the path is, and who
          does each step.
        </p>
      </header>

      <Card>
        <SectionTitle>The three evidence labels</SectionTitle>
        <ul className="space-y-3 text-sm text-stone-700">
          <li className="flex gap-3">
            <span className="flex shrink-0 flex-col gap-1">
              <EvidenceBadge status="attempted" />
              <EvidenceBadge status="probed" />
            </span>
            <span>
              <strong>Tested.</strong> We did it: a hand test in the real console (listed on <Link href="/audit" className="underline">What we checked</Link>), or a
              live request to the provider&apos;s public OAuth address made while the guide was written.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="flex shrink-0 flex-col gap-1">
              <EvidenceBadge status="official" />
              <EvidenceBadge status="third_party" />
            </span>
            <span>
              <strong>Sourced.</strong> A page says so, and code found the quoted words on the saved copy of that page. Found words are not proof the claim is
              right, only that the source says it.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="shrink-0">
              <EvidenceBadge status="uncertain" />
            </span>
            <span>
              <strong>Uncertain.</strong> No source was cited, or the quoted words were not on the page. Treat it as a lead.
            </span>
          </li>
        </ul>
      </Card>

      <Card>
        <SectionTitle sub="Five fixed steps, so a run finishes in one to two minutes on free tiers and every run can be explained.">The live agent</SectionTitle>
        <ol className="space-y-3 text-sm">
          {PIPELINE.map(([name, who, what], i) => (
            <li key={name} className="flex gap-3">
              <span className="w-5 shrink-0 text-right text-stone-400">{i + 1}.</span>
              <span>
                <strong>{name}</strong> <span className="text-xs text-stone-500">({who})</span>
                <span className="block text-stone-700">{what}</span>
              </span>
            </li>
          ))}
        </ol>
      </Card>

      <Card>
        <SectionTitle>How the numbers are worked out</SectionTitle>
        <ul className="list-disc space-y-2 pl-5 text-sm text-stone-700">
          <li>
            <strong>Difficulty</strong> is a range from 1 (easy) to 5 (very hard). Each kind of gate has a level: no review 1; customer admin approval or a user
            limit 2; provider review, marketplace review or business verification 3 (4 if the review can take more than two weeks); a paid security assessment
            or partner approval 5. The low end comes from gates every app hits; the high end includes gates only some apps hit, such as asking for sensitive
            permissions.
          </li>
          <li>
            <strong>Hands-on time</strong> adds up a fixed estimate for each kind of step. <strong>Waiting time</strong> only uses waits a source states: best
            case is the longest review every app needs, worst case is every review back to back. No stated wait means &ldquo;not published&rdquo;, never a
            guess.
          </li>
          <li>
            <strong>Who does each step</strong> comes from one table: an agent can click through forms; you sign in, accept terms, handle the client secret,
            prove identity, pay and submit for review. Steps our hand tests watched are marked &ldquo;seen in our hand test&rdquo;.
          </li>
          <li>
            <strong>Confidence</strong> drops when gates have no source, waits or prices are not published, or fewer than two of the provider&apos;s own pages
            could be read.
          </li>
        </ul>
      </Card>

      <Card>
        <SectionTitle>Safety</SectionTitle>
        <ul className="list-disc space-y-2 pl-5 text-sm text-stone-700">
          <li>Text from web pages is treated as data. The AI that reads it has no tools, and the &ldquo;brief for your agent&rdquo; is built only from the guide&apos;s structured fields.</li>
          <li>The agent only fetches public https addresses and drops links that are not on the provider&apos;s own sites.</li>
          <li>One live run at a time, with daily limits, to protect the free tiers this runs on.</li>
          <li>Hand tests never save, show or record a client secret, and test apps are deleted afterwards.</li>
        </ul>
      </Card>
    </div>
  );
}
