/**
 * One guide, top to bottom: the short answer, your next step, whether you
 * need your own app yet, the three stages, requirements, what to do when
 * stuck, and how we know.
 */
import Link from "next/link";
import { evidenceGroup, type Guide } from "@/lib/schema/guide";
import { agentBrief, unblockEmail } from "@/lib/export";
import { ClaimChip } from "./ClaimChip";
import { ComposioCard } from "./ComposioCard";
import { CopyButton } from "./CopyButton";
import { EvidenceLedger } from "./EvidenceLedger";
import { Ladder } from "./Ladder";
import { ShareBar } from "./ShareBar";
import { Card, SectionTitle } from "./ui";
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

function ModeBanner({ guide }: { guide: Guide }) {
  const { meta, app } = guide;
  if (meta.mode === "not_oauth") {
    return (
      <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
        <strong>{app.name} does not seem to use OAuth for outside apps.</strong> The sources we found describe API keys only, so there is no OAuth app to
        register or get approved. Check the evidence below before relying on this.
      </div>
    );
  }
  if (meta.mode === "evidence_only") {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <strong>The AI could not write this guide</strong> (its free daily limit was reached), so this page shows the raw evidence we gathered instead.
        Run it again later for a full guide.
      </div>
    );
  }
  if (meta.mode === "thin") {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <strong>Thin evidence.</strong> We found few sources we could check for {app.name}. Treat the steps as a starting point; the email under &ldquo;If you
        get stuck&rdquo; asks the provider what is missing.
      </div>
    );
  }
  return null;
}

export function GuideView({ guide }: { guide: Guide }) {
  const { meta, app } = guide;
  const claimById = new Map(guide.claims.map((c) => [c.id, c]));
  const sourceById = new Map(guide.sources.map((s) => [s.id, s]));
  const chip = (ids: string[]) => {
    const c = claimById.get(ids[0]);
    return c ? <ClaimChip claim={c} source={c.sourceId ? sourceById.get(c.sourceId) : undefined} /> : null;
  };
  const counts = { Tested: 0, Sourced: 0, Uncertain: 0 };
  for (const c of guide.claims) counts[evidenceGroup(c.status)]++;
  const email = unblockEmail(guide);
  const secs = meta.durationMs ? Math.round(meta.durationMs / 1000) : null;

  return (
    <div className="space-y-6">
      <header>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {meta.reviewed ? (
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-medium text-emerald-800">Reviewed by a person · {meta.reviewed.at}</span>
          ) : meta.origin === "library" ? (
            <span className="rounded-full bg-sky-100 px-2.5 py-0.5 font-medium text-sky-800">
              Library guide · written from the provider&apos;s docs, every quote checked by code
            </span>
          ) : (
            <span className="rounded-full bg-violet-100 px-2.5 py-0.5 font-medium text-violet-800">
              Written live by the agent · not reviewed by a person
            </span>
          )}
          <span className="text-stone-500">
            {meta.origin === "live" ? `Generated ${meta.generatedAt.slice(0, 16).replace("T", " ")} UTC${secs ? ` in ${secs} s` : ""}` : `Checked ${meta.generatedAt.slice(0, 10)}`}
            {" · "}
            {counts.Tested} tested · {counts.Sourced} sourced · {counts.Uncertain} uncertain
          </span>
        </div>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">{app.name}: getting an OAuth app set up and approved</h1>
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
        {meta.reviewed?.note ? <p className="mt-1 text-sm text-stone-500">Reviewer&apos;s note: {meta.reviewed.note}</p> : null}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <ShareBar slug={guide.slug} brief={agentBrief(guide)} />
          <Link
            href={`/?run=${encodeURIComponent(app.name)}`}
            className="rounded-lg bg-stone-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-stone-700"
          >
            Run the agent again live
          </Link>
        </div>
      </header>

      <ModeBanner guide={guide} />
      <VerdictCard guide={guide} />

      <section className="rounded-xl border-2 border-emerald-500 bg-emerald-50 p-5">
        <div className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Your next step</div>
        <p className="mt-1 text-lg font-medium">{guide.nextStep.text}</p>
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
      </section>

      <ComposioCard guide={guide} />

      {meta.mode !== "evidence_only" && meta.mode !== "not_oauth" ? (
        <Card>
          <SectionTitle sub="Tick steps off as you go. Each step says who can do it: an agent, you, or nobody (waiting on the provider).">
            The path, in three stages
          </SectionTitle>
          <Ladder slug={guide.slug} stages={guide.stages} steps={guide.steps} gates={guide.gates} claims={guide.claims} sources={guide.sources} />
        </Card>
      ) : null}

      {guide.requirements.length ? (
        <Card>
          <SectionTitle sub="What to have ready before you ask for review.">Requirements and gotchas</SectionTitle>
          <ul className="space-y-2 text-sm">
            {guide.requirements.map((r, i) => (
              <li key={i} className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{REQUIREMENT_LABELS[r.kind]}:</span>
                <span className="text-stone-700">{r.detail}</span>
                {chip(r.claimIds)}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card>
        <SectionTitle>If you get stuck</SectionTitle>
        {guide.blockers.length ? (
          <ul className="space-y-2 text-sm">
            {guide.blockers.map((b, i) => (
              <li key={i}>
                <div className="flex flex-wrap items-center gap-2">
                  <strong>{b.problem}</strong>
                  {chip(b.claimIds)}
                </div>
                <p className="text-stone-700">{b.fix}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-stone-500">No common blockers found in the sources.</p>
        )}
        {guide.whileWaiting.length ? (
          <>
            <h3 className="mt-4 font-semibold">While you wait</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-stone-700">
              {guide.whileWaiting.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </>
        ) : null}
        {guide.unknowns.length ? (
          <>
            <h3 className="mt-4 font-semibold">What we could not find out</h3>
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

      <EvidenceLedger guide={guide} />
    </div>
  );
}
