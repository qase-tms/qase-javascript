import { createRequire } from 'module';
import path from 'path';
import type { Runner, Suite, Test } from 'mocha';
import { loadTestPlanFilter, TestPlanFilter } from 'qase-javascript-commons';

/*
 * Runs only the tests of a Qase test plan. Loaded with `--require mocha-qase-reporter/plan`.
 *
 * Serial runs: `mochaGlobalSetup` loads the plan and removes the other tests from the root suite
 * before the run starts. Parallel runs: the workers load no global setup, so the root
 * `beforeAll` hook prunes each worker's root suite, with the plan inherited from the main process
 * through the environment.
 */

interface MochaSuiteInternals {
  _onlyTests?: Test[];
  _onlySuites?: Suite[];
  hasOnly?: () => boolean;
}

const pruned = new WeakSet<Suite>();

function hasOnly(suite: Suite): boolean {
  const internals = suite as unknown as MochaSuiteInternals;
  return typeof internals.hasOnly === 'function' ? internals.hasOnly() : false;
}

function pruneSuite(suite: Suite, keep: (test: Test) => boolean): number {
  const internals = suite as unknown as MochaSuiteInternals;
  const before = suite.tests.length;
  suite.tests = suite.tests.filter(keep);
  let removed = before - suite.tests.length;
  // Mocha swaps `tests` for `_onlyTests` when the run starts, so `.only` tests outside the plan
  // would come back if they were left there.
  if (internals._onlyTests) internals._onlyTests = internals._onlyTests.filter(keep);

  for (const child of suite.suites) removed += pruneSuite(child, keep);
  suite.suites = suite.suites.filter((child) => child.total() > 0);
  if (internals._onlySuites) {
    internals._onlySuites = internals._onlySuites.filter((child) => child.total() > 0);
  }
  return removed;
}

/**
 * Removes the tests outside the plan, and the suites left empty, from a root suite. Returns how
 * many tests were removed.
 */
export function pruneRootSuite(root: Suite, filter: TestPlanFilter): number {
  if (pruned.has(root)) return 0;
  pruned.add(root);

  const restricted = hasOnly(root);
  let removed = pruneSuite(root, (test) => filter.includesTitle(test.title));
  // `.only` and the plan both narrow the run. When no `.only` test is in the plan, nothing is
  // left to run; without this the remaining plan tests would run as if `.only` were not there.
  if (restricted && !hasOnly(root)) {
    removed += root.total();
    pruneSuite(root, () => false);
  }
  return removed;
}

function rootOf(suite: Suite): Suite {
  let root = suite;
  while (root.parent) root = root.parent;
  return root;
}

function warnOnOldMocha(): void {
  try {
    const require = createRequire(path.join(process.cwd(), 'noop.js'));
    const { version } = require('mocha/package.json') as { version: string };
    if (Number(version.split('.')[0]) < 8) {
      console.warn(
        `qase: Mocha ${version} does not support root hooks; the Qase test plan filter is not applied `
        + 'and every test runs (results outside the plan are not sent). Mocha 8 or newer is required.',
      );
    }
  } catch {
    // Mocha is not resolvable from the working directory; nothing to check.
  }
}

warnOnOldMocha();

// Mocha prints the whole error object, and the HTTP client error in `cause` buries the message.
async function loadPlan(): Promise<TestPlanFilter | undefined> {
  try {
    return await loadTestPlanFilter();
  } catch (error) {
    if (error instanceof Error && error.cause !== undefined) {
      const brief = new Error(error.message);
      brief.name = error.name;
      throw brief;
    }
    throw error;
  }
}

export async function mochaGlobalSetup(this: Runner): Promise<void> {
  const filter = await loadPlan();
  if (!filter) return;
  // In parallel mode this root suite is empty; the workers prune their own suites.
  pruneRootSuite(this.suite, filter);
  const runner = this as Runner & { grepTotal?: (suite: Suite) => number };
  runner.total = typeof runner.grepTotal === 'function' ? runner.grepTotal(this.suite) : this.suite.total();
}

export const mochaHooks = {
  async beforeAll(this: Mocha.Context): Promise<void> {
    const hook = this.test;
    if (!hook?.parent) return;
    const root = rootOf(hook.parent);
    if (pruned.has(root)) return;
    // Reuses the plan the main process put into the environment; loads it only on Mocha
    // versions that run no global setup.
    const filter = await loadPlan();
    if (filter) pruneRootSuite(root, filter);
  },
};
