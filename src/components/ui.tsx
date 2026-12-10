/** Small presentational pieces shared by every page. No state, safe in server and client components. */
import type { ReactNode } from "react";
import { evidenceGroup, type Actor, type EvidenceStatus } from "@/lib/schema/guide";
import { TIER_LABELS } from "@/lib/scoring/tier";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-xl border border-stone-200 bg-white p-5 ${className}`}>{children}</section>;
}

export function SectionTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-3">
      <h2 className="text-lg font-semibold tracking-tight">{children}</h2>
      {sub ? <p className="mt-0.5 text-sm text-stone-500">{sub}</p> : null}
    </div>
  );
}

const TIER_STYLE: Record<number, string> = {
  1: "bg-emerald-100 text-emerald-800",
  2: "bg-lime-100 text-lime-800",
  3: "bg-amber-100 text-amber-800",
  4: "bg-orange-100 text-orange-800",
  5: "bg-red-100 text-red-800",
};

/** One difficulty tag: the hardest case (tier.max). */
export function TierBadge({ tier }: { tier: { min: number; max: number } | null }) {
  if (!tier) return <span className="whitespace-nowrap rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-600">Not rated</span>;
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${TIER_STYLE[tier.max]}`}>{TIER_LABELS[tier.max]}</span>;
}

const GROUP_STYLE = {
  Tested: "bg-sky-100 text-sky-800 border-sky-200",
  Sourced: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Uncertain: "bg-amber-50 text-amber-800 border-amber-200",
} as const;

/** The coloured dot for each evidence group (Tested, Sourced, Uncertain), shown in the small labels. */
export const EVIDENCE_DOT = { Tested: "bg-sky-500", Sourced: "bg-emerald-500", Uncertain: "bg-amber-500" } as const;

/** "6 Dec 2026" from an ISO date. */
export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** "docs.github.com" from a URL. */
export function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

const STATUS_WORD: Record<EvidenceStatus, string> = {
  attempted: "Tested by hand",
  probed: "Tested live",
  official: "Provider docs",
  third_party: "Other source",
  uncertain: "Uncertain",
};

export function EvidenceBadge({ status }: { status: EvidenceStatus }) {
  return (
    <span className={`inline-flex items-center rounded border px-1.5 py-px text-[11px] font-medium ${GROUP_STYLE[evidenceGroup(status)]}`}>
      {STATUS_WORD[status]}
    </span>
  );
}

const ACTOR_STYLE: Record<Actor, string> = {
  agent: "bg-violet-100 text-violet-800",
  you: "bg-stone-800 text-white",
  provider: "bg-stone-100 text-stone-600",
};
const ACTOR_WORD: Record<Actor, string> = { agent: "Agent can do", you: "You", provider: "Provider wait" };

export function ActorBadge({ actor }: { actor: Actor }) {
  return <span className={`shrink-0 rounded px-1.5 py-px text-[11px] font-medium ${ACTOR_STYLE[actor]}`}>{ACTOR_WORD[actor]}</span>;
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-stone-500">{label}</div>
      <div className="mt-1 text-base font-semibold">{value}</div>
      {hint ? <div className="mt-0.5 text-xs text-stone-500">{hint}</div> : null}
    </div>
  );
}
