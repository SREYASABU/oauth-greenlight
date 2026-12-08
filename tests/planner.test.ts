import { describe, expect, it } from "vitest";
import { ownMonthlyCost, plan, sharedMonthlyCost, weeksUntilCap, type PlannerPricing } from "@/lib/planner/startBy";

const pricing: PlannerPricing = {
  managedIncludedCallsPerMonth: 20_000,
  managedRatePerCall: 0.002,
  includedCallsPerMonth: 100_000,
  ownRatePerCall: 0.0003,
  managedAccountsIncluded: 1000,
  managedAccountRate: 0.1,
};

describe("costs", () => {
  it("charges shared-app calls above 20,000 at the app's rate", () => {
    expect(sharedMonthlyCost(30_000, 100, pricing)).toBeCloseTo(20);
  });
  it("charges own-app calls only above 100,000", () => {
    expect(ownMonthlyCost(30_000, pricing)).toBe(0);
    expect(ownMonthlyCost(200_000, pricing)).toBeCloseTo(30);
  });
});

describe("weeksUntilCap", () => {
  const base = { approvalWeeks: 6, delayWeeks: 4 };
  it("is 0 when already over the shared-app allowance", () => {
    expect(weeksUntilCap({ ...base, usersNow: 500, newUsersPerWeek: 10, callsPerUserPerMonth: 50 }, pricing)).toBe(0);
  });
  it("is null when there is no growth and no cap in sight", () => {
    expect(weeksUntilCap({ ...base, usersNow: 10, newUsersPerWeek: 0, callsPerUserPerMonth: 50 }, pricing)).toBeNull();
  });
  it("counts the weeks until monthly calls pass 20,000", () => {
    // 20,000 / 50 calls = 400 users; from 100 users at +30/week -> 10 weeks
    expect(weeksUntilCap({ ...base, usersNow: 100, newUsersPerWeek: 30, callsPerUserPerMonth: 50 }, pricing)).toBe(10);
  });
});

describe("plan", () => {
  it("works out the apply-by week, reconnects and the cost of waiting", () => {
    const r = plan({ usersNow: 100, newUsersPerWeek: 30, callsPerUserPerMonth: 50, approvalWeeks: 6, delayWeeks: 4 }, pricing);
    expect(r.weeksUntilCap).toBe(10);
    expect(r.applyInWeeks).toBe(4); // 10 weeks to the cap minus 6 weeks of approval
    expect(r.reconnectIfApplyNow).toBe(280); // 100 + 30 x 6
    expect(r.reconnectIfDelay).toBe(400); // 100 + 30 x 10
    expect(r.extraCostOfDelay).toBe(0); // still under the allowance during the delay
  });

  it("shows a negative apply-by when you are already late", () => {
    const r = plan({ usersNow: 380, newUsersPerWeek: 30, callsPerUserPerMonth: 50, approvalWeeks: 6, delayWeeks: 4 }, pricing);
    expect(r.applyInWeeks).toBeLessThan(0);
    expect(r.extraCostOfDelay).toBeGreaterThan(0);
  });
});
