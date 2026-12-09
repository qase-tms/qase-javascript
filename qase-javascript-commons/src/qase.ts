import chalk from 'chalk';

import { InternalReporterInterface } from './reporters';
import { ModeEnum, OptionsType } from './options';
import { TestStatusEnum, TestResultType, Attachment } from './models';
import { ConfigType } from './config';

import { DisabledException } from './utils/disabled-exception';
import { Logger, LoggerInterface } from './utils/logger';
import { getHostInfo } from './utils/hostData';
import { sanitizeOptionsForLog } from './utils/token-masker';
import { StateManager, StateModel } from './state/state';
import { RunFailures } from './state/run-failures';

import { OptionsResolver, ResolvedOptions } from './qase/options-resolver';
import { ReporterFactory } from './qase/reporter-factory';
import { StatusProcessor } from './qase/status-processor';
import { FallbackCoordinator } from './reporters/shared/fallback-coordinator';
import { loadTestPlanFilter, TestPlanFilter } from './plan/test-plan-filter';

const CAPTURE_LOGS_WARNED_ENV = 'QASE_CAPTURE_LOGS_WARNED';

/**
 * @type {Record<TestStatusEnum, (test: TestResultType) => string>}
 */
const resultLogMap: Record<TestStatusEnum, (test: TestResultType) => string> = {
  [TestStatusEnum.failed]: (test) => chalk`{red Test ${test.title} ${test.execution.status}}`,
  [TestStatusEnum.passed]: (test) => chalk`{green Test ${test.title} ${test.execution.status}}`,
  [TestStatusEnum.skipped]: (test) => chalk`{blueBright Test ${test.title} ${test.execution.status}}`,
  [TestStatusEnum.blocked]: (test) => chalk`{blueBright Test ${test.title} ${test.execution.status}}`,
  [TestStatusEnum.disabled]: (test) => chalk`{grey Test ${test.title} ${test.execution.status}}`,
  [TestStatusEnum.invalid]: (test) => chalk`{yellowBright Test ${test.title} ${test.execution.status}}`,
};

export interface ReporterInterface {
  addTestResult(result: TestResultType): Promise<void>;

  publish(): Promise<void>;

  startTestRun(): void;

  startTestRunAsync(): Promise<void>;

  isCaptureLogs(): boolean;

  /** Whether a test that passes after a failed attempt is marked flaky in Qase. */
  isMarkAsFlaky(): boolean;

  getResults(): TestResultType[];

  sendResults(): Promise<void>;

  complete(): Promise<void>;

  uploadAttachment(attachment: Attachment): Promise<string>;
}

/**
 * @class QaseReporter
 *
 * Thin orchestrator: delegates to OptionsResolver, ReporterFactory,
 * StatusProcessor, and FallbackCoordinator. Public API is preserved.
 */
export class QaseReporter implements ReporterInterface {
  private static instance: QaseReporter | null;

  private readonly logger: LoggerInterface;
  private readonly options: ConfigType & OptionsType;
  private readonly withState: boolean;
  private readonly captureLogs: boolean | undefined;
  private readonly markAsFlaky: boolean | undefined;
  private readonly statusProcessor: StatusProcessor;
  private readonly fallback: FallbackCoordinator;

  private startTestRunOperation?: Promise<void> | undefined;
  private testPlan: Promise<TestPlanFilter | undefined> | undefined;

  /**
   * @param {OptionsType} options
   */
  private constructor(options: OptionsType) {
    const resolved = new OptionsResolver().resolve(options);
    this.options = resolved.composed;
    this.withState = resolved.withState;
    this.captureLogs = resolved.composed.captureLogs;
    this.markAsFlaky = resolved.composed.markAsFlaky;

    this.logger = this.buildLogger(resolved);
    this.logger.logDebug(
      `Config: ${JSON.stringify(sanitizeOptionsForLog(resolved.composed))}`,
    );

    this.warnAboutCapturedLogs(resolved);

    const hostData = getHostInfo(options.frameworkPackage, options.reporterName);
    this.logger.logDebug(`Host data: ${JSON.stringify(hostData)}`);

    const factory = new ReporterFactory(this.logger, hostData);
    const { upstream, fallback, disabled, useFallbackFromStart } =
      this.buildReporters(factory, resolved);

    this.statusProcessor = new StatusProcessor(
      this.logger,
      resolved.composed.statusMapping,
      resolved.composed.testops?.statusFilter as string[] | undefined,
    );

    this.fallback = new FallbackCoordinator(this.logger, upstream, fallback, {
      onUpstreamFailure: () => RunFailures.record(),
      onFallbackActivated: () => {
        if (this.withState) {
          StateManager.setMode(resolved.composed.fallback as ModeEnum);
        }
      },
      onDisabled: () => {
        if (this.withState) {
          StateManager.setMode(ModeEnum.off);
        }
      },
    });

    if (disabled) {
      this.fallback.setDisabled(true);
    }
    if (useFallbackFromStart) {
      this.fallback.setUseFallback(true);
    }

    this.persistInitialState(resolved, disabled, useFallbackFromStart);
  }

  // Once per run: worker processes inherit the flag, so Jest, WebdriverIO and Cypress do not
  // print it again for every process.
  private warnAboutCapturedLogs(resolved: ResolvedOptions): void {
    const mode = resolved.composed.mode as ModeEnum | undefined;
    if (!this.captureLogs || (mode !== ModeEnum.testops && mode !== ModeEnum.testops_multi)) return;
    if (process.env[CAPTURE_LOGS_WARNED_ENV]) return;
    process.env[CAPTURE_LOGS_WARNED_ENV] = '1';
    this.logger.log(chalk`{yellow captureLogs is on: console output of tests is uploaded to Qase as attachments. It is not masked, so anything the tests print, including secrets such as tokens or passwords, ends up in Qase.}`);
  }

  private buildLogger(resolved: ResolvedOptions): LoggerInterface {
    const opts: {
      debug?: boolean | undefined;
      consoleLogging?: boolean | undefined;
      fileLogging?: boolean | undefined;
    } = { debug: resolved.composed.debug };

    if (resolved.composed.logging?.console !== undefined) {
      opts.consoleLogging = resolved.composed.logging.console;
    }
    if (resolved.composed.logging?.file !== undefined) {
      opts.fileLogging = resolved.composed.logging.file;
    }
    return new Logger(opts);
  }

  private buildReporters(
    factory: ReporterFactory,
    resolved: ResolvedOptions,
  ): {
    upstream: InternalReporterInterface | undefined;
    fallback: InternalReporterInterface | undefined;
    disabled: boolean;
    useFallbackFromStart: boolean;
  } {
    let upstream: InternalReporterInterface | undefined;
    let fallbackReporter: InternalReporterInterface | undefined;
    let disabled = false;
    let upstreamFailed = false;

    try {
      upstream = factory.create(
        resolved.effectiveMode,
        resolved.composed,
        this.withState,
      );
    } catch (error) {
      if (error instanceof DisabledException) {
        disabled = true;
      } else {
        this.logger.logError('Unable to create upstream reporter:', error);
        if (resolved.composed.fallback === undefined) {
          disabled = true;
          return { upstream, fallback: fallbackReporter, disabled, useFallbackFromStart: false };
        }
        upstreamFailed = true;
      }
    }

    try {
      fallbackReporter = factory.create(
        resolved.effectiveFallback,
        resolved.composed,
        this.withState,
      );
    } catch (error) {
      if (error instanceof DisabledException) {
        if (upstreamFailed) disabled = true;
      } else {
        this.logger.logError('Unable to create fallback reporter:', error);
        if (upstreamFailed && upstream === undefined) disabled = true;
      }
    }

    const useFallbackFromStart = upstreamFailed && fallbackReporter !== undefined;

    return { upstream, fallback: fallbackReporter, disabled, useFallbackFromStart };
  }

  private persistInitialState(
    resolved: ResolvedOptions,
    disabled: boolean,
    useFallbackFromStart: boolean,
  ): void {
    if (!this.withState) return;
    if (StateManager.isStateExists()) return;

    const state: StateModel = {
      RunId: undefined,
      Mode: useFallbackFromStart
        ? (resolved.composed.fallback as ModeEnum)
        : (resolved.composed.mode as ModeEnum),
      IsModeChanged: undefined,
    };

    if (disabled) {
      state.Mode = ModeEnum.off;
    }

    StateManager.setState(state);
  }

  public static getInstance(options: OptionsType): QaseReporter {
    if (!QaseReporter.instance) {
      QaseReporter.instance = new QaseReporter(options);
    }
    return QaseReporter.instance;
  }

  public getStatusMapping(): Record<string, string> | undefined {
    return this.options.statusMapping;
  }

  public async uploadAttachment(attachment: Attachment): Promise<string> {
    const result = await this.fallback.run(
      (r) => r.uploadAttachment(attachment),
      'upload attachment',
    );
    return result ?? '';
  }

  public getResults(): TestResultType[] {
    if (this.fallback.isDisabled()) return [];
    const active = this.fallback.isUsingFallback()
      ? this.fallback.getFallback()
      : this.fallback.getUpstream();
    return active?.getTestResults() ?? [];
  }

  public setTestResults(results: TestResultType[]): void {
    if (this.fallback.isDisabled()) return;
    const active = this.fallback.isUsingFallback()
      ? this.fallback.getFallback()
      : this.fallback.getUpstream();
    active?.setTestResults(results);
  }

  public async addTestResult(result: TestResultType): Promise<void> {
    if (this.fallback.isDisabled()) return;

    const processed = await this.applyTestPlan(this.statusProcessor.process(result));
    if (!processed) return;

    await this.startTestRunOperation;
    this.logger.log(resultLogMap[processed.execution.status](processed));
    await this.fallback.run(
      (r) => r.addTestResult(processed),
      'add the result',
    );
  }

  // Frameworks that can only skip a test, not leave it out, still report the tests outside the
  // plan; they are dropped here, as are the IDs of a multi-ID result that are not in the plan.
  private async applyTestPlan(result: TestResultType | null): Promise<TestResultType | null> {
    if (!result || !this.options.testops?.plan?.filter) return result;
    this.testPlan ??= loadTestPlanFilter(this.options, { log: (m) => this.logger.logDebug(m) })
      .catch((error: unknown) => {
        this.logger.logError('Cannot apply the Qase test plan to the results:', error);
        return undefined;
      });
    const plan = await this.testPlan;
    if (!plan) return result;
    const kept = plan.apply(result);
    if (!kept) this.logger.logDebug(`Result of "${result.title}" is not sent: the test is not in test plan ${plan.planId}`);
    return kept;
  }

  public startTestRun(): void {
    if (this.withState) StateManager.clearState();
    RunFailures.begin();
    this.fallback.reset();
    this.logger.logDebug('Starting test run');

    const runOp = this.fallback.run(
      async (r) => {
        await r.startTestRun();
      },
      'start test run',
    );
    this.startTestRunOperation = runOp.then(() => undefined);
  }

  public async startTestRunAsync(): Promise<void> {
    this.startTestRun();
    await this.startTestRunOperation;
  }

  public async sendResults(): Promise<void> {
    if (this.fallback.isDisabled()) return;
    await this.fallback.run((r) => r.sendResults(), 'send the results');
  }

  public async publish(): Promise<void> {
    if (!this.fallback.isDisabled()) {
      await this.startTestRunOperation;
      this.logger.logDebug('Publishing test run results');
      await this.fallback.run(
        (r) => r.publish(),
        'publish the run results',
      );
    }
    RunFailures.consume();
    if (this.withState) StateManager.clearState();
  }

  public async complete(): Promise<void> {
    if (this.withState) StateManager.clearState();
    // Another process of the run, such as a WebdriverIO worker, failed to send its results.
    // Leave the run open, as a single process does, and complete the fallback report instead.
    if (RunFailures.consume() && !this.fallback.isUsingFallback()) {
      this.logger.logError('Some results of this run were not sent to Qase; the run is left open.');
      this.fallback.setUseFallback(true);
    }
    if (this.fallback.isDisabled()) return;
    await this.fallback.run((r) => r.complete(), 'complete the run');
  }

  public isCaptureLogs(): boolean {
    return this.captureLogs ?? false;
  }

  public isMarkAsFlaky(): boolean {
    return this.markAsFlaky ?? false;
  }
}
