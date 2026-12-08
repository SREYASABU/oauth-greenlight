/**
 * "Do you need your own app yet?" Whether Composio lends a shared OAuth app
 * for this provider, the own-team shortcut, and the Start-by planner.
 * Every statement about Composio here comes from its public docs and pricing
 * page (links at the bottom of the card).
 */
import type { Claim, Guide, Source } from "@/lib/schema/guide";
import { composioPricing, composioSources, COMPOSIO_CALLBACK_URL, COMPOSIO_DOCS } from "@/lib/composio";
import { ClaimChip } from "./ClaimChip";
import { StartByPlanner } from "./StartByPlanner";
import { Card, SectionTitle } from "./ui";

const LINKS: [string, string][] = [
  ["Managed vs your own app", COMPOSIO_DOCS.managedVsOwn],
  ["Move to your own app", COMPOSIO_DOCS.moveToOwn],
  ["Which apps are managed", composioSources.managed],
  ["Pricing", composioSources.pricing],
];

export function ComposioCard({ guide }: { guide: Guide }) {
  const { composio, app } = guide;
  const claimById = new Map<string, Claim>(guide.claims.map((c) => [c.id, c]));
  const sourceById = new Map<string, Source>(guide.sources.map((s) => [s.id, s]));
  const shortcutClaim = guide.ownTeamShortcut ? claimById.get(guide.ownTeamShortcut.claimIds[0]) : undefined;
  const rate = composio.managedRatePerCall ?? composioPricing.managedStandardRatePerCall;
  const days = guide.verdict.calendarDays;
  const evidenceApprovalWeeks = days ? Math.ceil(days.max / 7) : null;
  const included = composioPricing.managedIncludedCallsPerMonth.toLocaleString("en-US");

  return (
    <Card>
      <SectionTitle sub="Composio lends its own OAuth app for some providers. Here is whether that applies, and when to move to yours.">
        Do you need your own app yet?
      </SectionTitle>

      {composio.managed === true ? (
        <div className="space-y-2 text-sm text-stone-700">
          <p>
            <strong>Not to start.</strong> Composio lends a shared OAuth app for {app.name}, and it works in production, so your users can connect today
            without any of the steps below.
          </p>
          <p>Composio&apos;s docs list the reasons to move to your own app:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>you need a permission (scope) outside what Composio&apos;s app asks for;</li>
            <li>you hit rate limits you share with other Composio customers;</li>
            <li>you want your own app name on the consent screen your users see.</li>
          </ul>
          <p>
            Price is a fourth reason: after {included} shared-app calls a month, each call costs ${rate} on the shared app against ${composioPricing.ownRatePerCall}{" "}
            on your own.
          </p>
          <p>
            When you move, every existing user has to reconnect once, because their tokens belong to Composio&apos;s app. Composio&apos;s advice is to move
            early: fewer users to reconnect. Approval can take weeks, so the real question is when to start.
          </p>
        </div>
      ) : composio.managed === false ? (
        <p className="text-sm text-stone-700">
          <strong>Yes, from day one.</strong> Composio does not lend a shared OAuth app for {app.name} (its directory, read {composio.snapshotDate}), so no user can
          connect until your own app exists. Register this address as the redirect URI:{" "}
          <code className="break-all rounded bg-stone-100 px-1 py-px text-xs">{COMPOSIO_CALLBACK_URL}</code>{" "}
          <a href={COMPOSIO_DOCS.ownAppCallback} target="_blank" rel="noreferrer" className="text-xs underline">
            (Composio docs)
          </a>
        </p>
      ) : (
        <p className="text-sm text-stone-700">
          {app.name} is not in Composio&apos;s toolkit directory as read on {composio.snapshotDate}. If you connect it some other way, the steps below still apply.
        </p>
      )}

      {guide.ownTeamShortcut ? (
        <div className="mt-4 rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <strong>Only your own team will use it?</strong>
            {shortcutClaim ? (
              <ClaimChip claim={shortcutClaim} source={shortcutClaim.sourceId ? sourceById.get(shortcutClaim.sourceId) : undefined} />
            ) : null}
          </div>
          <p className="mt-1 text-stone-700">{guide.ownTeamShortcut.text}</p>
        </div>
      ) : null}

      {composio.managed === true ? (
        <div className="mt-4">
          <StartByPlanner
            appName={app.name}
            pricing={composioPricing}
            managedRatePerCall={rate}
            snapshotDate={composio.snapshotDate}
            evidenceApprovalWeeks={evidenceApprovalWeeks}
          />
        </div>
      ) : null}

      <p className="mt-3 text-xs text-stone-500">
        From Composio&apos;s public pages, read {composio.snapshotDate}:{" "}
        {LINKS.map(([label, href], i) => (
          <span key={href}>
            {i > 0 ? " · " : ""}
            <a href={href} target="_blank" rel="noreferrer" className="underline">
              {label}
            </a>
          </span>
        ))}
      </p>
    </Card>
  );
}
