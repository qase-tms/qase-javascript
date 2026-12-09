import { isTestPlanFilterOn, loadTestPlanFilter } from 'qase-javascript-commons';
import type { TestPlanFilter } from 'qase-javascript-commons';
import { BrowserTestPlan, TEST_PLAN_CONFIG_KEY } from './plan-support';

interface PlanOptions {
  testops?: { plan?: { filter?: boolean } };
}

interface CypressConfig {
  expose?: Record<string, unknown>;
  env?: Record<string, unknown>;
}

export function isTestPlanRequested(options: unknown, env: NodeJS.ProcessEnv = process.env): boolean {
  return isTestPlanFilterOn(options as PlanOptions | null | undefined, env);
}

export function toBrowserTestPlan(filter: TestPlanFilter): BrowserTestPlan {
  const pattern = filter.titlePattern();
  return { planId: filter.planId, pattern: pattern.source, flags: pattern.flags };
}

/**
 * Loads the plan and puts it into the config the browser sees: `expose` on Cypress 16+,
 * where `env` is no longer meant for values the spec reads, and `env` before it.
 */
export async function applyTestPlan<T extends CypressConfig>(config: T, options: unknown): Promise<T> {
  const filter = await loadTestPlanFilter(options as Parameters<typeof loadTestPlanFilter>[0]);
  if (!filter) return config;

  const plan = toBrowserTestPlan(filter);
  if (config.expose !== undefined) {
    config.expose = { ...config.expose, [TEST_PLAN_CONFIG_KEY]: plan };
  } else {
    config.env = { ...(config.env ?? {}), [TEST_PLAN_CONFIG_KEY]: plan };
  }
  return config;
}
