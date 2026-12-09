/* eslint-disable */
import { describe, expect, it, beforeEach, afterAll, jest } from '@jest/globals';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { pathToFileURL } from 'url';
import { TestPlanFilter } from 'qase-javascript-commons';

const loadTestPlanFilter = jest.fn<(...args: any[]) => Promise<TestPlanFilter | undefined>>();

jest.mock('qase-javascript-commons', () => ({
  ...(jest.requireActual('qase-javascript-commons') as object),
  ConfigLoader: jest.fn().mockImplementation(() => ({ load: () => ({}) })),
  loadTestPlanFilter: (...args: any[]) => loadTestPlanFilter(...args),
}));

import { applyTestPlan, NO_PLANNED_SCENARIO_TAG, planTagExpression, planTitleGrep, PlanFrameworkConfig } from '../src/plan';
import { qaseIdsFromTag } from '../src/cucumber-tags';
import { QaseWdioService } from '../src/service';

const plan = (cases: number[], includeTestsWithoutId = false) => new TestPlanFilter(5, cases, includeTestsWithoutId);

const titles = [
  'Suite A in plan 1 (Qase ID: 1)',
  'Suite A out 2 (Qase ID: 2)',
  'Suite A eleven (Qase ID: 11)',
  'Suite A multi (Qase ID: 4,3)',
  'Suite B login (Qase ID: 3)',
  'Suite A no id',
];
const selected = (re: RegExp) => titles.filter((t) => re.test(t));

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qase-wdio-plan-'));
function feature(name: string, text: string): string {
  const file = path.join(dir, name);
  fs.writeFileSync(file, text);
  return file;
}
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('qaseIdsFromTag', () => {
  it.each([
    ['@QaseID=1', [1]],
    ['@qaseid=4,3', [4, 3]],
    ['@QaseId(2,5)', [2, 5]],
    ['@Q-7', [7]],
    ['@q8', [8]],
    ['@smoke', []],
    ['@qaseid.PROJ(9)', []],
    ['@QaseTitle=x', []],
  ])('%s', (tag, ids) => {
    expect(qaseIdsFromTag(tag)).toEqual(ids);
  });
});

describe('planTitleGrep', () => {
  it('is the plan pattern without a user grep', () => {
    expect(selected(planTitleGrep(plan([1, 3])))).toEqual([
      'Suite A in plan 1 (Qase ID: 1)',
      'Suite A multi (Qase ID: 4,3)',
      'Suite B login (Qase ID: 3)',
    ]);
  });

  it('keeps only the plan tests the user grep selects', () => {
    expect(selected(planTitleGrep(plan([1, 3]), /Suite A/))).toEqual([
      'Suite A in plan 1 (Qase ID: 1)',
      'Suite A multi (Qase ID: 4,3)',
    ]);
  });

  it('keeps only the plan tests an inverted user grep does not select', () => {
    expect(selected(planTitleGrep(plan([1, 3]), /Suite A/, true))).toEqual(['Suite B login (Qase ID: 3)']);
  });

  it('keeps the case sensitivity of the user grep and matches the marker in any case', () => {
    const re = planTitleGrep(plan([1]), /suite a/);
    expect(re.test('Suite A x (Qase ID: 1)')).toBe(false);
    expect(re.test('suite a x (qase id: 1)')).toBe(true);
  });

  it('adds tests without an ID when the plan includes them', () => {
    expect(selected(planTitleGrep(plan([1], true), /Suite A/))).toEqual([
      'Suite A in plan 1 (Qase ID: 1)',
      'Suite A no id',
    ]);
  });
});

describe('applyTestPlan', () => {
  it('sets mochaOpts.grep and keeps the other Mocha options', () => {
    const config: PlanFrameworkConfig = { framework: 'mocha', mochaOpts: { timeout: 5 } as any };
    expect(applyTestPlan(config, [], plan([1]))).toBe(true);
    expect((config.mochaOpts as any).timeout).toBe(5);
    expect(selected(config.mochaOpts!.grep as RegExp)).toEqual(['Suite A in plan 1 (Qase ID: 1)']);
  });

  it('combines a "/re/flags" Mocha grep with invert', () => {
    const config: PlanFrameworkConfig = { framework: 'mocha', mochaOpts: { grep: '/suite b/i', invert: true } };
    applyTestPlan(config, [], plan([1, 3]));
    expect(config.mochaOpts!.invert).toBe(false);
    expect(selected(config.mochaOpts!.grep as RegExp)).toEqual([
      'Suite A in plan 1 (Qase ID: 1)',
      'Suite A multi (Qase ID: 4,3)',
    ]);
  });

  it('turns a Mocha fgrep into part of the grep', () => {
    const config: PlanFrameworkConfig = { framework: 'mocha', mochaOpts: { fgrep: 'multi (' } };
    applyTestPlan(config, [], plan([1, 3]));
    expect(config.mochaOpts!.fgrep).toBeUndefined();
    expect(selected(config.mochaOpts!.grep as RegExp)).toEqual(['Suite A multi (Qase ID: 4,3)']);
  });

  it('drops a Mocha invert that has no user grep', () => {
    const config: PlanFrameworkConfig = { framework: 'mocha', mochaOpts: { invert: true } };
    applyTestPlan(config, [], plan([2]));
    expect(config.mochaOpts!.invert).toBe(false);
    expect(selected(config.mochaOpts!.grep as RegExp)).toEqual(['Suite A out 2 (Qase ID: 2)']);
  });

  it('sets jasmineOpts.grep, combined with the user grep', () => {
    const config: PlanFrameworkConfig = { framework: 'jasmine', jasmineOpts: { grep: 'Suite B', invertGrep: true } };
    applyTestPlan(config, [], plan([1, 3]));
    expect(config.jasmineOpts!.invertGrep).toBe(false);
    // The Jasmine adapter copies the pattern with new RegExp(grep).
    expect(selected(new RegExp(config.jasmineOpts!.grep!))).toEqual([
      'Suite A in plan 1 (Qase ID: 1)',
      'Suite A multi (Qase ID: 4,3)',
    ]);
  });

  it('sets cucumberOpts.tags from the ID tags of the worker feature files', () => {
    const a = feature('a.feature', [
      '@smoke',
      'Feature: A',
      '  @QaseID=1 @fast # comment @QaseID=2',
      '  Scenario: one',
      '  @QaseID=2',
      '  Scenario: two',
      '  @qaseid=4,3',
      '  Scenario: multi',
      '  @QaseId(3)',
      '  Scenario: parenthesised',
      '  Scenario: no id',
    ].join('\n'));
    const config: PlanFrameworkConfig = { framework: 'cucumber', cucumberOpts: { tags: '@smoke or @fast' } };

    applyTestPlan(config, [pathToFileURL(a).href], plan([1, 3]));

    expect(config.cucumberOpts!.tags).toBe('(@smoke or @fast) and (@QaseID=1 or @qaseid=4,3 or @QaseId\\(3\\))');
  });

  it('selects no scenario when the feature files hold no test of the plan', () => {
    const b = feature('b.feature', 'Feature: B\n  @QaseID=5\n  Scenario: five\n');
    expect(planTagExpression(plan([1]), [b])).toBe(NO_PLANNED_SCENARIO_TAG);
  });

  it('adds scenarios without an ID when the plan includes them', () => {
    const b = feature('c.feature', 'Feature: C\n  @QaseID=5\n  Scenario: five\n  @Q-1\n  Scenario: one\n');
    expect(planTagExpression(plan([1], true), [b])).toBe('@Q-1 or not (@QaseID=5 or @Q-1)');
    const none = feature('d.feature', 'Feature: D\n  Scenario: no id\n');
    expect(planTagExpression(plan([1], true), [none])).toBeUndefined();
  });

  it('leaves other frameworks alone', () => {
    const config: PlanFrameworkConfig = { framework: 'custom' };
    expect(applyTestPlan(config, [], plan([1]))).toBe(false);
    expect(config).toEqual({ framework: 'custom' });
  });
});

describe('QaseWdioService plan hooks', () => {
  beforeEach(() => loadTestPlanFilter.mockReset());

  it('stops the run when the plan cannot be loaded in the launcher', async () => {
    loadTestPlanFilter.mockRejectedValue(new Error('Cannot load Qase test plan 5 of project DEMO: 404'));
    const error = await new QaseWdioService().onPrepare().catch((e: Error) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe('SevereServiceError');
    expect((error as Error).message).toContain('Cannot load Qase test plan 5');
  });

  it('narrows the worker framework options in beforeSession', async () => {
    loadTestPlanFilter.mockResolvedValue(plan([3]));
    const config: PlanFrameworkConfig = { framework: 'mocha', mochaOpts: {} };
    await new QaseWdioService().beforeSession(config, {}, []);
    expect(selected(config.mochaOpts!.grep as RegExp)).toEqual([
      'Suite A multi (Qase ID: 4,3)',
      'Suite B login (Qase ID: 3)',
    ]);
  });

  it('changes nothing when the plan filter is off', async () => {
    loadTestPlanFilter.mockResolvedValue(undefined);
    const config: PlanFrameworkConfig = { framework: 'mocha', mochaOpts: { grep: 'x' } };
    await new QaseWdioService().beforeSession(config, {}, []);
    expect(config).toEqual({ framework: 'mocha', mochaOpts: { grep: 'x' } });
  });

  it('runs none of the worker tests when the worker cannot load the plan', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    loadTestPlanFilter.mockRejectedValue(new Error('boom'));
    const config: PlanFrameworkConfig = { framework: 'mocha' };
    await new QaseWdioService().beforeSession(config, {}, []);
    expect(selected(config.mochaOpts!.grep as RegExp)).toEqual([]);
    expect(spy).toHaveBeenCalledWith('qase: boom');
    spy.mockRestore();
  });

  it('warns about a framework it cannot narrow', async () => {
    const spy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    loadTestPlanFilter.mockResolvedValue(plan([1]));
    await new QaseWdioService().beforeSession({ framework: 'custom' }, {}, []);
    expect(spy).toHaveBeenCalledWith(expect.stringContaining('does not support the "custom" framework'));
    spy.mockRestore();
  });
});
