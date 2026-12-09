import { applyTestPlan, findCircusState, PLAN_GLOBAL, PlanGlobal } from './modules/testPlan';

/**
 * Runs in the worker as the first `setupFilesAfterEnv` entry, which the reporter adds when
 * `testops.plan.filter` is on. It removes the tests outside the plan from the file's tree in a
 * top-level beforeAll: that hook runs after the file has declared its tests and before any of
 * them, concurrent ones included, start.
 */

type Globals = Record<string, unknown> & { beforeAll?: (fn: () => void) => void };

const globals = globalThis as Globals;
const plan = globals[PLAN_GLOBAL] as PlanGlobal | undefined;

if (plan) {
  const pattern = new RegExp(plan.pattern, plan.flags);
  if (!findCircusState() || !globals.beforeAll) {
    console.warn('qase: the Qase test plan is not applied to this file: it needs the default jest-circus test runner.');
  } else {
    const filter = (): void => {
      const state = findCircusState();
      if (state) applyTestPlan(state.rootDescribeBlock, (name) => pattern.test(name), filter);
    };
    globals.beforeAll(filter);
  }
}
