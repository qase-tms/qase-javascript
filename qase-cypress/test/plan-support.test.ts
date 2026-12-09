import { describe, expect, it, jest } from '@jest/globals';
import Mocha from 'mocha';
import { isBrowserTestPlan, pruneAfterDeclaration, pruneSuite } from '../src/plan-support';

type Prunable = Parameters<typeof pruneSuite>[0];

const keep = (title: string) => title.includes('keep');

function buildTree() {
  const root = new Mocha.Suite('');
  root.addTest(new Mocha.Test('keep root'));
  root.addTest(new Mocha.Test('drop root'));
  const kept = Mocha.Suite.create(root, 'mixed');
  kept.addTest(new Mocha.Test('keep nested'));
  kept.addTest(new Mocha.Test('drop nested'));
  const empty = Mocha.Suite.create(root, 'all dropped');
  empty.addTest(new Mocha.Test('drop deep'));
  return root;
}

describe('pruneSuite', () => {
  it('removes the tests that do not match and the suites left empty', () => {
    const root = buildTree();
    pruneSuite(root as unknown as Prunable, keep);

    expect(root.tests.map((t) => t.title)).toEqual(['keep root']);
    expect(root.suites.map((s) => s.title)).toEqual(['mixed']);
    expect(root.suites[0]!.tests.map((t) => t.title)).toEqual(['keep nested']);
  });

  it('prunes .only tests and suites so they do not come back when the run starts', () => {
    const root = buildTree() as unknown as Prunable;
    const dropped = root.tests[1]!;
    const emptySuite = root.suites[1]!;
    root._onlyTests = [dropped];
    root._onlySuites = [emptySuite];

    pruneSuite(root, keep);

    expect(root._onlyTests).toEqual([]);
    expect(root._onlySuites).toEqual([]);
  });
});

describe('pruneAfterDeclaration', () => {
  it('prunes once, after the declarations of the spec, including titles set after it() returns', async () => {
    const declared: { title: string }[] = [];
    const it = Object.assign((title: string) => {
      const test = { title };
      declared.push(test);
      return test;
    }, { only: (title: string) => ({ title }), skip: () => undefined });
    const globals: Record<string, unknown> = { it, describe: (_: string, fn: () => void) => fn() };
    const seen: string[][] = [];
    const prune = jest.fn(() => { seen.push(declared.map((t) => t.title)); });

    pruneAfterDeclaration(globals, prune);
    const declare = globals['describe'] as (title: string, fn: () => void) => void;
    const wrappedIt = globals['it'] as (title: string) => { title: string };
    declare('suite', () => {
      wrappedIt('first');
      const test = wrappedIt('second');
      test.title = 'second (Qase ID: 1)';
    });
    expect(prune).not.toHaveBeenCalled();

    await Promise.resolve();
    expect(prune).toHaveBeenCalledTimes(1);
    expect(seen[0]).toEqual(['first', 'second (Qase ID: 1)']);
    expect(typeof (globals['it'] as { skip?: unknown }).skip).toBe('function');
  });

  it('schedules the pruning from it.only too', async () => {
    const it = Object.assign(() => undefined, { only: () => undefined });
    const globals: Record<string, unknown> = { it };
    const prune = jest.fn();
    pruneAfterDeclaration(globals, prune);

    (globals['it'] as { only: () => void }).only();
    await Promise.resolve();
    expect(prune).toHaveBeenCalledTimes(1);
  });
});

describe('isBrowserTestPlan', () => {
  it('accepts only the shape the plugin sends', () => {
    expect(isBrowserTestPlan({ planId: 1, pattern: 'x', flags: 'i' })).toBe(true);
    expect(isBrowserTestPlan(undefined)).toBe(false);
    expect(isBrowserTestPlan({ planId: '1', pattern: 'x', flags: 'i' })).toBe(false);
  });
});
