import {
  Reporter,
  TestCase,
  TestResult,
  TestStatus,
  TestStep,
} from '@playwright/test/reporter';

import {
  composeOptions,
  ConfigLoader,
  ConfigType,
  isTestPlanFilterOn,
  loadTestPlanFilter,
  QaseReporter,
  ReporterInterface,
  TestStatusEnum,
} from 'qase-javascript-commons';
import { ReporterOptionsType } from './options';
import { StepIndex } from './step-index';
import { AnnotationExtractor } from './annotation-extractor';
import { StepConverter } from './step-converter';
import { MetadataExtractor } from './metadata-extractor';
import { ResultBuilder } from './result-builder';
import { readErrorContext } from './error-context';
import { configSchema } from './configSchema';
import { excludeTestsOutsidePlan, PlanPreprocessParams } from './test-plan';

export type PlaywrightQaseOptionsType = Omit<ConfigType, 'reporterOptions'> & {
  framework?: ReporterOptionsType;
};

/**
 * @class PlaywrightQaseReporter
 * @implements Reporter
 */
export class PlaywrightQaseReporter implements Reporter {
  /**
   * @type {Record<TestStatus, TestStatusEnum>}
   */
  static statusMap: Record<TestStatus, TestStatusEnum> = {
    passed: TestStatusEnum.passed,
    failed: TestStatusEnum.failed,
    skipped: TestStatusEnum.skipped,
    timedOut: TestStatusEnum.failed,
    interrupted: TestStatusEnum.failed,
  };

  /**
   * @type {Map<string, number[]>}
   * @private
   */
  private static qaseIds: Map<string, number[]> = new Map<string, number[]>();

  private stepIndex: StepIndex = new StepIndex();

  private annotationExtractor: AnnotationExtractor = new AnnotationExtractor();

  private stepConverter: StepConverter = new StepConverter(this.stepIndex);

  private metadataExtractor: MetadataExtractor = new MetadataExtractor(
    this.stepIndex,
  );

  private resultBuilder: ResultBuilder = new ResultBuilder(this.stepConverter);

  /**
   * @type {ReporterInterface}
   * @private
   */
  private reporter: ReporterInterface;

  private options: ReporterOptionsType;

  /**
   * Mirrors `testops.uploadAttachments`. The error context carries page snapshots and source
   * frames, so users who opted out of attachment upload must not receive it as a text field
   * either.
   */
  private uploadAttachments = true;

  private commonOptions: ConfigType;

  private preprocessed = false;

  /**
   * @param {PlaywrightQaseOptionsType} options
   * @param {ConfigLoaderInterface} configLoader
   */
  public constructor(
    options: PlaywrightQaseOptionsType,
    configLoader = new ConfigLoader(configSchema),
  ) {
    const config = configLoader.load();
    const composedOptions = composeOptions(options, config);
    // QaseReporter gets the common options only; the playwright framework block is read below.
    delete composedOptions.framework;

    // Inline options are flat (`framework.browser`), the config file nests them under
    // `framework.playwright`; inline wins to keep the pre-file-support precedence.
    this.options = composeOptions(
      config?.framework?.playwright,
      options.framework,
    );
    this.uploadAttachments = composedOptions.testops?.uploadAttachments ?? true;
    this.commonOptions = composedOptions;

    this.reporter = QaseReporter.getInstance({
      ...composedOptions,
      frameworkPackage: '@playwright/test',
      frameworkName: 'playwright',
      reporterName: 'playwright-qase-reporter',
    });
    // The common `markAsFlaky` option (QASE_MARK_AS_FLAKY) also turns on the Playwright one.
    if (this.reporter.isMarkAsFlaky()) {
      this.options = { ...this.options, markAsFlaky: true };
    }
  }

  /**
   * @param {TestCase} test
   * @param _result
   * @param step
   */
  onStepBegin(test: TestCase, _result: TestResult, step: TestStep): void {
    if (step.category !== 'test.step') {
      return;
    }
    if (this.stepIndex.hasStepCached(step)) {
      return;
    }
    this.stepIndex.cacheStep(step, test);
  }

  /**
   * Leaves out the tests that are not in the Qase test plan when `testops.plan.filter` is on.
   * Playwright calls it before onBegin since 1.62; on older versions it is never called.
   */
  public async preprocess(params: PlanPreprocessParams): Promise<void> {
    this.preprocessed = true;
    const plan = await loadTestPlanFilter(this.commonOptions);
    if (!plan) return;
    const excluded = excludeTestsOutsidePlan(plan, params);
    console.log(`qase: ${excluded} test(s) are not in test plan ${plan.planId} and will not run`);
  }

  public onBegin(): void {
    if (!this.preprocessed && isTestPlanFilterOn(this.commonOptions)) {
      console.warn(
        'qase: testops.plan.filter is on, but Playwright did not call Reporter.preprocess() '
        + '(it needs Playwright 1.62 or newer): the test plan is not applied and every test runs.',
      );
    }
    this.reporter.startTestRun();
  }

  /**
   * @param {TestCase} test
   * @param {TestResult} result
   */
  public async onTestEnd(test: TestCase, result: TestResult) {
    const metadata = this.metadataExtractor.transform(result.attachments);
    const annotations = {
      ids: this.annotationExtractor.extractQaseIds(test.annotations),
      projectMapping: this.annotationExtractor.extractProjectMapping(
        test.annotations,
      ),
      suites: this.annotationExtractor.extractSuite(test.annotations),
    };

    // Read here, at the async boundary, so the metadata extractor and result builder stay pure.
    // Skipped entirely when attachment upload is off — same content, same opt-out.
    const errorContext = this.uploadAttachments
      ? await readErrorContext(result.attachments)
      : null;

    const testResult = this.resultBuilder.build({
      test,
      result,
      metadata,
      annotations,
      errorContext,
      options: this.options,
      isCaptureLogs: this.reporter.isCaptureLogs(),
      qaseIdsRegistry: PlaywrightQaseReporter.qaseIds,
    });

    if (testResult) {
      await this.reporter.addTestResult(testResult);
    }
  }

  /**
   * @returns {Promise<void>}
   */
  public async onEnd(): Promise<void> {
    await this.reporter.publish();
  }

  // add this method for supporting old version of qase
  public static addIds(ids: number[], title: string): void {
    this.qaseIds.set(title, ids);
  }

  /**
   * @param {TestStep[]} steps
   * @returns {boolean}
   */
  checkChildrenSteps(steps: TestStep[]): boolean {
    return this.stepConverter.hasOnlyLeafCategories(steps);
  }
}
