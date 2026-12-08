"use client";
/**
 * The three stages, with steps you can tick off. Ticks are saved in this
 * browser only (localStorage), so a developer can come back and continue.
 */
import { useEffect, useState } from "react";
import type { Claim, Gate, Source, Stage, Step } from "@/lib/schema/guide";
import { ClaimChip } from "./ClaimChip";
import { ActorBadge } from "./ui";

interface Props {
  slug: string;
  stages: Stage[];
  steps: Step[];
  gates: Gate[];
  claims: Claim[];
  sources: Source[];
}

const STATUS_NOTE: Record<Stage["status"], string> = {
  applies: "",
  not_needed: "Not needed for this app",
  unknown: "The evidence does not say",
};

export function Ladder({ slug, stages, steps, gates, claims, sources }: Props) {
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
  const sourceById = new Map(sources.map((s) => [s.id, s]));
  const chip = (ids: string[]) => {
    const c = claimById.get(ids[0]);
    return c ? <ClaimChip claim={c} source={c.sourceId ? sourceById.get(c.sourceId) : undefined} /> : null;
  };
  const workSteps = steps.filter((s) => s.actor !== "provider");

  return (
    <div>
      <p className="mb-3 text-sm text-stone-500">
        {done.length} of {workSteps.length} steps ticked off · saved in this browser
      </p>
      <ol className="space-y-4">
        {stages.map((stage) => {
          const stageSteps = steps.filter((s) => s.stage === stage.stage);
          const stageGates = gates.filter((g) => g.stage === stage.stage && g.kind !== "none");
          return (
            <li key={stage.stage} className="rounded-xl border border-stone-200 bg-white">
              <div className="border-b border-stone-100 px-5 py-3">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Stage {stage.stage}</span>
                  <h3 className="font-semibold">{stage.title}</h3>
                  {STATUS_NOTE[stage.status] ? <span className="text-xs text-stone-500">· {STATUS_NOTE[stage.status]}</span> : null}
                </div>
                <p className="mt-1 text-sm text-stone-600">{stage.outcome}</p>
                {stage.limits ? <p className="mt-1 text-sm text-amber-800">Limits: {stage.limits}</p> : null}
              </div>
              <ul className="divide-y divide-stone-100">
                {stageSteps.map((s) => (
                  <li key={s.id} className="flex gap-3 px-5 py-3">
                    {s.actor === "provider" ? (
                      <span className="mt-0.5 h-4 w-4 shrink-0 text-center text-xs" aria-hidden>⏳</span>
                    ) : (
                      <input
                        type="checkbox"
                        className="mt-1 h-4 w-4 shrink-0 accent-emerald-600"
                        checked={done.includes(s.id)}
                        onChange={() => toggle(s.id)}
                        aria-label={`Mark "${s.title}" as done`}
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`font-medium ${done.includes(s.id) ? "text-stone-400 line-through" : ""}`}>{s.title}</span>
                        <ActorBadge actor={s.actor} />
                        {s.minutes && s.minutes.max > 0 ? (
                          <span className="text-xs text-stone-500">~{s.minutes.min}–{s.minutes.max} min</span>
                        ) : null}
                        {chip(s.claimIds)}
                      </div>
                      {s.detail ? <p className="mt-1 text-sm text-stone-600">{s.detail}</p> : null}
                      {s.url ? (
                        <a href={s.url} target="_blank" rel="noreferrer" className="mt-1 inline-block break-all text-sm text-emerald-700 underline">
                          {s.url}
                        </a>
                      ) : null}
                      {s.handoffReason ? (
                        <p className="mt-1 text-xs text-stone-500">
                          Why you: {s.handoffReason}
                          {s.actorBasis === "observed" ? " (seen in our hand test)" : ""}
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
                {stageGates.map((g) => (
                  <li key={g.id} className="flex gap-3 bg-amber-50/60 px-5 py-3">
                    <span className="mt-0.5 shrink-0 text-xs" aria-hidden>🚧</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{g.title}</span>
                        <span className="rounded bg-amber-100 px-1.5 py-px text-[11px] font-medium text-amber-900">
                          {g.conditional ? "Only some apps" : "Every app"}
                        </span>
                        {g.waitText ? <span className="text-xs text-stone-600">Stated wait: {g.waitText}</span> : <span className="text-xs text-stone-500">No published wait</span>}
                        {chip(g.claimIds)}
                      </div>
                      <p className="mt-1 text-sm text-stone-600">{g.appliesWhen}</p>
                    </div>
                  </li>
                ))}
                {stageSteps.length === 0 && stageGates.length === 0 ? (
                  <li className="px-5 py-3 text-sm text-stone-500">Nothing to do at this stage.</li>
                ) : null}
              </ul>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
