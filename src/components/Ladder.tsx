"use client";
/**
 * The steps as one numbered list, split into the three stages, laid out the way
 * Clerk's and Nango's OAuth setup guides do it: a numbered circle per step on a
 * thin line, the title, then the details. Click a number to tick the step off;
 * ticks are saved in this browser only (localStorage), so a developer can come
 * back and carry on.
 */
import { useEffect, useState } from "react";
import type { Claim, Gate, Stage, Step } from "@/lib/schema/guide";
import { ClaimChip } from "./ClaimChip";
import { ActorBadge } from "./ui";

interface Props {
  slug: string;
  stages: Stage[];
  steps: Step[];
  gates: Gate[];
  claims: Claim[];
  /** Claim id → the number of the References entry it points to. */
  claimRefs: Record<string, number>;
}

const STATUS_NOTE: Record<Stage["status"], string> = {
  applies: "",
  not_needed: "Not needed for this app",
  unknown: "The sources don't say",
};

/** "github.com/settings/applications/new" from a URL, for link text. */
function shortUrl(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
}

export function Ladder({ slug, stages, steps, gates, claims, claimRefs }: Props) {
  const storageKey = `greenlight:${slug}`;
  const [done, setDone] = useState<string[]>([]);
  useEffect(() => {
    try {
      setDone(JSON.parse(localStorage.getItem(storageKey) ?? "[]"));
    } catch {
      /* ignore broken storage */
    }
  }, [storageKey]);
  const toggle = (id: string) => {
    const next = done.includes(id) ? done.filter((d) => d !== id) : [...done, id];
    setDone(next);
    localStorage.setItem(storageKey, JSON.stringify(next));
  };

  const claimById = new Map(claims.map((c) => [c.id, c]));
  const cite = (ids: string[]) => {
    const c = claimById.get(ids[0]);
    return c ? <ClaimChip claim={c} refNo={claimRefs[c.id]} base={`/g/${slug}/references`} /> : null;
  };
  // Numbers run on across the stages (1, 2, 3 … not 1 again in each stage). Provider waits get no number.
  const ordered = stages.flatMap((st) => steps.filter((s) => s.stage === st.stage));
  const workSteps = ordered.filter((s) => s.actor !== "provider");
  const numberOf = new Map(workSteps.map((s, i) => [s.id, i + 1]));

  return (
    <div>
      <div className="space-y-7">
        {stages.map((stage) => {
          const stageSteps = ordered.filter((s) => s.stage === stage.stage);
          const stageGates = gates.filter((g) => g.stage === stage.stage && g.kind !== "none");
          return (
            <section key={stage.stage}>
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                Stage {stage.stage}
                {STATUS_NOTE[stage.status] ? <span className="font-normal normal-case tracking-normal text-stone-500"> · {STATUS_NOTE[stage.status]}</span> : null}
              </p>
              <h3 className="mt-0.5 font-semibold">{stage.title}</h3>
              <p className="mt-0.5 text-sm text-stone-600">{stage.outcome}</p>
              {stage.limits ? <p className="mt-1 text-sm text-amber-800">Limits: {stage.limits}</p> : null}

              {stageSteps.length ? (
                <ol className="mt-4">
                  {stageSteps.map((s) => {
                    const num = numberOf.get(s.id);
                    const isDone = done.includes(s.id);
                    return (
                      <li key={s.id} className="group relative flex gap-4 pb-6 last:pb-0">
                        <span aria-hidden className="absolute bottom-0 left-[15px] top-8 w-px bg-stone-200 group-last:hidden" />
                        {num ? (
                          <button
                            type="button"
                            onClick={() => toggle(s.id)}
                            aria-pressed={isDone}
                            aria-label={`${isDone ? "Untick" : "Tick off"} step ${num}: ${s.title}`}
                            title={isDone ? "Done. Click to untick" : "Click to tick off"}
                            className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold transition-colors ${
                              isDone ? "border-emerald-600 bg-emerald-600 text-white" : "border-stone-300 bg-white text-stone-700 hover:border-emerald-500"
                            }`}
                          >
                            {isDone ? "✓" : num}
                          </button>
                        ) : (
                          <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-stone-50 text-sm" aria-hidden>
                            ⏳
                          </span>
                        )}
                        <div className="min-w-0 flex-1 pt-1">
                          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                            <h4 className={`font-medium ${isDone ? "text-stone-400 line-through" : ""}`}>{s.title}</h4>
                            <span className="flex items-center gap-2 text-xs text-stone-500">
                              <ActorBadge actor={s.actor} />
                              {s.minutes && s.minutes.max > 0 ? `${s.minutes.min}–${s.minutes.max} min` : null}
                            </span>
                          </div>
                          <p className="mt-1 text-sm leading-relaxed text-stone-600">
                            {s.detail} {cite(s.claimIds)}
                          </p>
                          {s.url ? (
                            <a href={s.url} target="_blank" rel="noreferrer" className="mt-1.5 inline-block break-all text-sm font-medium text-emerald-700 hover:underline">
                              Open {shortUrl(s.url)} ↗
                            </a>
                          ) : null}
                          {s.handoffReason ? (
                            <p className="mt-1.5 text-xs text-stone-500">
                              <span className="font-medium text-stone-600">Why you: </span>
                              {s.handoffReason}
                              {s.actorBasis === "observed" ? " (seen in our hand test)" : ""}
                            </p>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              ) : null}

              {stageGates.map((g) => (
                <div key={g.id} className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                    {g.unclear ? "Approval: unclear if every app needs it" : g.conditional ? "Approval for some apps" : "Approval for every app"}
                    <span className="font-normal normal-case tracking-normal"> · {g.waitText ? `Stated wait: ${g.waitText}` : "No published wait"}</span>
                  </p>
                  <p className="mt-0.5 font-medium text-amber-950">{g.title}</p>
                  <p className="mt-0.5 text-sm text-amber-950/80">
                    {g.appliesWhen} {cite(g.claimIds)}
                  </p>
                </div>
              ))}

              {stageSteps.length === 0 && stageGates.length === 0 ? <p className="mt-3 text-sm text-stone-500">Nothing to do at this stage.</p> : null}
            </section>
          );
        })}
      </div>
    </div>
  );
}
