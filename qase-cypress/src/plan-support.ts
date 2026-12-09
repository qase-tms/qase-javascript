// Runs in the browser as part of `cypress-qase-reporter/support`: no Node or commons imports here.

/** The config key that carries the plan to the browser. */
export const TEST_PLAN_CONFIG_KEY = 'qaseTestPlan';

/** The plan as the plugin hands it to the browser: a pattern for the titles of the tests to run. */
export interface BrowserTestPlan {
  planId: number;
  pattern: string;
  flags: string;
}

interface PrunableTest {
  title: string;
}

// Mocha keeps `.only` tests and suites in private lists that replace the regular ones when the
// run starts, so a pruned `.only` test would come back unless these are pruned too.
interface PrunableSuite {
  tests: PrunableTest[];
  suites: PrunableSuite[];
  total(): number;
  _onlyTests?: PrunableTest[];
  _onlySuites?: PrunableSuite[];
}

export function isBrowserTestPlan(value: unknown): value is BrowserTestPlan {
  if (!value || typeof value !== 'object') return false;
  const plan = value as Record<string, unknown>;
  return typeof plan['planId'] === 'number'
    && typeof plan['pattern'] === 'string'
    && typeof plan['flags'] === 'string';
}

export function titleMatcher(plan: BrowserTestPlan): (title: string) => boolean {
  const pattern = new RegExp(plan.pattern, plan.flags);
  return (title) => pattern.test(title);
}

/** Removes the tests that do not match and the suites left without tests. */
export function pruneSuite(suite: PrunableSuite, keep: (title: string) => boolean): void {
  const keepTest = (test: PrunableTest): boolean => keep(test.title);
  suite.tests = suite.tests.filter(keepTest);
  if (suite._onlyTests) suite._onlyTests = suite._onlyTests.filter(keepTest);

  suite.suites.forEach((child) => pruneSuite(child, keep));
  const notEmpty = (child: PrunableSuite): boolean => child.total() > 0;
  suite.suites = suite.suites.filter(notEmpty);
  if (suite._onlySuites) suite._onlySuites = suite._onlySuites.filter(notEmpty);
}

type Declare = ((...args: unknown[]) => unknown) & { only?: (...args: unknown[]) => unknown };

/**
 * Prunes the root suite once the spec has declared its tests.
 *
 * The spec file declares every test synchronously, and `qase(id, it(...))` sets the ID on the
 * test right after `it()` returns, so the titles are final in the first microtask after the
 * first declaration. Cypress starts the run later, after the spec script has finished.
 */
export function pruneAfterDeclaration(
  globals: Record<string, unknown>,
  prune: () => void,
): void {
  let scheduled = false;
  const schedule = (): void => {
    if (scheduled) return;
    scheduled = true;
    void Promise.resolve().then(prune);
  };

  const wrap = (fn: (...args: unknown[]) => unknown) => function (this: unknown, ...args: unknown[]): unknown {
    schedule();
    return fn.apply(this, args);
  };

  for (const name of ['describe', 'context', 'it', 'specify']) {
    const original = globals[name] as Declare | undefined;
    if (typeof original !== 'function') continue;
    const wrapped: Declare = Object.assign(wrap(original), original);
    if (typeof original.only === 'function') wrapped.only = wrap(original.only);
    globals[name] = wrapped;
  }
}
