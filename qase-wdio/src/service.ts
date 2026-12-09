import { ConfigLoader, composeOptions, loadTestPlanFilter, TestPlanFilter } from 'qase-javascript-commons';
import { NetworkProfiler } from 'qase-javascript-commons/profilers';
import { events } from './events';
import { forwardCucumberAttachments } from './cucumber-attach';
import { applyTestPlan, PlanFrameworkConfig } from './plan';

// WebdriverIO stops the run only for a service error with this name; others are logged and
// the run continues, which would run every test instead of the plan's.
function severe(error: unknown): Error {
  const message = error instanceof Error ? error.message : String(error);
  const result = new Error(message);
  result.name = 'SevereServiceError';
  return result;
}

/**
 * QaseWdioService — WDIO service for network request profiling, Cucumber attachments and
 * running only the tests of a Qase test plan.
 *
 * The plan is loaded once in the launcher (`onPrepare`) and reaches the workers through the
 * environment; each worker narrows its framework options in `beforeSession`, because config
 * changes made in the launcher do not reach the workers.
 *
 * Runs in the SAME process as tests (worker). Uses before/after hooks for profiler
 * lifecycle and beforeTest/afterTest (beforeScenario/afterScenario in Cucumber) for
 * per-test step collection.
 * Steps are sent to the reporter via process.emit(events.addProfilerSteps, steps).
 *
 * Usage: add `services: [['qase-wdio-reporter', { /* options *\/ }], QaseWdioService]`
 * or `services: [[QaseWdioService]]` in your wdio.conf.js.
 *
 * IMPORTANT: The process.emit IPC only works in same-process WDIO configurations
 * (e.g., maxInstances: 1 with local runner). In multi-worker WDIO mode, process.emit
 * fires events in the current process only — they don't cross process boundaries.
 * v1.3: profiling works correctly ONLY in same-process WDIO configs.
 * Multi-worker WDIO profiling is out of scope for v1.3.
 */
export class QaseWdioService {
  private profiler: NetworkProfiler | null = null;
  private stepSnapshot = 0;

  constructor() {
    const configLoader = new ConfigLoader();
    const config = configLoader.load();
    const options = composeOptions({}, config);

    if (options.profilers?.includes('network')) {
      this.profiler = new NetworkProfiler({
        skipDomains: options.networkProfiler?.skip_domains,
        trackOnFail: options.networkProfiler?.track_on_fail,
      });
    }
  }

  async onPrepare(): Promise<void> {
    try {
      await loadTestPlanFilter();
    } catch (error) {
      throw severe(error);
    }
  }

  async beforeSession(config: PlanFrameworkConfig, _capabilities: unknown, specs: string[] = []): Promise<void> {
    let filter: TestPlanFilter | undefined;
    try {
      filter = await loadTestPlanFilter();
    } catch (error) {
      // A worker cannot stop the run; running none of its tests is the closest to failing it.
      console.error(`qase: ${error instanceof Error ? error.message : String(error)}`);
      filter = new TestPlanFilter(0, []);
    }
    if (!filter) return;
    if (!applyTestPlan(config, specs, filter)) {
      console.warn(
        `qase: the Qase test plan filter does not support the "${String(config.framework)}" framework `
        + 'and is not applied; results outside the plan are not sent.',
      );
    }
  }

  before(): void {
    if (this.profiler) {
      this.profiler.enable();
    }
  }

  beforeTest(): void {
    if (this.profiler) {
      this.stepSnapshot = this.profiler.getAllSteps().length;
    }
  }

  afterTest(): void {
    if (!this.profiler) return;
    const allSteps = this.profiler.getAllSteps();
    const newSteps = allSteps.slice(this.stepSnapshot);
    this.stepSnapshot = allSteps.length;
    if (newSteps.length > 0) {
      // Send steps to reporter via established IPC channel
      // NOTE: This only works in same-process WDIO configs (maxInstances: 1 with local runner)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
      (process as any).emit(events.addProfilerSteps, JSON.stringify(newSteps));
    }
  }

  // Cucumber runs no beforeTest/afterTest hooks; a scenario is the reported test.
  beforeScenario(_world: unknown, context?: unknown): void {
    forwardCucumberAttachments(context);
    this.beforeTest();
  }

  afterScenario(): void {
    this.afterTest();
  }

  after(): void {
    if (this.profiler) {
      this.profiler.restore();
    }
  }
}
