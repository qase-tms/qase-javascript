import { loadTestPlanFilter } from 'qase-javascript-commons';
import type { TestPlanFilter } from 'qase-javascript-commons';
import { MetadataParser } from './modules/metadataParser';

/** The signature of TestCafe's `filter` option and `runner.filter()`. */
export type TestFilter = (
  testName: string,
  fixtureName: string,
  fixturePath: string,
  testMeta: Record<string, string> | undefined,
  fixtureMeta: Record<string, string> | undefined,
) => Promise<boolean>;

/**
 * Creates a TestCafe filter that runs only the tests of the Qase test plan.
 *
 * Without options, the plan settings come from qase.config.json and QASE_* variables. The plan
 * is loaded once, on the first call. With `testops.plan.filter` off, every test runs.
 */
export function createFilter(options?: Parameters<typeof loadTestPlanFilter>[0]): TestFilter {
  // TestCafe calls the filter for every test at once, so they share one load.
  let plan: Promise<TestPlanFilter | undefined> | undefined;

  return async (_testName, _fixtureName, _fixturePath, testMeta) => {
    plan ??= loadTestPlanFilter(options);
    const filter = await plan;
    if (!filter) return true;
    // Only the test's own meta: the reporter reads the ID from it, not from the fixture.
    return filter.includes(MetadataParser.parseIds(testMeta ?? {}));
  };
}

/**
 * Runs only the tests of the Qase test plan, set up in qase.config.json or QASE_* variables.
 *
 * @example
 * // .testcaferc.js
 * module.exports = { filter: require('testcafe-reporter-qase/plan').filter };
 */
export const filter: TestFilter = createFilter();
