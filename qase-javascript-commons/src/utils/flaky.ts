import { TestResultType } from '../models';

/**
 * Marks the result's test case as flaky in Qase, through the `is_flaky` system field. Meant for
 * a test that passed after a failed attempt, when `markAsFlaky` is on.
 */
export function markResultAsFlaky(result: TestResultType): void {
  result.fields = { ...result.fields, is_flaky: 'true' };
}
