/** /library: the four hand-checked guides, side by side. */
import type { Metadata } from "next";
import Link from "next/link";
import { TierBadge } from "@/components/ui";
import { libraryGuides } from "@/data/library";
import { handsOnText, waitText } from "@/lib/export";

export const metadata: Metadata = { title: "Library" };

export default function LibraryPage() {
  return (
    <section>
      <h1 className="text-3xl font-semibold tracking-tight">Library</h1>
      <p className="mt-2 max-w-2xl text-stone-600">
        Four apps, each hard in a different way. They are written from each provider&apos;s own docs, and code checks every quote against the page.
      </p>
      <Link
        href="/"
        className="mt-4 inline-block rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-700"
      >
        Search any other app →
      </Link>
      <div className="mt-6 overflow-x-auto rounded-xl border border-stone-200 bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-stone-200 text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-4 py-3 font-medium">App</th>
              <th className="px-4 py-3 font-medium">Difficulty</th>
              <th className="px-4 py-3 font-medium">Hands-on</th>
              <th className="px-4 py-3 font-medium">Waiting</th>
              <th className="px-4 py-3 font-medium">Biggest blocker</th>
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
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
