/* eslint-disable */
import { describe, expect, it, beforeEach, jest } from '@jest/globals';
import Mocha from 'mocha';
import { TestPlanFilter } from 'qase-javascript-commons';

const loadTestPlanFilter = jest.fn<(...args: any[]) => Promise<TestPlanFilter | undefined>>();

jest.mock('qase-javascript-commons', () => {
  const actual = jest.requireActual<typeof import('qase-javascript-commons')>('qase-javascript-commons');
  return { ...actual, loadTestPlanFilter: (...args: any[]) => loadTestPlanFilter(...args) };
});

import { mochaGlobalSetup, mochaHooks, pruneRootSuite } from '../src/plan';

const { Suite, Test, Runner } = Mocha;

function addTest(suite: Mocha.Suite, title: string, ran: string[], only = false): Mocha.Test {
  const test = new Test(title, () => { ran.push(title); });
  suite.addTest(test);
  if (only) suite.appendOnlyTest(test);
  return test;
}

function addSuite(parent: Mocha.Suite, title: string, only = false): Mocha.Suite {
  const suite = Suite.create(parent, title);
  if (only) parent.appendOnlySuite(suite);
  return suite;
}

function run(root: Mocha.Suite): Promise<void> {
  return new Promise((resolve) => new Runner(root, { delay: false } as any).run(() => resolve()));
}

function titles(suite: Mocha.Suite): string[] {
  return [...suite.tests.map((t) => t.title), ...suite.suites.flatMap(titles)];
}

const plan = (cases: number[], includeTestsWithoutId = false) =>
  new TestPlanFilter(5, cases, includeTestsWithoutId);

describe('pruneRootSuite', () => {
  it('keeps only the tests of the plan and drops empty suites', async () => {
    const ran: string[] = [];
    const root = new Suite('', new Mocha.Context(), true);
    const a = addSuite(root, 'A');
    addTest(a, 'one (Qase ID: 1)', ran);
    addTest(a, 'two (Qase ID: 2)', ran);
    addTest(a, 'eleven (Qase ID: 11)', ran);
    addTest(a, 'multi (Qase ID: 4,3)', ran);
    addTest(a, 'no id', ran);
    const b = addSuite(root, 'B');
    addTest(b, 'five (Qase ID: 5)', ran);

    const removed = pruneRootSuite(root, plan([1, 3]));

    expect(removed).toBe(4);
    expect(root.suites.map((s) => s.title)).toEqual(['A']);
    await run(root);
    expect(ran).toEqual(['one (Qase ID: 1)', 'multi (Qase ID: 4,3)']);
  });

  it('keeps tests without an ID when the plan includes them', () => {
    const root = new Suite('', new Mocha.Context(), true);
    addTest(root, 'one (Qase ID: 1)', []);
    addTest(root, 'two (Qase ID: 2)', []);
    addTest(root, 'no id', []);

    pruneRootSuite(root, plan([1], true));

    expect(titles(root)).toEqual(['one (Qase ID: 1)', 'no id']);
  });

  it('prunes a root suite only once', () => {
    const root = new Suite('', new Mocha.Context(), true);
    addTest(root, 'two (Qase ID: 2)', []);
    expect(pruneRootSuite(root, plan([1]))).toBe(1);
    addTest(root, 'late (Qase ID: 2)', []);
    expect(pruneRootSuite(root, plan([1]))).toBe(0);
  });

  it('does not bring back .only tests outside the plan', async () => {
    const ran: string[] = [];
    const root = new Suite('', new Mocha.Context(), true);
    const a = addSuite(root, 'A');
    addTest(a, 'one (Qase ID: 1)', ran, true);
    addTest(a, 'two (Qase ID: 2)', ran, true);
    addTest(a, 'three (Qase ID: 3)', ran);

    pruneRootSuite(root, plan([1, 3]));
    await run(root);

    expect(ran).toEqual(['one (Qase ID: 1)']);
  });

  it('drops describe.only suites left without tests', async () => {
    const ran: string[] = [];
    const root = new Suite('', new Mocha.Context(), true);
    const only = addSuite(root, 'only', true);
    addTest(only, 'two (Qase ID: 2)', ran);
    const other = addSuite(root, 'other', true);
    addTest(other, 'one (Qase ID: 1)', ran);

    pruneRootSuite(root, plan([1]));
    await run(root);

    expect(ran).toEqual(['one (Qase ID: 1)']);
  });

  it('runs nothing when no .only test is in the plan', async () => {
    const ran: string[] = [];
    const root = new Suite('', new Mocha.Context(), true);
    addTest(root, 'two (Qase ID: 2)', ran, true);
    addTest(root, 'one (Qase ID: 1)', ran);

    pruneRootSuite(root, plan([1]));
    await run(root);

    expect(ran).toEqual([]);
  });
});

describe('mochaGlobalSetup', () => {
  beforeEach(() => loadTestPlanFilter.mockReset());

  it('prunes the root suite of the runner and updates its total', async () => {
    const root = new Suite('', new Mocha.Context(), true);
    addTest(root, 'one (Qase ID: 1)', []);
    addTest(root, 'two (Qase ID: 2)', []);
    const runner = new Runner(root, { delay: false } as any);
    loadTestPlanFilter.mockResolvedValue(plan([1]));

    await mochaGlobalSetup.call(runner);

    expect(titles(root)).toEqual(['one (Qase ID: 1)']);
    expect(runner.total).toBe(1);
  });

  it('changes nothing when the plan filter is off', async () => {
    const root = new Suite('', new Mocha.Context(), true);
    addTest(root, 'two (Qase ID: 2)', []);
    const runner = new Runner(root, { delay: false } as any);
    loadTestPlanFilter.mockResolvedValue(undefined);

    await mochaGlobalSetup.call(runner);

    expect(titles(root)).toEqual(['two (Qase ID: 2)']);
    expect(runner.total).toBe(1);
  });

  it('fails when the plan cannot be loaded', async () => {
    const runner = new Runner(new Suite('', new Mocha.Context(), true), { delay: false } as any);
    loadTestPlanFilter.mockRejectedValue(new Error('Cannot load Qase test plan 5'));

    await expect(mochaGlobalSetup.call(runner)).rejects.toThrow('Cannot load Qase test plan 5');
  });
});

describe('mochaHooks.beforeAll', () => {
  beforeEach(() => loadTestPlanFilter.mockReset());

  it('prunes the root suite of a worker before its tests run', async () => {
    const ran: string[] = [];
    const root = new Suite('', new Mocha.Context(), true);
    root.beforeAll(mochaHooks.beforeAll);
    const a = addSuite(root, 'A');
    addTest(a, 'one (Qase ID: 1)', ran);
    addTest(a, 'two (Qase ID: 2)', ran);
    addTest(root, 'three (Qase ID: 3)', ran);
    loadTestPlanFilter.mockResolvedValue(plan([1]));

    await run(root);

    expect(ran).toEqual(['one (Qase ID: 1)']);
  });

  it('runs every test when the plan filter is off', async () => {
    const ran: string[] = [];
    const root = new Suite('', new Mocha.Context(), true);
    root.beforeAll(mochaHooks.beforeAll);
    addTest(root, 'one (Qase ID: 1)', ran);
    addTest(root, 'no id', ran);
    loadTestPlanFilter.mockResolvedValue(undefined);

    await run(root);

    expect(ran).toEqual(['one (Qase ID: 1)', 'no id']);
  });
});
