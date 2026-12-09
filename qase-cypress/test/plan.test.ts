import { describe, expect, it } from '@jest/globals';
import { TestPlanFilter } from 'qase-javascript-commons';
import { isTestPlanRequested, toBrowserTestPlan } from '../src/plan';
import { titleMatcher } from '../src/plan-support';

describe('isTestPlanRequested', () => {
  it('follows testops.plan.filter', () => {
    expect(isTestPlanRequested({ testops: { plan: { filter: true } } }, {})).toBe(true);
    expect(isTestPlanRequested({ testops: { plan: { id: 1 } } }, {})).toBe(false);
    expect(isTestPlanRequested(null, {})).toBe(false);
  });

  it('lets QASE_TESTOPS_PLAN_FILTER override the config', () => {
    expect(isTestPlanRequested(null, { QASE_TESTOPS_PLAN_FILTER: 'true' })).toBe(true);
    expect(isTestPlanRequested(null, { QASE_TESTOPS_PLAN_FILTER: '1' })).toBe(true);
    expect(isTestPlanRequested({ testops: { plan: { filter: true } } }, { QASE_TESTOPS_PLAN_FILTER: 'false' })).toBe(false);
  });
});

describe('toBrowserTestPlan', () => {
  it('matches the titles qase() produces, by whole ID', () => {
    const matches = titleMatcher(toBrowserTestPlan(new TestPlanFilter(5, [1, 3])));
    expect(matches('login (Qase ID: 1)')).toBe(true);
    expect(matches('multi (Qase ID: 2,3)')).toBe(true);
    expect(matches('other (Qase ID: 11)')).toBe(false);
    expect(matches('no id')).toBe(false);
  });

  it('keeps tests without an ID when the plan includes them', () => {
    const matches = titleMatcher(toBrowserTestPlan(new TestPlanFilter(5, [1], true)));
    expect(matches('no id')).toBe(true);
    expect(matches('other (Qase ID: 2)')).toBe(false);
  });
});
