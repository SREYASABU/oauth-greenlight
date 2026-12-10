/**
 * One guide, split over three pages:
 *  1. Overview (/g/<slug>): the short answer and your next step.
 *  2. Steps (/g/<slug>/steps): what to have ready, the three stages (who does each step), and what to do when stuck.
 *  3. References (/g/<slug>/references): every page the guide rests on, and every claim by how we know it.
 * GuideShell draws the title and the tabs that every page shares.
 */
import type { ReactNode } from "react";
import Link from "next/link";
import { visibleStages, type Guide } from "@/lib/schema/guide";
import { agentBrief, guideToMarkdown, unblockEmail } from "@/lib/export";
import { buildReferences } from "@/lib/references";
import { registrableDomain } from "@/lib/research/urls";
import { ClaimChip, RefLinks } from "./ClaimChip";
import { CopyMenu } from "./CopyMenu";
import { CopyButton } from "./CopyButton";
import { EvidenceLedger } from "./EvidenceLedger";
import { Ladder } from "./Ladder";
import { Card, hostOf, SectionTitle } from "./ui";
import { VerdictCard } from "./VerdictCard";

const REQUIREMENT_LABELS: Record<Guide["requirements"][number]["kind"], string> = {
  privacy_policy: "Privacy policy",
  terms_of_service: "Terms of service",
  homepage: "Public homepage",
  verified_domain: "Verified domain",
  demo_video: "Demo video",
  scope_justification: "Reason for each permission",
  test_account_for_reviewer: "Test account for the reviewer",
  security_assessment: "Security assessment",
  business_verification: "Business verification",
  minimum_installs: "Minimum installs",
  paid_plan: "Paid plan",
  other: "Other",
};

/** Where the page address goes in the copied Markdown (the browser swaps in the real one). */
const PAGE_URL_TOKEN = "__PAGE_URL__";

export type GuideTab = "overview" | "steps" | "references";

const TABS: { id: GuideTab; title: string; path: string }[] = [
  { id: "overview", title: "Overview", path: "" },
  { id: "steps", title: "Steps", path: "/steps" },
  { id: "references", title: "References", path: "/references" },
];

function ModeBanner({ guide }: { guide: Guide }) {
  const { meta, app } = guide;
  if (meta.mode === "not_oauth") {
    return (
      <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
        <strong>{app.name} does not seem to use OAuth for outside apps.</strong> The sources we found describe API keys only, so there is no OAuth app to
        register or get approved. Check the References page before relying on this.
      </div>
    );
  }
  if (meta.mode === "evidence_only") {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <strong>The AI could not write this guide</strong> (the free AI models were busy or out of quota), so the Steps page shows the raw text we found instead.
        Search again later for a full guide.
      </div>
    );
  }
  if (meta.mode === "thin") {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <strong>Thin evidence.</strong> We found few sources we could check for {app.name}. Treat the steps as a starting point; the email under &ldquo;If you
        get stuck&rdquo; on the Steps page asks the provider what is missing.
      </div>
    );
  }
  return null;
}

/** The evidence label for the first claim behind a statement, with its reference number. */
function chipFor(guide: Guide) {
  const claimById = new Map(guide.claims.map((c) => [c.id, c]));
  const refs = buildReferences(guide).claim;
  return function chip(ids: string[]) {
    const c = claimById.get(ids[0]);
    return c ? <ClaimChip claim={c} refNo={refs[c.id]} base={`/g/${guide.slug}/references`} /> : null;
  };
}

/** Live guides: which app the agent took the search to mean, with a way to pick another. */
function WrongApp({ guide }: { guide: Guide }) {
  const id = guide.meta.identified;
  if (!id) return null;
  const site = guide.app.website ? hostOf(guide.app.website) : null;
  // An app on the same website as this one (Sage Intacct and Sage Accounting) is searched by name.
  const searchFor = (a: { name: string; domain: string }) => (a.domain && (!site || a.domain !== registrableDomain(site)) ? a.domain : a.name);
  return (
    <details className="mt-2 text-sm text-stone-600">
      <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        This guide is for {guide.app.name}
        {id.description ? `, ${id.description}` : ""}
        {site ? ` (${site})` : ""}.{" "}
        <span className="font-medium text-stone-900 underline decoration-stone-300 underline-offset-2">Not the app you meant?</span>
      </summary>
      <div className="mt-2 max-w-xl rounded-xl border border-stone-200 bg-white p-3">
        {id.alternatives.length ? (
          <>
            <p>&ldquo;{id.input}&rdquo; could also mean:</p>
            <ul className="mt-1 space-y-1">
              {id.alternatives.map((a) => (
                <li key={a.name}>
                  <Link href={`/?run=${encodeURIComponent(searchFor(a))}`} className="font-medium text-emerald-700 underline">
                    {a.name}
                  </Link>
                  <span className="text-stone-500">
                    {a.domain ? ` · ${a.domain}` : ""}
                    {a.description ? ` · ${a.description}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <p className={id.alternatives.length ? "mt-2" : ""}>
          {id.alternatives.length ? "Or " : ""}
          <Link href="/" className="underline">
            {id.alternatives.length ? "search again" : "Search again"}
          </Link>{" "}
          with the app&apos;s website instead of its name, so the agent knows exactly which one you mean.
        </p>
      </div>
    </details>
  );
}

export function GuideShell({ guide, tab, children }: { guide: Guide; tab: GuideTab; children: ReactNode }) {
  const { app } = guide;
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">{app.name}: getting an OAuth app set up and approved</h1>
        <p className="mt-1 text-stone-600">
          Provider: {app.provider}
          {app.consoleUrl ? (
            <>
              {" · "}
              <a href={app.consoleUrl} target="_blank" rel="noreferrer" className="underline">
                Developer console
              </a>
            </>
          ) : null}
          {app.docsUrl ? (
            <>
              {" · "}
              <a href={app.docsUrl} target="_blank" rel="noreferrer" className="underline">
                OAuth docs
              </a>
            </>
          ) : null}
        </p>
        <WrongApp guide={guide} />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <nav className="flex gap-2 text-sm" aria-label="Guide pages">
            {TABS.map((t) => (
              <Link
                key={t.id}
                href={`/g/${guide.slug}${t.path}`}
                aria-current={t.id === tab ? "page" : undefined}
                className={
                  t.id === tab
                    ? "rounded-full bg-stone-900 px-3.5 py-1 font-medium text-white"
                    : "rounded-full border border-stone-300 bg-white px-3.5 py-1 font-medium text-stone-700 hover:border-emerald-500"
                }
              >
                {t.title}
              </Link>
            ))}
          </nav>
          <CopyMenu slug={guide.slug} brief={agentBrief(guide)} markdown={guideToMarkdown(guide, PAGE_URL_TOKEN)} urlToken={PAGE_URL_TOKEN} />
        </div>
      </header>
      <ModeBanner guide={guide} />
      {children}
    </div>
  );
}

export function GuideOverview({ guide }: { guide: Guide }) {
  const chip = chipFor(guide);
  // The next step is one of the steps; it points to the same reference as that step.
  const next = guide.steps.find((s) => s.title === guide.nextStep.text || (guide.nextStep.url !== null && s.url === guide.nextStep.url));
  return (
    <>
      <VerdictCard guide={guide} />

      <section className="rounded-xl border-2 border-emerald-500 bg-emerald-50 p-5">
        <div className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Your next step</div>
        <p className="mt-1 text-lg font-medium">
          {guide.nextStep.text} {next ? chip(next.claimIds) : null}
        </p>
        {guide.nextStep.url ? (
          <a
            href={guide.nextStep.url}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-block rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            Open it →
          </a>
        ) : null}
        <p className="mt-3 text-sm">
          <Link href={`/g/${guide.slug}/steps`} className="font-medium text-emerald-800 underline">
            See all the steps →
          </Link>
        </p>
      </section>
    </>
  );
}

export function GuideSteps({ guide }: { guide: Guide }) {
  const { meta, app } = guide;
  const chip = chipFor(guide);
  const email = unblockEmail(guide);
  const hasSteps = meta.mode !== "evidence_only" && meta.mode !== "not_oauth";

  return (
    <>
      {guide.requirements.length ? (
        <Card>
          <SectionTitle>Before you start</SectionTitle>
          <ul className="space-y-2.5 text-sm">
            {guide.requirements.map((r, i) => (
              <li key={i} className="flex gap-2.5">
                <span aria-hidden className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-700">
                  ✓
                </span>
                <span className="leading-relaxed text-stone-700">
                  {r.kind !== "other" ? <strong className="font-medium text-stone-900">{REQUIREMENT_LABELS[r.kind]}. </strong> : null}
                  {r.detail} {chip(r.claimIds)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {hasSteps ? (
        <Card>
          <SectionTitle>The steps</SectionTitle>
          <Ladder slug={guide.slug} stages={visibleStages(guide)} steps={guide.steps} gates={guide.gates} claims={guide.claims} claimRefs={buildReferences(guide).claim} />
        </Card>
      ) : meta.mode === "evidence_only" ? (
        <FoundText guide={guide} />
      ) : (
        <Card>
          <p className="text-sm text-stone-600">There are no OAuth steps: {app.name} seems to use API keys only.</p>
        </Card>
      )}

      <Card>
        <SectionTitle>If you get stuck</SectionTitle>
        {guide.blockers.length ? (
          <ul className="divide-y divide-stone-100 text-sm">
            {guide.blockers.map((b, i) => (
              <li key={i} className="py-3 first:pt-0 last:pb-0">
                <p className="font-medium text-stone-900">{b.problem}</p>
                <p className="mt-0.5 leading-relaxed text-stone-600">
                  {b.fix} {chip(b.claimIds)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-stone-500">No common blockers found in the sources.</p>
        )}
        {guide.whileWaiting.length ? (
          <>
            <h3 className="mt-5 border-t border-stone-100 pt-4 font-semibold">While you wait</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-stone-700">
              {guide.whileWaiting.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </>
        ) : null}
        {guide.unknowns.length ? (
          <>
            <h3 className="mt-5 border-t border-stone-100 pt-4 font-semibold">What we could not find out</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-stone-700">
              {guide.unknowns.map((u) => (
                <li key={u}>{u}</li>
              ))}
            </ul>
          </>
        ) : null}
        {email ? (
          <details className="mt-4 rounded-lg border border-stone-200 p-3">
            <summary className="cursor-pointer text-sm font-medium">Ready-to-send email to {app.provider}&apos;s developer support</summary>
            <p className="mt-2 text-sm">
              <span className="text-stone-500">Subject:</span> {email.subject}
            </p>
            <pre className="mt-2 whitespace-pre-wrap rounded bg-stone-50 p-3 font-sans text-sm text-stone-700">{email.body}</pre>
            <div className="mt-2">
              <CopyButton label="Copy email" text={`Subject: ${email.subject}\n\n${email.body}`} />
            </div>
          </details>
        ) : null}
      </Card>
    </>
  );
}

/** When the AI couldn't write the steps: the text the agent found, by question, each pointing to its page in References. */
function FoundText({ guide }: { guide: Guide }) {
  const refs = buildReferences(guide).source;
  const passages = guide.meta.evidencePassages ?? [];
  return (
    <Card>
      <SectionTitle>What the agent found</SectionTitle>
      {passages.length ? (
        <ul className="divide-y divide-stone-100 border-t border-stone-100">
          {passages.map((p, i) => (
            <li key={i} className="py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">{p.question}</p>
              <p className="mt-1.5 whitespace-pre-line border-l-2 border-stone-200 pl-3 text-sm leading-relaxed text-stone-600">
                {p.text} <RefLinks numbers={[refs[p.sourceId]]} base={`/g/${guide.slug}/references`} />
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-stone-500">The agent found no useful text on the pages it read.</p>
      )}
    </Card>
  );
}

export function GuideReferences({ guide }: { guide: Guide }) {
  return <EvidenceLedger guide={guide} />;
}
