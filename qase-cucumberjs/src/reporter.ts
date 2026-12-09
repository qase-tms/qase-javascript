import { EventEmitter } from 'events';
import {
  Formatter,
  IFormatterOptions,
} from '@cucumber/cucumber';
import { Envelope } from '@cucumber/messages';
import {
  composeOptions,
  ConfigLoader,
  ConfigType,
  QaseReporter,
  ReporterInterface,
} from 'qase-javascript-commons';
import { NetworkProfiler } from 'qase-javascript-commons/profilers';
import { Storage } from './storage';
import { OutputCapture } from './modules/outputCapture';
import { getPlanPluginState, isPlanFilterOn, PLAN_NOT_APPLIED_WARNING } from './modules/testPlan';

export type CucumberQaseOptionsType = IFormatterOptions & {
  qase?: ConfigType;
};

/**
 * @class CucumberQaseReporter
 * @extends Formatter
 */
export class CucumberQaseReporter extends Formatter {

  /**
   * @type {Record<string, string>}
   * @private
   */
  private storage: Storage;

  /**
   * @type {ReporterInterface}
   * @private
   */
  private reporter: ReporterInterface;

  /**
   * @type {EventEmitter}
   * @private
   */
  private eventBroadcaster: EventEmitter;

  private output: OutputCapture | null = null;

  /**
   * @param {CucumberQaseOptionsType} options
   * @param {ConfigLoaderInterface} configLoader
   */
  public constructor(
    options: CucumberQaseOptionsType,
    configLoader = new ConfigLoader(),
  ) {
    const { qase, ...formatterOptions } = options;
    const config = configLoader.load();

    super(formatterOptions);

    const composedOptions = composeOptions(qase, config);
    // Cucumber sets up plugins before formatters, so the plan plugin has run by now.
    if (isPlanFilterOn(composedOptions) && getPlanPluginState() !== 'applied') {
      console.warn(PLAN_NOT_APPLIED_WARNING);
    }
    this.reporter = QaseReporter.getInstance({
      ...composedOptions,
      frameworkPackage: '@cucumber/cucumber',
      frameworkName: 'cucumberjs',
      reporterName: 'cucumberjs-qase-reporter',
    });

    let profiler: NetworkProfiler | null = null;
    if (composedOptions.profilers?.includes('network')) {
      profiler = new NetworkProfiler({
        skipDomains: composedOptions.networkProfiler?.skip_domains,
        trackOnFail: composedOptions.networkProfiler?.track_on_fail,
      });
      profiler.enable();
    }

    this.eventBroadcaster = formatterOptions.eventBroadcaster;
    this.storage = new Storage(profiler, this.reporter.isMarkAsFlaky());
    if (this.reporter.isCaptureLogs()) {
      this.output = new OutputCapture(this.eventBroadcaster, (message) => console.warn(`qase: ${message}`));
    }
    this.bindEventListeners();
  }

  /**
   * @private
   */
  private bindEventListeners() {
    this.eventBroadcaster.on('envelope', (envelope: Envelope) => {
      if (envelope.gherkinDocument) {
        this.storage.addScenario(envelope.gherkinDocument);
      } else if (envelope.pickle) {
        this.storage.addPickle(envelope.pickle);
      } else if (envelope.attachment) {
        this.storage.addAttachment(envelope.attachment);
      } else if (envelope.testRunStarted) {
        this.startTestRun();
      } else if (envelope.testRunFinished) {
        void this.publishResults();
      } else if (envelope.testCase) {
        this.storage.addTestCase(envelope.testCase);
      } else if (envelope.testCaseStarted) {
        this.storage.addTestCaseStarted(envelope.testCaseStarted);
        this.output?.start(envelope.testCaseStarted.id);
      } else if (envelope.testStepStarted) {
        this.storage.addTestCaseStepStarted(envelope.testStepStarted);
      } else if (envelope.testStepFinished) {
        this.storage.addTestCaseStep(envelope.testStepFinished);
      } else if (envelope.testCaseFinished) {
        const logs = this.output?.finish(envelope.testCaseFinished.testCaseStartedId) ?? [];
        const result =
          this.storage.convertTestCase(envelope.testCaseFinished);

        if (!result) {
          return;
        }

        if (logs.length > 0) result.attachments.push(...logs);

        void this.reporter.addTestResult(result);
      }
    });
  }

  /**
   * @returns {Promise<void>}
   * @private
   */
  private async publishResults(): Promise<void> {
    this.storage.restore();
    await this.reporter.publish();
  }

  /**
   * @returns {Promise<void>}
   * @private
   */
  private startTestRun(): void {
    this.reporter.startTestRun();
  }
}
