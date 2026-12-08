/** Home: search for any app, compare the library, see recent live guides. */
import Link from "next/link";
import { Investigator } from "@/components/Investigator";
import { TierBadge } from "@/components/ui";
import { libraryGuides } from "@/data/library";
import { handsOnText, waitText } from "@/lib/export";
import { recentLiveGuides } from "@/lib/store/guides";

export const dynamic = "force-dynamic";

const EXPLAINER = [
  {
    title: "One OAuth app",
    body: "You register it once with the provider (GitHub, Google, Slack…). It holds your client ID and secret, and it is the thing that gets reviewed and approved.",
  },
  {
    title: "Your integration",
    body: "In Composio, an auth config points at that OAuth app, or at Composio's shared one. Every user who connects goes through it.",
  },
  {
    title: "Many user connections",
    body: "Each user approves your app once. Their tokens belong to that one OAuth app, so switching apps later means every user connects again.",
  },
];

export default async function Home({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const autoRun = typeof sp.run === "string" ? sp.run.slice(0, 200) : undefined;
  const recent = await recentLiveGuides(8).catch(() => []);

  return (
    <div className="space-y-12">
      <section className="pt-4">
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight">Will your OAuth app take an hour, or weeks?</h1>
        <p className="mt-3 max-w-2xl text-lg text-stone-600">
          Look up any app to see the steps to set up its OAuth app and get it approved: how long each part takes, who waits on whom, what an agent can do for
          you, and how we know.
        </p>
        <div className="mt-6 max-w-3xl">
          <Investigator autoRun={autoRun} />
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {EXPLAINER.map((e, i) => (
          <div key={e.title} className="rounded-xl border border-stone-200 bg-white p-4">
            <div className="text-xs font-semibold text-emerald-700">{i + 1}</div>
            <h2 className="font-semibold">{e.title}</h2>
            <p className="mt-1 text-sm text-stone-600">{e.body}</p>
          </div>
        ))}
      </section>

      <section id="library">
        <h2 className="text-xl font-semibold tracking-tight">The library</h2>
        <p className="mt-1 text-sm text-stone-600">
          Four providers, each blocked by a different kind of gate. Written from each provider&apos;s own docs; every quote is checked by code against the page.
        </p>
        {libraryGuides.length === 0 ? (
          <p className="mt-4 text-sm text-stone-500">No library guides yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-xl border border-stone-200 bg-white">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-stone-200 text-xs uppercase tracking-wide text-stone-500">
                <tr>
                  <th className="px-4 py-3 font-medium">App</th>
                  <th className="px-4 py-3 font-medium">Difficulty</th>
                  <th className="px-4 py-3 font-medium">Hands-on</th>
                  <th className="px-4 py-3 font-medium">Waiting</th>
                  <th className="px-4 py-3 font-medium">Biggest blocker</th>
                  <th className="px-4 py-3 font-medium">Composio shared app</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {libraryGuides.map((g) => (
                  <tr key={g.slug} className="align-top hover:bg-stone-50">
                    <td className="px-4 py-3">
                      <Link href={`/g/${g.slug}`} className="font-medium text-emerald-700 underline">
                        {g.app.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <TierBadge tier={g.verdict.tier} />
                    </td>
                    <td className="px-4 py-3 tabular-nums">{handsOnText(g)}</td>
                    <td className="px-4 py-3">{waitText(g)}</td>
                    <td className="px-4 py-3 text-stone-600">{g.verdict.biggestBlocker}</td>
                    <td className="px-4 py-3">{g.composio.managed === true ? "Yes" : g.composio.managed === false ? "No, bring your own" : "Not listed"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-5">
        <h2 className="font-semibold">The question behind the question: when did I need to start?</h2>
        <p className="mt-1 text-sm text-stone-700">
          Most teams start on Composio&apos;s shared OAuth app, because it works in minutes. They find out they need their own app when they hit a wall: a missing
          permission, shared rate limits, or the price after 20,000 shared-app calls a month. Approval then takes time, and every user added in the meantime has
          to reconnect after the switch. Each guide has a <strong>Start-by planner</strong> that turns your numbers into a date to apply.
        </p>
      </section>

      {recent.length ? (
        <section>
          <h2 className="text-xl font-semibold tracking-tight">Recent live guides</h2>
          <p className="mt-1 text-sm text-stone-600">Written by the agent for visitors, not reviewed by a person.</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {recent.map((g) => (
              <li key={g.slug}>
                <Link href={`/g/${g.slug}`} className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 bg-white px-4 py-2.5 hover:border-emerald-400">
                  <span className="font-medium">{g.app.name}</span>
                  <span className="flex items-center gap-2 text-xs text-stone-500">
                    <TierBadge tier={g.verdict.tier} />
                    {g.meta.generatedAt.slice(0, 10)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
