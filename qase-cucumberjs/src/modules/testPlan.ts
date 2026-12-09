import { PickleTag } from '@cucumber/messages';
import { loadTestPlanFilter, TestPlanFilter } from 'qase-javascript-commons';
import { TagParser } from './tagParser';

// The subset of Cucumber's plugin API (12.5+) the plan plugin uses. Typed here because the
// package builds against older Cucumber typings.
export interface FilterablePickle {
  pickle: { tags: readonly PickleTag[] };
}

type PicklesTransform = (pickles: readonly FilterablePickle[]) => readonly FilterablePickle[];

export interface PlanCoordinatorContext {
  operation: string;
  transform: (event: 'pickles:filter', transformer: PicklesTransform) => void;
  logger: { info: (message: string) => void };
}

export type PlanPluginState = 'applied' | 'off';

// Shared through globalThis: Cucumber imports the plugin as ESM, the formatter is required as
// CommonJS, and the two can be separate module instances.
const STATE = Symbol.for('qase.cucumberjs.testPlan');

type StateHolder = Record<typeof STATE, PlanPluginState | undefined>;

export function getPlanPluginState(): PlanPluginState | undefined {
  return (globalThis as unknown as StateHolder)[STATE];
}

export function setPlanPluginState(state: PlanPluginState | undefined): void {
  (globalThis as unknown as StateHolder)[STATE] = state;
}

export function filterPickles<T extends FilterablePickle>(plan: TestPlanFilter, pickles: readonly T[]): T[] {
  return pickles.filter(({ pickle }) => plan.includes(TagParser.parse(pickle.tags).ids));
}

export async function planCoordinator({ operation, transform, logger }: PlanCoordinatorContext): Promise<void> {
  if (operation !== 'runCucumber') return;
  setPlanPluginState('off');

  const plan = await loadTestPlanFilter(undefined, { log: (message) => logger.info(`qase: ${message}`) });
  if (!plan) return;

  setPlanPluginState('applied');
  transform('pickles:filter', (pickles) => filterPickles(plan, pickles));
}

export { isTestPlanFilterOn as isPlanFilterOn } from 'qase-javascript-commons';

export const PLAN_NOT_APPLIED_WARNING =
  'qase: testops.plan.filter is on, but the scenarios were not filtered by the test plan, so all of them run '
  + '(results of scenarios outside the plan are not sent). Add plugin: [\'cucumberjs-qase-reporter/plan\'] to the '
  + 'Cucumber config (requires @cucumber/cucumber 12.5+) and set the plan in qase.config.json or QASE_TESTOPS_PLAN_* '
  + 'variables. See docs/TEST_PLAN.md.';
