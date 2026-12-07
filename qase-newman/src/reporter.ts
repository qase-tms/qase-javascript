import { EventEmitter } from 'events';
import { randomUUID } from 'crypto';
import { format } from 'util';

import { configSchema } from './configSchema';
import semver from 'semver';
import { NewmanRunExecution, NewmanRunOptions } from 'newman';
import { Item } from 'postman-collection';
import {
  ConfigType,
  QaseReporter,
  ReporterInterface,
  TestResultType,
  getPackageVersion,
  ConfigLoader,
  composeOptions,
  generateSignature,
  determineTestStatus,
  TestStatusEnum,
  TestStepType,
  StepType,
  StepTextData,
  StepStatusEnum,
} from 'qase-javascript-commons';

import { MetadataExtractor } from './modules/metadataExtractor';
import { IterationDataParser } from './modules/iterationDataParser';
import { ResultBuilder } from './modules/resultBuilder';

export type NewmanQaseOptionsType = ConfigType;

// What newman passes with the `console` event; @types/newman does not describe it.
interface NewmanConsoleExecution {
  level: string;
  messages: unknown[];
}

// What newman passes with the `assertion` event; @types/newman does not describe it.
interface NewmanAssertionExecution extends NewmanRunExecution {
  assertion?: string;
  skipped?: boolean;
}

/**
 * @class NewmanQaseReporter
 */
export class NewmanQaseReporter {
  // Public re-exports — preserve API
  static qaseIdRegExp = MetadataExtractor.qaseIdRegExp;
  static qaseParamRegExp = MetadataExtractor.qaseParamRegExp;
  static qaseProjectRegExp = MetadataExtractor.qaseProjectRegExp;
  // eslint-disable-next-line @typescript-eslint/unbound-method
  static getCaseIds = MetadataExtractor.getCaseIds;
  // eslint-disable-next-line @typescript-eslint/unbound-method
  static getProjectMapping = MetadataExtractor.getProjectMapping;
  // eslint-disable-next-line @typescript-eslint/unbound-method
  static getParameters = MetadataExtractor.getParameters;
  // eslint-disable-next-line @typescript-eslint/unbound-method
  static getParentTitles = MetadataExtractor.getParentTitles;

  private reporter: ReporterInterface;
  private pendingResultMap = new Map<string, TestResultType>();
  private timerMap = new Map<string, number>();
  private requestedItems = new Set<string>();
  private consoleLogs = new Map<string, string[]>();
  // Newman runs one item at a time, so console output belongs to the item that started last.
  private currentItemId: string | undefined;
  private readonly parameters: Record<string, string>[];
  private autoCollectParams: boolean;

  public constructor(
    emitter: EventEmitter,
    options: NewmanQaseOptionsType,
    collectionOptions: NewmanRunOptions,
    configLoader = new ConfigLoader(configSchema),
  ) {
    const config = configLoader.load();

    this.reporter = QaseReporter.getInstance({
      ...composeOptions(options, config),
      frameworkPackage: 'newman',
      frameworkName: 'newman',
      reporterName: 'newman-reporter-qase',
    });

    this.autoCollectParams = config?.framework?.newman?.autoCollectParams ?? false;
    this.parameters = new IterationDataParser().parse(collectionOptions.iterationData);
    this.addRunnerListeners(emitter);
  }

  private addRunnerListeners(runner: EventEmitter) {
    runner.on('start', () => {
      this.reporter.startTestRun();
    });

    runner.on('beforeItem', (_err: Error | undefined, exec: NewmanRunExecution) => {
      const { item } = exec;
      const parent = item.parent();
      const suites = parent ? MetadataExtractor.getParentTitles(parent) : [];
      const ids = MetadataExtractor.getCaseIds(item.events);
      const projectMapping = MetadataExtractor.getProjectMapping(item.events);
      const signature = generateSignature(ids, [...suites, item.name], {});
      const pending = ResultBuilder.buildPending({ item, suites, ids, projectMapping, signature });
      this.pendingResultMap.set(item.id, pending);
      this.timerMap.set(item.id, Date.now());
      this.requestedItems.delete(item.id);
      this.currentItemId = item.id;
    });

    runner.on('console', (_err: Error | undefined, exec: NewmanConsoleExecution) => {
      if (!this.reporter.isCaptureLogs() || this.currentItemId === undefined) return;
      const lines = this.consoleLogs.get(this.currentItemId) ?? [];
      lines.push(`[${exec.level}] ${format(...exec.messages)}`);
      this.consoleLogs.set(this.currentItemId, lines);
    });

    runner.on('assertion', (err: Error | undefined, exec: NewmanAssertionExecution) => {
      this.addAssertionStep(exec, err);
      if (err) this.applyError(exec.item.id, err);
    });

    // Errors thrown by pre-request and test scripts.
    runner.on('script', (err: Error | undefined, exec: NewmanRunExecution) => {
      if (err) this.applyError(exec.item.id, err);
    });

    runner.on('request', (err: Error | undefined, exec: NewmanRunExecution) => {
      this.requestedItems.add(exec.item.id);
      if (err) this.applyError(exec.item.id, err);
    });

    runner.on('item', (_err: Error | undefined, exec: NewmanRunExecution) => {
      const { item } = exec;
      const pending = this.pendingResultMap.get(item.id);
      if (!pending) return;

      // Newman drops the runtime's `isSkipped` flag; a request skipped by
      // pm.execution.skipRequest() is the only way an item ends without a request event.
      if (!this.requestedItems.has(item.id) && pending.execution.status === TestStatusEnum.passed) {
        pending.execution.status = TestStatusEnum.skipped;
      }

      const timer = this.timerMap.get(item.id);
      if (timer) {
        const now = Date.now();
        const durationMs = now - timer;
        if (durationMs >= 0) {
          pending.execution.duration = Math.round(durationMs);
          pending.execution.start_time = timer / 1000;
          pending.execution.end_time = now / 1000;
        } else {
          pending.execution.duration = 0;
          pending.execution.start_time = now / 1000;
          pending.execution.end_time = now / 1000;
        }
      }

      pending.params = this.prepareParameters(item, exec.cursor.iteration);
      if (Object.keys(pending.params).length > 0) {
        const parent = item.parent();
        const suites = parent ? MetadataExtractor.getParentTitles(parent) : [];
        const ids = MetadataExtractor.getCaseIds(item.events);
        pending.signature = generateSignature(ids, [...suites, item.name], pending.params);
      }
      const logs = this.consoleLogs.get(item.id);
      if (logs) {
        const content = logs.join('\n') + '\n';
        pending.attachments.push({
          id: randomUUID(),
          file_name: 'console.log',
          mime_type: 'text/plain',
          file_path: null,
          content,
          size: Buffer.byteLength(content),
        });
      }
      void this.reporter.addTestResult(pending);

      this.timerMap.delete(item.id);
      this.pendingResultMap.delete(item.id);
      this.requestedItems.delete(item.id);
      this.consoleLogs.delete(item.id);
      if (this.currentItemId === item.id) this.currentItemId = undefined;
    });

    runner.on('beforeDone', () => {
      void this.reporter.publish();
    });

    runner.on('done', () => {
      this.preventExit();
    });
  }

  // Each pm.test() of a request becomes one step of that request's result.
  private addAssertionStep(exec: NewmanAssertionExecution, err: Error | undefined) {
    const pending = this.pendingResultMap.get(exec.item.id);
    if (!pending) return;
    const step = new TestStepType(StepType.TEXT);
    step.id = randomUUID();
    (step.data as StepTextData).action = exec.assertion ?? 'Unnamed assertion';
    step.execution.status = exec.skipped
      ? StepStatusEnum.skipped
      : err ? StepStatusEnum.failed : StepStatusEnum.passed;
    const now = Date.now() / 1000;
    step.execution.start_time = now;
    step.execution.end_time = now;
    step.execution.duration = 0;
    pending.steps.push(step);
  }

  // The first error decides the status; later ones are added to the message.
  private applyError(itemId: string, err: Error) {
    const pending = this.pendingResultMap.get(itemId);
    if (!pending) return;
    if (pending.execution.status === TestStatusEnum.passed) {
      pending.execution.status = determineTestStatus(err, 'failed');
      pending.execution.stacktrace = err.stack ?? null;
      pending.message = err.message;
      return;
    }
    pending.message = pending.message ? `${pending.message}\n${err.message}` : err.message;
  }

  private prepareParameters(item: Item, iteration: number): Record<string, string> {
    if (this.parameters.length === 0) {
      return {};
    }
    const availableParameters = this.parameters[iteration] ?? {};
    const params = MetadataExtractor.getParameters(item);
    if (params.length === 0) {
      if (this.autoCollectParams) {
        return availableParameters;
      }
      return {};
    }
    return params.reduce<Record<string, string>>((filteredParams, param) => {
      // Names in `qase.parameters` used to match data keys case-insensitively; keep that.
      const key = param in availableParameters
        ? param
        : Object.keys(availableParameters).find((k) => k.toLowerCase() === param.toLowerCase());
      const value = key !== undefined ? availableParameters[key] : undefined;
      if (key !== undefined && value) {
        filteredParams[key] = value;
      }
      return filteredParams;
    }, {});
  }

  private preventExit() {
    const newmanVersion = getPackageVersion('newman');
    if (!newmanVersion || semver.lt(newmanVersion, '5.3.2')) {
      // eslint-disable-next-line @typescript-eslint/unbound-method
      const _exit = process.exit;
      const mutableProcess: Record<'exit', (code: number) => void> = process;
      mutableProcess.exit = (code?: number) => {
        process.exitCode = code;
        process.exit = _exit;
      };
    }
  }
}
