/**
 * The Start-by planner: "when do I need to apply for my own OAuth app?"
 *
 * Plain arithmetic, no AI. The idea in one sentence: if approval takes
 * W weeks and you will outgrow Composio's shared app in C weeks, you must
 * apply by week C − W, and every user you add before your own app is live
 * will have to reconnect when you switch.
 *
 * Prices come from Composio's public pricing page (see src/data/composio.json)
 * and are shown on screen with the date they were read.
 */

export interface PlannerInput {
  usersNow: number;
  newUsersPerWeek: number;
  callsPerUserPerMonth: number;
  /** How long approval of your own OAuth app is expected to take. */
  approvalWeeks: number;
  /** "What if I wait this many weeks before applying?" */
  delayWeeks: number;
}

export interface PlannerPricing {
  managedIncludedCallsPerMonth: number; // 20,000 shared-app calls included
  managedRatePerCall: number; // e.g. $0.002 for Gmail after the included calls
  includedCallsPerMonth: number; // 100,000 calls included in total
  ownRatePerCall: number; // $0.0003 per call on your own app after that
  managedAccountsIncluded: number; // 1,000 shared-app connections included
  managedAccountRate: number; // $0.10 one-time per extra connection
}

export interface PlannerResult {
  monthlyCallsNow: number;
  /** Weeks until monthly calls pass the shared-app allowance. 0 = already past. null = never at this growth. */
  weeksUntilCap: number | null;
  /** Weeks from today until you must apply. Negative = you are late by that many weeks. null = no cap in sight. */
  applyInWeeks: number | null;
  /** Monthly usage cost today on the shared app vs your own (the $29 Pro fee is the same for both, so it is left out). */
  monthlyCostSharedNow: number;
  monthlyCostOwnNow: number;
  /** Users who must reconnect if you apply today and switch as soon as you are approved. */
  reconnectIfApplyNow: number;
  /** Users who must reconnect if you wait `delayWeeks` before applying. */
  reconnectIfDelay: number;
  /** Extra usage cost of staying on the shared app for the delay. */
  extraCostOfDelay: number;
}

const WEEKS_PER_MONTH = 52 / 12;

export function usersAt(input: PlannerInput, week: number): number {
  return input.usersNow + input.newUsersPerWeek * week;
}

export function monthlyCalls(input: PlannerInput, week: number): number {
  return usersAt(input, week) * input.callsPerUserPerMonth;
}

/** Monthly usage cost on the shared app (Pro plan) for a given volume. */
export function sharedMonthlyCost(calls: number, users: number, p: PlannerPricing): number {
  const extraCalls = Math.max(0, calls - p.managedIncludedCallsPerMonth) * p.managedRatePerCall;
  // Extra connections are a one-time charge; spread over 12 months so it can be compared per month.
  const extraAccounts = (Math.max(0, users - p.managedAccountsIncluded) * p.managedAccountRate) / 12;
  return extraCalls + extraAccounts;
}

/** Monthly usage cost on your own OAuth app (Pro plan) for a given volume. */
export function ownMonthlyCost(calls: number, p: PlannerPricing): number {
  return Math.max(0, calls - p.includedCallsPerMonth) * p.ownRatePerCall;
}

export function weeksUntilCap(input: PlannerInput, p: PlannerPricing): number | null {
  if (input.callsPerUserPerMonth <= 0) return null;
  const usersAtCap = p.managedIncludedCallsPerMonth / input.callsPerUserPerMonth;
  if (input.usersNow >= usersAtCap) return 0;
  if (input.newUsersPerWeek <= 0) return null;
  return Math.ceil((usersAtCap - input.usersNow) / input.newUsersPerWeek);
}

export function plan(input: PlannerInput, p: PlannerPricing): PlannerResult {
  const cap = weeksUntilCap(input, p);
  const callsNow = monthlyCalls(input, 0);

  // Extra cost of the delay, added up week by week.
  let extraCostOfDelay = 0;
  for (let w = 0; w < input.delayWeeks; w++) {
    const gap = sharedMonthlyCost(monthlyCalls(input, w), usersAt(input, w), p) - ownMonthlyCost(monthlyCalls(input, w), p);
    extraCostOfDelay += Math.max(0, gap) / WEEKS_PER_MONTH;
  }

  return {
    monthlyCallsNow: callsNow,
    weeksUntilCap: cap,
    applyInWeeks: cap === null ? null : cap - input.approvalWeeks,
    monthlyCostSharedNow: sharedMonthlyCost(callsNow, input.usersNow, p),
    monthlyCostOwnNow: ownMonthlyCost(callsNow, p),
    reconnectIfApplyNow: Math.round(usersAt(input, input.approvalWeeks)),
    reconnectIfDelay: Math.round(usersAt(input, input.delayWeeks + input.approvalWeeks)),
    extraCostOfDelay: Math.round(extraCostOfDelay * 100) / 100,
  };
}
