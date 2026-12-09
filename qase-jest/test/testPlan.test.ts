/* eslint-disable */
import { describe, expect, it, jest } from '@jest/globals';
import {
  applyTestPlan,
  CircusDescribeBlock,
  CircusTest,
  findCircusState,
  PLAN_GLOBAL,
} from '../src/modules/testPlan';

const t = (name: string, mode?: string): CircusTest => ({ type: 'test', name, mode });
const d = (children: (CircusDescribeBlock | CircusTest)[], hooks: CircusDescribeBlock['hooks'] = []): CircusDescribeBlock =>
  ({ type: 'describeBlock', children, hooks });

const names = (block: CircusDescribeBlock): string[] =>
  block.children.flatMap((c) => (c.type === 'test' ? [`${c.name}${c.mode ? `:${c.mode}` : ''}`] : names(c).map((n) => `> ${n}`)));

const inPlan = (name: string) => /\(Qase ID: (1|3)\)/.test(name);

describe('applyTestPlan', () => {
  it('removes the tests outside the plan and the describe blocks left empty', () => {
    const root = d([
      t('a (Qase ID: 1)'),
      t('b (Qase ID: 2)'),
      d([t('c (Qase ID: 4)')]),
      d([t('d (Qase ID: 3)', 'skip'), d([t('e')])]),
    ]);
    expect(applyTestPlan(root, inPlan)).toBe('pruned');
    expect(names(root)).toEqual(['a (Qase ID: 1)', '> d (Qase ID: 3):skip']);
    expect(root.children).toHaveLength(2);
  });

  it('skips every test of a file without planned tests and disables its top-level hooks', () => {
    const self = jest.fn();
    const userBeforeAll = jest.fn();
    const userAfterAll = jest.fn();
    const beforeEach = jest.fn();
    const root = d(
      [t('a (Qase ID: 2)'), d([t('b')])],
      [
        { type: 'beforeAll', fn: self },
        { type: 'beforeAll', fn: userBeforeAll },
        { type: 'afterAll', fn: userAfterAll },
        { type: 'beforeEach', fn: beforeEach },
      ],
    );
    expect(applyTestPlan(root, inPlan, self)).toBe('skipped');
    expect(names(root)).toEqual(['a (Qase ID: 2):skip', '> b:skip']);
    for (const hook of root.hooks) hook.fn();
    expect(self).toHaveBeenCalled();
    expect(userBeforeAll).not.toHaveBeenCalled();
    expect(userAfterAll).not.toHaveBeenCalled();
    expect(root.hooks[3]!.fn).toBe(beforeEach);
  });
});

describe('findCircusState', () => {
  it('finds the state jest-circus keeps on the global', () => {
    const rootDescribeBlock = d([]);
    const global = { [Symbol('JEST_STATE_SYMBOL')]: { rootDescribeBlock } };
    expect(findCircusState(global)?.rootDescribeBlock).toBe(rootDescribeBlock);
  });

  it('finds it in this test file', () => {
    expect(findCircusState()?.rootDescribeBlock.type).toBe('describeBlock');
  });

  it('returns undefined without jest-circus', () => {
    expect(findCircusState({})).toBeUndefined();
  });
});

describe('plan setup file', () => {
  const load = (globals: Record<string, unknown>) => {
    const saved = Object.fromEntries(Object.keys(globals).map((k) => [k, (globalThis as any)[k]]));
    Object.assign(globalThis, globals);
    try {
      jest.isolateModules(() => require('../src/planSetup'));
    } finally {
      Object.assign(globalThis, saved);
    }
  };

  it('registers a beforeAll that applies the plan pattern', () => {
    const beforeAll = jest.fn<(fn: () => void) => void>();
    load({ beforeAll, [PLAN_GLOBAL]: { pattern: 'never-matches-anything', flags: 'i' } });
    expect(beforeAll).toHaveBeenCalledTimes(1);
  });

  it('does nothing without a plan', () => {
    const beforeAll = jest.fn();
    load({ beforeAll, [PLAN_GLOBAL]: undefined });
    expect(beforeAll).not.toHaveBeenCalled();
  });
});
