import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

const getPlan = jest.fn<(code: string, id: number) => Promise<unknown>>();

jest.mock('qase-api-client', () => {
  const actual = jest.requireActual<typeof import('qase-api-client')>('qase-api-client');
  return {
    ...actual,
    PlansApi: jest.fn().mockImplementation(() => ({ getPlan })),
  };
});

import {
  extractQaseIdsFromTitle,
  isTestPlanFilterOn,
  loadTestPlanFilter,
  resetTestPlanFilterCache,
  TEST_PLAN_ENV,
  TestPlanFilter,
} from '../../src/plan/test-plan-filter';
import { TestResultType } from '../../src/models';
import { QaseReporter } from '../../src/qase';

const clearEnv = () => {
  for (const key of Object.keys(process.env)) {
    if (key.startsWith('QASE_')) Reflect.deleteProperty(process.env, key);
  }
};

describe('extractQaseIdsFromTitle', () => {
  it('reads the IDs of the title marker', () => {
    expect(extractQaseIdsFromTitle('login works (Qase ID: 1)')).toEqual([1]);
    expect(extractQaseIdsFromTitle('multi (Qase ID: 2,3)')).toEqual([2, 3]);
    expect(extractQaseIdsFromTitle('spaced (Qase ID: 2, 3)')).toEqual([2, 3]);
    expect(extractQaseIdsFromTitle('no colon (Qase ID 4)')).toEqual([4]);
    expect(extractQaseIdsFromTitle('no marker')).toEqual([]);
  });

  it('stays fast on long runs of whitespace', () => {
    const title = `(qase id${'\t'.repeat(100_000)}`;
    const started = Date.now();
    expect(extractQaseIdsFromTitle(title)).toEqual([]);
    expect(new TestPlanFilter(1, [1]).titlePattern().test(title)).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe('TestPlanFilter', () => {
  const plan = new TestPlanFilter(7, [1, 3]);

  it('includes a test when one of its IDs is in the plan', () => {
    expect(plan.includes(1)).toBe(true);
    expect(plan.includes([2, 3])).toBe(true);
    expect(plan.includes(['3'])).toBe(true);
    expect(plan.includes([2, 4])).toBe(false);
    expect(plan.includes(11)).toBe(false);
  });

  it('leaves out tests without an ID unless they are included', () => {
    expect(plan.includes(null)).toBe(false);
    expect(plan.includes([])).toBe(false);
    expect(new TestPlanFilter(7, [1], true).includes(undefined)).toBe(true);
  });

  it('judges a title by its marker', () => {
    expect(plan.includesTitle('a (Qase ID: 10,1)')).toBe(true);
    expect(plan.includesTitle('a (Qase ID: 21)')).toBe(false);
  });

  it('builds a title pattern that matches whole IDs only', () => {
    const re = plan.titlePattern();
    const matches = (title: string) => re.test(title);
    expect(matches('a (Qase ID: 1)')).toBe(true);
    expect(matches('a (Qase ID: 2,3)')).toBe(true);
    expect(matches('a (Qase ID: 10,1)')).toBe(true);
    expect(matches('a (Qase ID: 2, 3)')).toBe(true);
    expect(matches('a (Qase ID: 11)')).toBe(false);
    expect(matches('a (Qase ID: 21)')).toBe(false);
    expect(matches('a (Qase ID: 4,13)')).toBe(false);
    expect(matches('no id')).toBe(false);
  });

  it('matches titles without an ID when they are included', () => {
    const re = new TestPlanFilter(7, [1], true).titlePattern();
    expect(re.test('no id')).toBe(true);
    expect(re.test('a (Qase ID: 1)')).toBe(true);
    expect(re.test('a (Qase ID: 2)')).toBe(false);
  });

  it('matches nothing for an empty plan', () => {
    expect(new TestPlanFilter(7, []).titlePattern().test('a (Qase ID: 1)')).toBe(false);
  });

  it('drops results outside the plan and IDs outside the plan', () => {
    const result = (ids: number | number[] | null) => ({ title: 't', testops_id: ids }) as TestResultType;
    expect(plan.apply(result(1))?.testops_id).toBe(1);
    expect(plan.apply(result([1, 2, 3]))?.testops_id).toEqual([1, 3]);
    expect(plan.apply(result([2, 4]))).toBeNull();
    expect(plan.apply(result(null))).toBeNull();
    expect(new TestPlanFilter(7, [1], true).apply(result(null))).not.toBeNull();
  });

  it('round-trips through the environment', () => {
    const env = { [TEST_PLAN_ENV]: new TestPlanFilter(7, [1, 3], true).toEnv() };
    const restored = TestPlanFilter.fromEnv(env);
    expect(restored?.planId).toBe(7);
    expect(restored?.caseIds).toEqual([1, 3]);
    expect(restored?.includeTestsWithoutId).toBe(true);
    expect(TestPlanFilter.fromEnv({ [TEST_PLAN_ENV]: 'garbage' })).toBeUndefined();
    expect(TestPlanFilter.fromEnv({})).toBeUndefined();
  });
});

describe('isTestPlanFilterOn', () => {
  const on = { testops: { plan: { filter: true } } };

  it('follows the config without the variable', () => {
    expect(isTestPlanFilterOn(on, {})).toBe(true);
    expect(isTestPlanFilterOn({}, {})).toBe(false);
    expect(isTestPlanFilterOn(undefined, {})).toBe(false);
  });

  it('lets QASE_TESTOPS_PLAN_FILTER win', () => {
    expect(isTestPlanFilterOn({}, { QASE_TESTOPS_PLAN_FILTER: 'true' })).toBe(true);
    expect(isTestPlanFilterOn({}, { QASE_TESTOPS_PLAN_FILTER: '1' })).toBe(true);
    expect(isTestPlanFilterOn(on, { QASE_TESTOPS_PLAN_FILTER: 'false' })).toBe(false);
    expect(isTestPlanFilterOn(on, { QASE_TESTOPS_PLAN_FILTER: '' })).toBe(true);
  });
});

describe('loadTestPlanFilter', () => {
  const config = (plan: Record<string, unknown>) => ({
    mode: 'testops' as const,
    testops: { project: 'PRJ', api: { token: 'token' }, plan },
  });
  const log = jest.fn();

  beforeEach(() => {
    clearEnv();
    resetTestPlanFilterCache();
    getPlan.mockReset();
    log.mockReset();
  });

  afterEach(() => {
    clearEnv();
  });

  it('does nothing when the filter is off', async () => {
    expect(await loadTestPlanFilter(config({ id: 5 }), { log })).toBeUndefined();
    expect(getPlan).not.toHaveBeenCalled();
  });

  it('loads the cases of the plan and hands them to other processes', async () => {
    getPlan.mockResolvedValue({ data: { result: { cases: [{ case_id: 1 }, { case_id: 3 }] } } });

    const plan = await loadTestPlanFilter(config({ id: 5, filter: true }), { log });

    expect(getPlan).toHaveBeenCalledWith('PRJ', 5);
    expect(plan?.caseIds).toEqual([1, 3]);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('test plan 5 (2 cases)'));
    expect(TestPlanFilter.fromEnv()?.caseIds).toEqual([1, 3]);
  });

  it('fetches the plan once', async () => {
    getPlan.mockResolvedValue({ data: { result: { cases: [{ case_id: 1 }] } } });
    await Promise.all([
      loadTestPlanFilter(config({ id: 5, filter: true }), { log }),
      loadTestPlanFilter(config({ id: 5, filter: true }), { log }),
    ]);
    resetTestPlanFilterCache();
    await loadTestPlanFilter(config({ id: 5, filter: true }), { log });
    expect(getPlan).toHaveBeenCalledTimes(1);
  });

  it('reads the filter from QASE_* variables', async () => {
    process.env['QASE_TESTOPS_PLAN_FILTER'] = 'true';
    process.env['QASE_TESTOPS_PLAN_ID'] = '9';
    process.env['QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID'] = 'true';
    getPlan.mockResolvedValue({ data: { result: { cases: [] } } });

    const plan = await loadTestPlanFilter(config({}), { log });

    expect(getPlan).toHaveBeenCalledWith('PRJ', 9);
    expect(plan?.includeTestsWithoutId).toBe(true);
  });

  it('fails clearly when the plan cannot be loaded', async () => {
    getPlan.mockRejectedValue(new Error('Not found'));
    await expect(loadTestPlanFilter(config({ id: 5, filter: true }), { log }))
      .rejects.toThrow('Cannot load Qase test plan 5 of project PRJ: Not found');
    const error = await loadTestPlanFilter(config({ id: 5, filter: true }), { log }).catch((e: unknown) => e);
    expect((error as Error).cause).toBeUndefined();
  });

  it('fails when the filter is on without a plan or credentials', async () => {
    await expect(loadTestPlanFilter(config({ filter: true }), { log }))
      .rejects.toThrow('testops.plan.id');
    await expect(loadTestPlanFilter({ testops: { plan: { id: 5, filter: true } } }, { log }))
      .rejects.toThrow('testops.api.token');
  });

  it('is not supported in testops_multi mode', async () => {
    await expect(loadTestPlanFilter({ ...config({ id: 5, filter: true }), mode: 'testops_multi' }, { log }))
      .rejects.toThrow('testops_multi');
  });
});

describe('QaseReporter with a test plan', () => {
  beforeEach(() => {
    clearEnv();
    resetTestPlanFilterCache();
    (QaseReporter as unknown as { instance: unknown }).instance = undefined;
    process.env[TEST_PLAN_ENV] = new TestPlanFilter(5, [1]).toEnv();
  });

  afterEach(() => {
    clearEnv();
    (QaseReporter as unknown as { instance: unknown }).instance = undefined;
  });

  it('does not send the results of tests outside the plan', async () => {
    const reporter = QaseReporter.getInstance({
      mode: 'report',
      fallback: 'off',
      testops: { project: 'PRJ', api: { token: 'token' }, plan: { id: 5, filter: true } },
      report: { connections: { local: { path: './build/qase-plan-test' } } },
      frameworkPackage: 'test',
      frameworkName: 'test',
      reporterName: 'test-reporter',
      logging: { console: false, file: false },
    } as never);
    const result = (title: string, ids: number | number[] | null) =>
      ({
        id: title,
        title,
        testops_id: ids,
        execution: { status: 'passed', start_time: 0, end_time: 0, duration: 0, stacktrace: null, thread: null },
        fields: {},
        attachments: [],
        steps: [],
        params: {},
        group_params: {},
        author: null,
        relations: null,
        muted: false,
        message: null,
        signature: '',
        run_id: null,
        testops_project_mapping: null,
        preparedAttachments: [],
      }) as unknown as TestResultType;

    await reporter.addTestResult(result('in', 1));
    await reporter.addTestResult(result('out', 2));
    await reporter.addTestResult(result('multi', [1, 2]));
    await reporter.addTestResult(result('none', null));

    const sent = reporter.getResults();
    expect(sent.map((r) => r.title)).toEqual(['in', 'multi']);
    expect([sent[1]?.testops_id].flat()).toEqual([1]);
    expect(getPlan).not.toHaveBeenCalled();
  });
});
