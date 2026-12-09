import type { Reporter, TestCase, Vitest } from 'vitest/node';
import type { TestAnnotation, UserConsoleLog } from 'vitest';
import {
  ConfigLoader,
  ConfigType,
  QaseReporter,
  ReporterInterface,
  TestResultType,
  TestStepType,
  composeOptions,
  loadTestPlanFilter,
} from 'qase-javascript-commons';
import { NetworkProfiler, NetworkProfilerOptions } from 'qase-javascript-commons/profilers';

import { MetadataAccumulator } from './modules/metadataAccumulator';
import { ProfilerTracker } from './modules/profilerTracker';
import { ResultBuilder } from './modules/resultBuilder';
import { ConsoleLogCollector } from './modules/consoleLogCollector';
import { PROFILER_OPTIONS_KEY, profilerOptionsFrom } from './modules/workerProfiler';
import { applyTestPlan } from './modules/testPlan';

export type VitestQaseOptionsType = ConfigType;

export class VitestQaseReporter implements Reporter {
  private reporter: ReporterInterface;
  private profilerTracker: ProfilerTracker;
  private metadataAccumulator: MetadataAccumulator;
  private workerProfilerOptions: NetworkProfilerOptions | null;
  private consoleLogs: ConsoleLogCollector | null;
  private heldResults: TestResultType[] = [];
  private commonOptions: ConfigType;

  constructor(
    options: VitestQaseOptionsType = {},
    configLoader = new ConfigLoader(),
  ) {
    const config = configLoader.load();
    const composedOptions = composeOptions(options, config);
    this.commonOptions = composedOptions;

    this.reporter = QaseReporter.getInstance({
      ...composedOptions,
      frameworkPackage: 'vitest',
      frameworkName: 'vitest',
      reporterName: 'vitest-qase-reporter',
    });

    this.workerProfilerOptions = profilerOptionsFrom(composedOptions);
    const profiler = this.workerProfilerOptions ? new NetworkProfiler(this.workerProfilerOptions) : null;
    this.profilerTracker = new ProfilerTracker(profiler);
    this.metadataAccumulator = new MetadataAccumulator();
    this.consoleLogs = this.reporter.isCaptureLogs() ? new ConsoleLogCollector() : null;
  }

  async onInit?(vitest: Vitest): Promise<void> {
    // The setup file runs in the workers and cannot see the inline reporter options otherwise.
    // Without `provide` (older Vitest) the setup file falls back to qase.config.json and env.
    (vitest as { provide?: (key: string, value: unknown) => void }).provide?.(
      PROFILER_OPTIONS_KEY,
      this.workerProfilerOptions,
    );

    // Vitest awaits onInit before it collects tests, so the plan narrows the test name pattern
    // in time. Tests outside it are reported as skipped and dropped by QaseReporter.
    const plan = await loadTestPlanFilter(this.commonOptions).catch((error: unknown) => {
      // Vitest prints every property of an error and of its cause; the cause of a failed plan
      // request is the HTTP error, whose request headers hold the API token.
      throw new Error(error instanceof Error ? error.message : String(error));
    });
    if (plan) applyTestPlan(vitest, plan);
  }

  onTestRunStart?(): void {
    this.reporter.startTestRun();
    this.profilerTracker.enable();
  }

  async onTestRunEnd?(): Promise<void> {
    this.profilerTracker.restore();
    for (const result of this.heldResults) {
      result.attachments.push(...(this.consoleLogs?.attachmentsFor(result.id) ?? []));
      await this.reporter.addTestResult(result);
    }
    this.heldResults = [];
    await this.reporter.publish();
  }

  async onTestCaseResult?(testCase: TestCase): Promise<void> {
    const testId = testCase.id;
    const metadata = this.metadataAccumulator.getMetadata(testId);
    const localProfilerSteps = this.profilerTracker.getNewSteps();
    const workerProfilerSteps = this.extractWorkerProfilerSteps(testCase);
    const profilerSteps = [...localProfilerSteps, ...workerProfilerSteps];

    if (metadata?.ignore) {
      this.metadataAccumulator.clearMetadata(testId);
      this.consoleLogs?.attachmentsFor(testId);
      return;
    }

    const result = ResultBuilder.build({ testCase, metadata, profilerSteps, markAsFlaky: this.reporter.isMarkAsFlaky() });
    this.metadataAccumulator.clearMetadata(testId);
    // Vitest may deliver a test's console output after its result, so with captureLogs
    // results are held until the run ends.
    if (this.consoleLogs) {
      this.heldResults.push(result);
      return;
    }
    await this.reporter.addTestResult(result);
  }

  onUserConsoleLog?(log: UserConsoleLog): void {
    this.consoleLogs?.add(log);
  }

  onTestCaseAnnotate?(testCase: TestCase, annotation: TestAnnotation): void {
    const testId = testCase.id;
    this.metadataAccumulator.parseAnnotation(testId, annotation);
  }

  private extractWorkerProfilerSteps(testCase: TestCase): TestStepType[] {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-member-access
      const metaSteps = (testCase.meta() as any)?._qaseProfilerSteps as string | undefined;
      if (metaSteps) {
        return JSON.parse(metaSteps) as TestStepType[];
      }
    } catch {
      // Silent failure — corrupted profiler data should not affect test results
    }
    return [];
  }
}

export default VitestQaseReporter;
