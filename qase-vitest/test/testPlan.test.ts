/* eslint-disable */
import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { TestPlanFilter } from 'qase-javascript-commons';
import { applyTestPlan, combineTestNamePatterns } from '../src/modules/testPlan';
import { VitestQaseReporter } from '../src/index';

const loadTestPlanFilter = jest.fn<(...args: unknown[]) => Promise<TestPlanFilter | undefined>>();

jest.mock('qase-javascript-commons', () => {
  const actual = jest.requireActual<typeof import('qase-javascript-commons')>('qase-javascript-commons');
  return {
    ...actual,
    QaseReporter: {
      getInstance: jest.fn(() => ({ isCaptureLogs: () => false, isMarkAsFlaky: () => false })),
    },
    ConfigLoader: jest.fn().mockImplementation(() => ({ load: jest.fn(() => null) })),
    loadTestPlanFilter: (...args: unknown[]) => loadTestPlanFilter(...args),
  };
});

// Vitest matches the pattern against the full name: describe titles and the test name joined by spaces.
const names = [
  'auth login (Qase ID: 1)',
  'auth logout (Qase ID: 2)',
  'cart checkout (Qase ID: 2,3)',
  'cart no id',
  'cart eleven (Qase ID: 11)',
];
const selected = (pattern: RegExp) => names.filter((name) => name.match(pattern));

const mkVitest = (testNamePattern?: RegExp, override?: RegExp) => {
  const host: any = {
    config: { testNamePattern },
    provide: jest.fn(),
    override,
    getGlobalTestNamePattern: jest.fn(() => host.override ?? host.config.testNamePattern),
    setGlobalTestNamePattern: jest.fn((pattern: RegExp) => { host.override = pattern; }),
  };
  return host;
};

describe('combineTestNamePatterns', () => {
  const plan = new TestPlanFilter(5, [1, 3]).titlePattern();

  it('uses the plan pattern alone without a user pattern', () => {
    expect(combineTestNamePatterns(plan, undefined)).toBe(plan);
    expect(selected(plan)).toEqual(['auth login (Qase ID: 1)', 'cart checkout (Qase ID: 2,3)']);
  });

  it('selects the tests matching both the user pattern and the plan', () => {
    expect(selected(combineTestNamePatterns(plan, /cart/))).toEqual(['cart checkout (Qase ID: 2,3)']);
    expect(selected(combineTestNamePatterns(plan, /^auth/))).toEqual(['auth login (Qase ID: 1)']);
    expect(selected(combineTestNamePatterns(plan, /logout/))).toEqual([]);
  });

  it('keeps the flags of the user pattern', () => {
    expect(combineTestNamePatterns(plan, /CART/i).flags).toBe('i');
    expect(selected(combineTestNamePatterns(plan, /CART/))).toEqual([]);
  });

  it('runs tests without an ID when the plan includes them', () => {
    const withoutId = new TestPlanFilter(5, [1], true).titlePattern();
    expect(selected(combineTestNamePatterns(withoutId, /cart/))).toEqual(['cart no id']);
  });
});

describe('applyTestPlan', () => {
  it('sets the combined pattern from the current global pattern', () => {
    const vitest = mkVitest(undefined, /cart/);
    const pattern = applyTestPlan(vitest, new TestPlanFilter(5, [3]));
    expect(vitest.setGlobalTestNamePattern).toHaveBeenCalledWith(pattern);
    expect(selected(pattern)).toEqual(['cart checkout (Qase ID: 2,3)']);
  });

  it('falls back to config.testNamePattern without getGlobalTestNamePattern', () => {
    const vitest = mkVitest(/auth/);
    delete vitest.getGlobalTestNamePattern;
    const pattern = applyTestPlan(vitest, new TestPlanFilter(5, [1, 3]));
    expect(selected(pattern)).toEqual(['auth login (Qase ID: 1)']);
  });
});

describe('VitestQaseReporter.onInit with a test plan', () => {
  beforeEach(() => loadTestPlanFilter.mockReset());

  it('restricts the run to the plan', async () => {
    loadTestPlanFilter.mockResolvedValue(new TestPlanFilter(5, [1]));
    const vitest = mkVitest();
    await new VitestQaseReporter({ testops: { plan: { id: 5, filter: true } } }).onInit?.(vitest);
    expect(loadTestPlanFilter).toHaveBeenCalledWith(expect.objectContaining({ testops: { plan: { id: 5, filter: true } } }));
    expect(selected(vitest.override)).toEqual(['auth login (Qase ID: 1)']);
  });

  it('leaves the pattern alone when the filter is off', async () => {
    loadTestPlanFilter.mockResolvedValue(undefined);
    const vitest = mkVitest();
    await new VitestQaseReporter({}).onInit?.(vitest);
    expect(vitest.setGlobalTestNamePattern).not.toHaveBeenCalled();
  });

  it('fails with the plan load error, without the HTTP error that holds the token', async () => {
    const httpError = { config: { headers: { Token: 'secret' } } };
    loadTestPlanFilter.mockRejectedValue(
      new Error('Cannot load Qase test plan 5 of project DEMO: 404 Not found', { cause: httpError }),
    );
    const error = await new VitestQaseReporter({}).onInit?.(mkVitest()).catch((e: unknown) => e) as Error;
    expect(error.message).toBe('Cannot load Qase test plan 5 of project DEMO: 404 Not found');
    expect(error.cause).toBeUndefined();
  });
});
