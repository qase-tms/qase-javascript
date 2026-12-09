import { planCoordinator } from './modules/testPlan';

/**
 * Cucumber plugin that runs only the scenarios of the Qase test plan set in
 * `testops.plan` when `testops.plan.filter` is on:
 * `plugin: ['cucumberjs-qase-reporter/plan']` in the Cucumber config (Cucumber 12.5+).
 */
const qaseTestPlanPlugin = {
  type: 'plugin' as const,
  coordinator: planCoordinator,
};

export = qaseTestPlanPlugin;
