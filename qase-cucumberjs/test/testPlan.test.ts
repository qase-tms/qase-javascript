/* eslint-disable */
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { PickleTag } from '@cucumber/messages';
import { TestPlanFilter } from 'qase-javascript-commons';
import plugin from '../src/plan';
import {
  FilterablePickle,
  filterPickles,
  getPlanPluginState,
  isPlanFilterOn,
  planCoordinator,
  setPlanPluginState,
} from '../src/modules/testPlan';

const loadTestPlanFilter = jest.fn<(...args: unknown[]) => Promise<TestPlanFilter | undefined>>();

jest.mock('qase-javascript-commons', () => {
  const actual = jest.requireActual<typeof import('qase-javascript-commons')>('qase-javascript-commons');
  return { ...actual, loadTestPlanFilter: (...args: unknown[]) => loadTestPlanFilter(...args) };
});

function pickle(name: string, ...tags: string[]): FilterablePickle & { name: string } {
  return { name, pickle: { tags: tags.map((t) => ({ name: t, astNodeId: '' }) as PickleTag) } };
}

const pickles = [
  pickle('one', '@QaseID=1'),
  pickle('two', '@QaseID=2'),
  pickle('two and three', '@QaseID=2,3'),
  pickle('legacy three', '@Q-3'),
  pickle('legacy eleven', '@q11'),
  pickle('no id', '@smoke'),
];

const names = (list: readonly { name: string }[]) => list.map((p) => p.name);

describe('filterPickles', () => {
  it('keeps the pickles whose Qase ID tags meet the plan', () => {
    const plan = new TestPlanFilter(5, [1, 3]);
    expect(names(filterPickles(plan, pickles))).toEqual(['one', 'two and three', 'legacy three']);
  });

  it('keeps pickles without an ID when includeTestsWithoutId is on', () => {
    const plan = new TestPlanFilter(5, [1], true);
    expect(names(filterPickles(plan, pickles))).toEqual(['one', 'no id']);
  });

  it('keeps nothing for an empty plan', () => {
    expect(filterPickles(new TestPlanFilter(5, []), pickles)).toEqual([]);
  });
});

describe('plan plugin', () => {
  type Transformer = (p: readonly FilterablePickle[]) => readonly FilterablePickle[];
  let transformers: Transformer[];
  const context = (operation = 'runCucumber') => ({
    operation,
    transform: (_event: 'pickles:filter', t: Transformer) => { transformers.push(t); },
    logger: { info: jest.fn() },
  });

  beforeEach(() => {
    transformers = [];
    loadTestPlanFilter.mockReset();
    setPlanPluginState(undefined);
  });

  it('is a Cucumber plugin', () => {
    expect(plugin.type).toBe('plugin');
    expect(plugin.coordinator).toBe(planCoordinator);
  });

  it('registers a pickles filter when the plan filter is on', async () => {
    loadTestPlanFilter.mockResolvedValue(new TestPlanFilter(5, [2]));
    await planCoordinator(context());
    expect(transformers).toHaveLength(1);
    expect(names(transformers[0]!(pickles) as typeof pickles)).toEqual(['two', 'two and three']);
    expect(getPlanPluginState()).toBe('applied');
  });

  it('does nothing when the plan filter is off', async () => {
    loadTestPlanFilter.mockResolvedValue(undefined);
    await planCoordinator(context());
    expect(transformers).toHaveLength(0);
    expect(getPlanPluginState()).toBe('off');
  });

  it('only acts when Cucumber runs the tests', async () => {
    await planCoordinator(context('loadSources'));
    expect(loadTestPlanFilter).not.toHaveBeenCalled();
    expect(getPlanPluginState()).toBeUndefined();
  });

  it('fails when the plan cannot be loaded', async () => {
    loadTestPlanFilter.mockRejectedValue(new Error('Cannot load Qase test plan 5'));
    await expect(planCoordinator(context())).rejects.toThrow('Cannot load Qase test plan 5');
    expect(transformers).toHaveLength(0);
  });

  it('logs through the Cucumber logger', async () => {
    loadTestPlanFilter.mockResolvedValue(undefined);
    const ctx = context();
    await planCoordinator(ctx);
    const log = (loadTestPlanFilter.mock.calls[0]![1] as { log: (m: string) => void }).log;
    log('loaded');
    expect(ctx.logger.info).toHaveBeenCalledWith('qase: loaded');
  });
});

describe('isPlanFilterOn', () => {
  const on = { testops: { plan: { filter: true } } };

  it('reads the config', () => {
    expect(isPlanFilterOn(on, {})).toBe(true);
    expect(isPlanFilterOn({}, {})).toBe(false);
    expect(isPlanFilterOn(undefined, {})).toBe(false);
  });

  it('lets QASE_TESTOPS_PLAN_FILTER win', () => {
    expect(isPlanFilterOn({}, { QASE_TESTOPS_PLAN_FILTER: 'true' })).toBe(true);
    expect(isPlanFilterOn(on, { QASE_TESTOPS_PLAN_FILTER: 'false' })).toBe(false);
    expect(isPlanFilterOn(on, { QASE_TESTOPS_PLAN_FILTER: '' })).toBe(true);
  });
});

afterEach(() => setPlanPluginState(undefined));
