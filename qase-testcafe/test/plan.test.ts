/* eslint-disable */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const loadTestPlanFilter = jest.fn<(...args: unknown[]) => Promise<unknown>>();

jest.mock('qase-javascript-commons', () => ({
  ...jest.requireActual<object>('qase-javascript-commons'),
  loadTestPlanFilter: (...args: unknown[]) => loadTestPlanFilter(...args),
}));

import { TestPlanFilter } from 'qase-javascript-commons';
import { createFilter } from '../src/plan';

const run = (filter: ReturnType<typeof createFilter>, testMeta?: Record<string, string>, fixtureMeta?: Record<string, string>) =>
  filter('test', 'fixture', '/tests/a.test.js', testMeta, fixtureMeta);

describe('plan filter', () => {
  beforeEach(() => {
    loadTestPlanFilter.mockReset();
  });

  it('runs every test when the plan filter is off', async () => {
    loadTestPlanFilter.mockResolvedValue(undefined);
    const filter = createFilter();
    expect(await run(filter, { QaseID: '2' })).toBe(true);
    expect(await run(filter)).toBe(true);
  });

  it('runs the tests whose QaseID meta is in the plan', async () => {
    loadTestPlanFilter.mockResolvedValue(new TestPlanFilter(5, [1, 3]));
    const filter = createFilter();
    expect(await run(filter, { QaseID: '1' })).toBe(true);
    expect(await run(filter, { QaseID: '4,3' })).toBe(true);
    expect(await run(filter, { QaseID: '2' })).toBe(false);
    expect(await run(filter, { CID: '3' })).toBe(true);
    expect(await run(filter, {})).toBe(false);
  });

  it('accepts a numeric QaseID set without the qase builder', async () => {
    loadTestPlanFilter.mockResolvedValue(new TestPlanFilter(5, [1]));
    expect(await run(createFilter(), { QaseID: 1 as unknown as string })).toBe(true);
  });

  it('ignores the fixture meta, as the reporter does', async () => {
    loadTestPlanFilter.mockResolvedValue(new TestPlanFilter(5, [1]));
    expect(await run(createFilter(), {}, { QaseID: '1' })).toBe(false);
  });

  it('runs tests without an ID when the plan includes them', async () => {
    loadTestPlanFilter.mockResolvedValue(new TestPlanFilter(5, [1], true));
    const filter = createFilter();
    expect(await run(filter, undefined)).toBe(true);
    expect(await run(filter, { QaseID: '2' })).toBe(false);
  });

  it('loads the plan once for all tests, with the given options', async () => {
    loadTestPlanFilter.mockResolvedValue(new TestPlanFilter(5, [1]));
    const options = { testops: { project: 'P', plan: { id: 5, filter: true } } };
    const filter = createFilter(options);
    await Promise.all([run(filter, { QaseID: '1' }), run(filter, { QaseID: '2' }), run(filter)]);
    expect(loadTestPlanFilter).toHaveBeenCalledTimes(1);
    expect(loadTestPlanFilter).toHaveBeenCalledWith(options);
  });

  it('fails every test selection when the plan cannot be loaded', async () => {
    loadTestPlanFilter.mockRejectedValue(new Error('Cannot load Qase test plan 5'));
    const filter = createFilter();
    await expect(run(filter, { QaseID: '1' })).rejects.toThrow('Cannot load Qase test plan 5');
    await expect(run(filter, { QaseID: '2' })).rejects.toThrow('Cannot load Qase test plan 5');
    expect(loadTestPlanFilter).toHaveBeenCalledTimes(1);
  });

  it('exports a ready filter for .testcaferc.js', () => {
    const plan = require('../src/plan');
    expect(typeof plan.filter).toBe('function');
  });
});
