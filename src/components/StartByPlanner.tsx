"use client";
/**
 * The Start-by planner: "when do I need to apply for my own OAuth app?"
 * All arithmetic lives in src/lib/planner/startBy.ts (tested); this file is inputs and words.
 */
import { useEffect, useState } from "react";
import { plan, type PlannerPricing } from "@/lib/planner/startBy";

interface Props {
  appName: string;
  pricing: Omit<PlannerPricing, "managedRatePerCall"> & { proMonthlyUsd: number };
  managedRatePerCall: number;
  snapshotDate: string;
  /** Worst-case approval time from the guide's evidence, in weeks. null = no source states one. */
  evidenceApprovalWeeks: number | null;
}

const usd = (n: number) =>
  n >= 100 ? `$${Math.round(n).toLocaleString("en-US")}` : `$${n.toFixed(2)}`;
const num = (n: number) => Math.round(n).toLocaleString("en-US");

function NumberField({
  label,
  value,
  onChange,
  step = 1,
  hint,
}: {
  label: string;
  value: number | "";
  onChange: (v: number | "") => void;
  step?: number;
  hint?: string;
}) {
  return (
    <label className="block text-sm">
      <span className="text-stone-600">{label}</span>
      <input
        type="number"
        min={0}
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value === "" ? "" : Math.max(0, Number(e.target.value)))}
        className="mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 tabular-nums focus:border-emerald-500 focus:outline-none"
      />
      {hint ? <span className="mt-0.5 block text-xs text-stone-500">{hint}</span> : null}
    </label>
  );
}

export function StartByPlanner({ appName, pricing, managedRatePerCall, snapshotDate, evidenceApprovalWeeks }: Props) {
  const [usersNow, setUsersNow] = useState<number | "">(40);
  const [newUsersPerWeek, setNewUsersPerWeek] = useState<number | "">(15);
  const [callsPerUser, setCallsPerUser] = useState<number | "">(250);
  const [approvalWeeks, setApprovalWeeks] = useState<number | "">(evidenceApprovalWeeks ?? "");
  const [delayWeeks, setDelayWeeks] = useState<number | "">(4);
  const [rate, setRate] = useState<number | "">(managedRatePerCall);
  // Dates depend on today's date in the visitor's browser, so they are only shown after the page loads.
  const [today, setToday] = useState<Date | null>(null);
  useEffect(() => setToday(new Date()), []);

  const n = (v: number | "") => (v === "" ? 0 : v);
  const r = plan(
    {
      usersNow: n(usersNow),
      newUsersPerWeek: n(newUsersPerWeek),
      callsPerUserPerMonth: n(callsPerUser),
      approvalWeeks: n(approvalWeeks),
      delayWeeks: n(delayWeeks),
    },
    { ...pricing, managedRatePerCall: n(rate) },
  );
  const dateIn = (weeks: number) =>
    today
      ? new Date(today.getTime() + weeks * 7 * 86_400_000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
      : null;
  const missingApproval = approvalWeeks === "";

  let applyLine: React.ReactNode;
  if (missingApproval) {
    applyLine = <>Enter how long you expect approval to take to see the date to apply by.</>;
  } else if (r.applyInWeeks === null) {
    applyLine = <>At this growth you stay under the shared app&apos;s monthly allowance, so there is no deadline from the cap.</>;
  } else if (r.applyInWeeks <= 0) {
    applyLine = (
      <>
        <strong className="text-red-700">Apply today.</strong>{" "}
        {r.applyInWeeks < 0 ? `You are already ${-r.applyInWeeks} week${r.applyInWeeks === -1 ? "" : "s"} late for approval to land before you pass the cap.` : "Approval will only just land before you pass the cap."}
      </>
    );
  } else {
    applyLine = (
      <>
        <strong>Apply by {dateIn(r.applyInWeeks) ?? `week ${r.applyInWeeks}`}</strong> ({r.applyInWeeks} week{r.applyInWeeks === 1 ? "" : "s"} from today), so your
        own app is approved before you pass the cap.
      </>
    );
  }

  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
      <h3 className="font-semibold">Start-by planner</h3>
      <p className="mt-0.5 text-sm text-stone-600">
        Approval takes time, and every user who connects through the shared app before yours is live will have to reconnect when you switch.
        Put in your numbers to see when to apply.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
        <NumberField label="Users connected now" value={usersNow} onChange={setUsersNow} />
        <NumberField label="New users per week" value={newUsersPerWeek} onChange={setNewUsersPerWeek} />
        <NumberField label="Tool calls per user per month" value={callsPerUser} onChange={setCallsPerUser} />
        <NumberField
          label="Approval time (weeks)"
          value={approvalWeeks}
          onChange={setApprovalWeeks}
          hint={
            evidenceApprovalWeeks === null
              ? "No source states one. Enter your own estimate."
              : `From this guide's evidence (worst case). Edit if yours needs less.`
          }
        />
        <NumberField label="What if I wait (weeks)" value={delayWeeks} onChange={setDelayWeeks} />
        <NumberField label="Shared-app price per call ($)" value={rate} onChange={setRate} step={0.0001} hint={`Composio's price for ${appName}`} />
      </div>

      <ul className="mt-4 space-y-2 text-sm">
        <li>
          <span className="text-stone-500">Shared-app cap: </span>
          {r.weeksUntilCap === null ? (
            <>you stay under {num(pricing.managedIncludedCallsPerMonth)} calls a month at this growth.</>
          ) : r.weeksUntilCap === 0 ? (
            <>you are already past {num(pricing.managedIncludedCallsPerMonth)} calls a month ({num(r.monthlyCallsNow)} now).</>
          ) : (
            <>
              you pass {num(pricing.managedIncludedCallsPerMonth)} calls a month in about <strong>{r.weeksUntilCap} weeks</strong>
              {dateIn(r.weeksUntilCap) ? ` (${dateIn(r.weeksUntilCap)})` : ""}.
            </>
          )}
        </li>
        <li>
          <span className="text-stone-500">When to apply: </span>
          {applyLine}
        </li>
        <li>
          <span className="text-stone-500">Usage cost today: </span>
          {usd(r.monthlyCostSharedNow)} a month on the shared app, against {usd(r.monthlyCostOwnNow)} on your own (the ${pricing.proMonthlyUsd} plan fee is the same either way).
        </li>
        {!missingApproval ? (
          <li>
            <span className="text-stone-500">Reconnects: </span>
            apply today and about <strong>{num(r.reconnectIfApplyNow)} users</strong> reconnect when you switch. Wait {n(delayWeeks)} weeks and it is about{" "}
            <strong>{num(r.reconnectIfDelay)}</strong>
            {r.extraCostOfDelay > 0 ? <>, plus about {usd(r.extraCostOfDelay)} extra in shared-app usage</> : null}.
          </li>
        ) : null}
      </ul>
      <p className="mt-3 text-xs text-stone-500">
        Pro plan prices (${pricing.proMonthlyUsd} a month) from Composio&apos;s public pricing page, read {snapshotDate}: {num(pricing.managedIncludedCallsPerMonth)} shared-app calls included a month, then the
        per-call price above; {num(pricing.includedCallsPerMonth)} calls included in total, then ${pricing.ownRatePerCall} per call on your own app;{" "}
        {num(pricing.managedAccountsIncluded)} shared-app connections included, then ${pricing.managedAccountRate.toFixed(2)} each (spread over 12 months here).
        Reconnect counts assume you switch as soon as you are approved.
      </p>
    </div>
  );
}
