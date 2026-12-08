import {
  Attachment as Attach,
  GherkinDocument,
  Pickle,
  TestCaseFinished,
  TestCaseStarted,
  TestStepFinished,
  TestStepStarted,
} from '@cucumber/messages';
import {
  StepStatusEnum,
  markResultAsFlaky,
  TestResultType,
  TestStatusEnum,
} from 'qase-javascript-commons';
import { NetworkProfiler } from 'qase-javascript-commons/profilers';
import { TestCase } from '@cucumber/messages/dist/esm/src/messages';
import { STATUS_MAP, STEP_STATUS_MAP, TestStepResultStatus } from './modules/statusMaps';
import { TagParser } from './modules/tagParser';
import { EventStorage } from './modules/eventStorage';
import { StatusTracker } from './modules/statusTracker';
import { StepConverter } from './modules/stepConverter';
import { ProfilerTracker } from './modules/profilerTracker';
import { ResultBuilder } from './modules/resultBuilder';

export class Storage {
  static statusMap: Record<TestStepResultStatus, TestStatusEnum> = STATUS_MAP;
  static stepStatusMap: Record<TestStepResultStatus, StepStatusEnum> = STEP_STATUS_MAP;

  private events: EventStorage = new EventStorage();
  private statusTracker: StatusTracker = new StatusTracker();
  private profilerTracker: ProfilerTracker;
  private retriedAttempts = new Set<string>();

  constructor(
    profiler: NetworkProfiler | null = null,
    // Mark a scenario that passed after a failed attempt (`--retry`) as flaky.
    private readonly markAsFlaky = false,
  ) {
    this.profilerTracker = new ProfilerTracker(profiler);
  }

  public restore(): void {
    this.profilerTracker.restore();
  }

  public addPickle(pickle: Pickle): void {
    this.events.addPickle(pickle);
  }

  public addScenario(document: GherkinDocument): void {
    this.events.addScenario(document);
  }

  public addAttachment(attachment: Attach): void {
    this.events.addAttachment(attachment);
  }

  public addTestCase(testCase: TestCase): void {
    this.events.addTestCase(testCase);
  }

  public addTestCaseStarted(testCaseStarted: TestCaseStarted): void {
    this.events.addTestCaseStarted(testCaseStarted);
    this.statusTracker.onTestStarted(testCaseStarted.id);
    this.profilerTracker.onTestStart(testCaseStarted.id);
  }

  public addTestCaseStepStarted(testCaseStepStarted: TestStepStarted): void {
    this.events.addTestStepStarted(testCaseStepStarted);
  }

  public addTestCaseStep(testCaseStep: TestStepFinished): void {
    this.events.addTestStepFinished(testCaseStep);
    this.statusTracker.applyStep(testCaseStep);
    // Cucumber < 8 flags the retry on the step result instead of on TestCaseFinished.
    if ((testCaseStep.testStepResult as { willBeRetried?: boolean }).willBeRetried) {
      this.retriedAttempts.add(testCaseStep.testCaseStartedId);
    }
  }

  public convertTestCase(testCase: TestCaseFinished): undefined | TestResultType {
    if (testCase.willBeRetried || this.retriedAttempts.has(testCase.testCaseStartedId)) {
      this.retriedAttempts.delete(testCase.testCaseStartedId);
      this.profilerTracker.reset(testCase.testCaseStartedId);
      return undefined;
    }

    const tcs = this.events.getTestCaseStarted(testCase.testCaseStartedId);
    if (!tcs) return undefined;

    const tc = this.events.getTestCase(tcs.testCaseId);
    if (!tc) return undefined;

    const pickle = this.events.getPickle(tc.pickleId);
    if (!pickle) return undefined;

    const metadata = TagParser.parse(pickle.tags);
    if (metadata.isIgnore) return undefined;

    const error = this.statusTracker.getErrors(tcs.id);
    const status = this.statusTracker.getStatus(testCase.testCaseStartedId);

    const nodeId = pickle.astNodeIds[0];
    const scenario = nodeId !== undefined ? this.events.getScenario(nodeId) : undefined;

    let scenarioParameters: Record<string, string> = {};
    if (scenario) {
      for (const id of pickle.astNodeIds) {
        const params = scenario.parameters[id];
        if (params) {
          scenarioParameters = { ...scenarioParameters, ...params };
        }
      }
    }

    const steps = StepConverter.convert(
      pickle.steps,
      tc,
      this.events.getAllTestStepStarted(),
      this.events.getAllTestStepFinished(),
      (stepId) => this.events.getStepAttachments(tcs.id, stepId),
      (astNodeId) => this.events.getStepKeyword(astNodeId),
    );

    // Hooks are not reported as steps, so their attachments belong to the test.
    const hookAttachments = tc.testSteps
      .filter((s) => !s.pickleStepId)
      .flatMap((s) => this.events.getStepAttachments(tcs.id, s.id));

    const profilerSteps = this.profilerTracker.getEvents(testCase.testCaseStartedId);
    this.profilerTracker.reset(testCase.testCaseStartedId);

    const result = ResultBuilder.build({
      testCaseFinished: testCase,
      testCaseStarted: tcs,
      testCase: tc,
      pickle,
      metadata,
      status,
      error,
      steps,
      profilerSteps,
      attachments: [...this.events.getAttachments(tcs.id), ...hookAttachments],
      scenarioName: scenario?.name,
      scenarioParameters,
    });

    if (this.markAsFlaky && result.execution.status === TestStatusEnum.passed && tcs.attempt > 0) {
      markResultAsFlaky(result);
    }

    return result;
  }
}
