// Loaded in every test file by the plan setup file, so it must not import qase-javascript-commons.

/** The global (from the project's `globals`) that carries the plan's title pattern to the worker. */
export const PLAN_GLOBAL = '__qaseTestPlan';

export interface PlanGlobal {
  pattern: string;
  flags: string;
}

// The parts of jest-circus state the setup file changes.
interface CircusHook {
  type: string;
  fn: (...args: unknown[]) => unknown;
}

export interface CircusTest {
  type: 'test';
  name: string;
  mode?: string | undefined;
}

export interface CircusDescribeBlock {
  type: 'describeBlock';
  children: (CircusDescribeBlock | CircusTest)[];
  hooks: CircusHook[];
}

const countPlanned = (block: CircusDescribeBlock, inPlan: (name: string) => boolean): number =>
  block.children.reduce(
    (n, child) => n + (child.type === 'describeBlock' ? countPlanned(child, inPlan) : Number(inPlan(child.name))),
    0,
  );

const skipAll = (block: CircusDescribeBlock): void => {
  for (const child of block.children) {
    if (child.type === 'describeBlock') skipAll(child);
    else child.mode = 'skip';
  }
};

const prune = (block: CircusDescribeBlock, inPlan: (name: string) => boolean): void => {
  block.children = block.children.filter((child) => {
    if (child.type === 'test') return inPlan(child.name);
    prune(child, inPlan);
    return child.children.length > 0;
  });
};

/**
 * Leaves only the tests of the plan in a test file's tree. A file without planned tests keeps
 * them all as skipped, because Jest fails a file that has no tests at all. Its top-level
 * beforeAll/afterAll hooks, which were collected before this runs, are disabled as Jest does
 * for a file whose tests are all skipped; `self` is the hook doing the pruning.
 */
export function applyTestPlan(
  root: CircusDescribeBlock,
  inPlan: (name: string) => boolean,
  self?: unknown,
): 'pruned' | 'skipped' {
  if (countPlanned(root, inPlan) > 0) {
    prune(root, inPlan);
    return 'pruned';
  }
  skipAll(root);
  for (const hook of root.hooks) {
    if (hook.fn !== self && (hook.type === 'beforeAll' || hook.type === 'afterAll')) {
      hook.fn = () => undefined;
    }
  }
  return 'skipped';
}

/** Finds the jest-circus state of the running test file. */
export function findCircusState(global: object = globalThis): { rootDescribeBlock: CircusDescribeBlock } | undefined {
  const symbol = Object.getOwnPropertySymbols(global).find((s) => s.description === 'JEST_STATE_SYMBOL');
  if (!symbol) return undefined;
  const state = (global as Record<symbol, { rootDescribeBlock?: CircusDescribeBlock } | undefined>)[symbol];
  return state?.rootDescribeBlock ? { rootDescribeBlock: state.rootDescribeBlock } : undefined;
}
