import path from 'path';
import { QaseStep, StepFunction, StepTextData, getMimeTypes } from 'qase-javascript-commons';
import { v4 as uuidv4 } from 'uuid';
import { currentTestRunId } from './modules/testRunContext';

import type { TestopsProjectMapping } from 'qase-javascript-commons';

export class qase {
  private static _qaseID = '';
  private static _qaseTitle = '';
  private static _qaseFields = '';
  private static _qaseParameters = '';
  private static _qaseGroupParameters = '';
  private static _qaseSuite = '';
  private static _qaseIgnore = '';
  private static _qaseMuted = '';
  private static _qaseProjects = '';
  private static _qaseTags = '';

  /**
   * Set multi-project mapping (for testops_multi mode). Project code → test case IDs.
   * Don't forget to call `create` after setting parameters.
   * @param {TestopsProjectMapping} mapping — e.g. { PROJ1: [1, 2], PROJ2: [3] }
   * @example
   * const q = qase.projects({ PROJ1: [1], PROJ2: [2] }).create();
   * test.meta(q)('Test reported to two projects', async t => { ... });
   */
  public static projects = (mapping: TestopsProjectMapping) => {
    // Plain-JS callers can pass anything, so the guard stays despite the type.
    const value = mapping as TestopsProjectMapping | null | undefined;
    if (value && typeof value === 'object' && Object.keys(value).length > 0) {
      this._qaseProjects = JSON.stringify(mapping);
    }
    return this;
  };

  /**
   * Set a Qase ID for the test case
   * Don't forget to call `create` method after setting all the necessary parameters
   * @param {number | number[]} value
   * @example
   * const q = qase.id(1).create();
   * test.meta(q)('Test case title', async t => { ... });
   * or
   * test.meta({userField: 123, ...q})('Test case title', async t => { ... });
   */
  public static id = (value: number | number[]) => {
    this._qaseID = Array.isArray(value) ? value.join(',') : String(value);
    return this;
  };

  /**
   * Set a title for the test case
   * Don't forget to call `create` method after setting all the necessary parameters
   * @param {string} value
   * @example
   * const q = qase.title('Test case title').create();
   * test.meta(q)('Test case title', async t => { ... });
   * or
   * test.meta({userField: 123, ...q})('Test case title', async t => { ... });
   */
  public static title = (value: string) => {
    this._qaseTitle = value;
    return this;
  };

  /**
   * Set a suite for the test case
   * Don't forget to call `create` method after setting all the necessary parameters
   * @param {string} value
   * @example
   * const q = qase.suite('Suite\tSub-suite').create();
   * test.meta(q)('Test case title', async t => { ... });
   */
  public static suite = (value: string) => {
    this._qaseSuite = value;
    return this;
  };

  /**
   * Set a fields for the test case
   * Don't forget to call `create` method after setting all the necessary parameters
   * @param {Record<string, string>} values
   * @example
   * const q = qase.fields({ 'severity': 'critical', 'priority': 'medium' }).create();
   * test.meta(q)('Test case title', async t => { ... });
   * or
   * test.meta({userField: 123, ...q})('Test case title', async t => { ... });
   */
  public static fields = (values: Record<string, string>) => {
    this._qaseFields = this.toNormalizeRecord(values);
    return this;
  };

  /**
   * Set a parameters for the test case
   * Don't forget to call `create` method after setting all the necessary parameters
   * @param {Record<string, string>} values
   * @example
   * const q = qase.parameters({ 'severity': 'high', 'priority': 'medium' }).create();
   * test.meta(q)('Test case title', async t => { ... });
   * or
   * test.meta({userField: 123, ...q})('Test case title', async t => { ... });
   */
  public static parameters = (values: Record<string, string>) => {
    this._qaseParameters = this.toNormalizeRecord(values);
    return this;
  };

  /**
   * Set a group parameters for the test case
   * Don't forget to call `create` method after setting all the necessary parameters
   * @param {Record<string, string>} values
   * @example
   * const q = qase.groupParameters({ 'severity': 'high', 'priority': 'medium' }).create();
   * test.meta(q)('Test case title', async t => { ... });
   * or
   * test.meta({userField: 123, ...q})('Test case title', async t => { ... });
   */
  public static groupParameters = (values: Record<string, string>) => {
    this._qaseGroupParameters = this.toNormalizeRecord(values);
    return this;
  };

  /**
   * Set a ignore flag for the test case
   * Don't forget to call `create` method after setting all the necessary parameters
   * @example
   * const q = qase.ignore().create();
   * test.meta(q)('Test case title', async t => { ... });
   * or
   * test.meta({userField: 123, ...q})('Test case title', async t => { ... });
   */
  public static ignore = () => {
    this._qaseIgnore = 'true';
    return this;
  };

  /**
   * Mark the test result as muted in Qase. Unlike `ignore`, the result is still reported.
   * Don't forget to call `create` method after setting all the necessary parameters
   * @example
   * const q = qase.id(1).mute().create();
   * test.meta(q)('Test case title', async t => { ... });
   */
  public static mute = () => {
    this._qaseMuted = 'true';
    return this;
  };

  /**
   * Set tags for the test case
   * Don't forget to call `create` method after setting all the necessary parameters
   * @param {...string} values
   * @example
   * const q = qase.id(1).tags('smoke', 'regression').create();
   * test.meta(q)('Test case title', async t => { ... });
   */
  public static tags = (...values: string[]) => {
    this._qaseTags = values.join(',');
    return this;
  };

  /**
   * Add a comment to the test result. Called inside the test, like `step` and `attach`;
   * it is not part of the `create()` metadata.
   * @param value
   * @example
   * test('Test case title', async t => {
   *    qase.comment('Logged in as admin');
   * });
   */
  public static comment = (value: string) => {
    const testRunId = currentTestRunId();
    // @ts-expect-error - global.Qase is dynamically added at runtime
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
    global.Qase?.comment(value, testRunId);
  };

  /**
   * Add a step to the test case
   * @param name
   * @param body
   * @param expectedResult
   * @param data
   * @example
   * test.meta({userField: 123, ...q})('Test case title', async t => {
   *    await qase.step("Step", () => {
   *      expect(true).toBe(true);
   *    }, "Expected result", "Step data");
   *     expect(true).toBe(true);
   * });
   */
  public static step = async (name: string, body: StepFunction, expectedResult?: string, data?: string) => {
    // Resolved before the first `await`: native async continuations lose TestCafe's test run marker.
    const testRunId = currentTestRunId();
    const runningStep = new QaseStep(name);
    // global.Qase is missing when the run does not use the qase reporter; the step still runs.
    // eslint-disable-next-line @typescript-eslint/require-await
    await runningStep.run(body, async (step) => {
      const stepData = step.data as StepTextData;
      stepData.expected_result = expectedResult ?? null;
      stepData.data = data ?? null;
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-return
      // @ts-expect-error - global.Qase is dynamically added at runtime
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
      return global.Qase?.step(step, testRunId);
    });
  };


  /**
   * Add an attachment to the test case
   * @param attach
   * @example
   * test.meta({userField: 123, ...q})('Test case title', async t => {
   *   qase.attach({ name: 'attachment.txt', content: 'Hello, world!', contentType: 'text/plain' });
   *   qase.attach({ paths: '/path/to/file' });
   *   qase.attach({ paths: ['/path/to/file', '/path/to/another/file']});
   *     expect(true).toBe(true);
   * });
   */
  public static attach = (attach: {
    name?: string;
    contentType?: string;
    /** @deprecated use `contentType` */
    type?: string;
    content?: string;
    paths?: string | string[];
  }) => {
    const testRunId = currentTestRunId();
    if (attach.paths) {
      const files = Array.isArray(attach.paths) ? attach.paths : [attach.paths];
      for (const file of files) {
        const attachmentName = path.basename(file);
        const contentType: string = getMimeTypes(file);

        // @ts-expect-error - global.Qase is dynamically added at runtime
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
        global.Qase?.attachment({
          file_path: file,
          size: 0,
          id: uuidv4(),
          file_name: attachmentName,
          mime_type: contentType,
          content: '',
        }, testRunId);
      }
      return;
    }

    if (attach.content) {
      // @ts-expect-error - global.Qase is dynamically added at runtime
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
      global.Qase?.attachment({
        file_path: null,
        size: attach.content.length,
        id: uuidv4(),
        file_name: attach.name ?? 'attachment',
        mime_type: attach.contentType ?? attach.type ?? 'application/octet-stream',
        content: attach.content,
      }, testRunId);
    }
  };

  /**
   * Create a Qase metadata
   * Call this method after setting all the necessary parameters
   * @example
   * const q = qase.id(1).title('Test case title').fields({ 'severity': 'critical', 'priority': 'medium' }).create();
   * test.meta(q)('Test case title', async t => { ... });
   * or
   * test.meta({userField: 123, ...q})('Test case title', async t => { ... });
   */
  public static create = () => {
    const meta = {
      QaseID: this._qaseID,
      QaseTitle: this._qaseTitle,
      QaseSuite: this._qaseSuite,
      QaseFields: this._qaseFields,
      QaseParameters: this._qaseParameters,
      QaseGroupParameters: this._qaseGroupParameters,
      QaseIgnore: this._qaseIgnore,
      QaseMuted: this._qaseMuted,
      QaseProjects: this._qaseProjects,
      QaseTags: this._qaseTags,
    };

    this._qaseID = '';
    this._qaseTitle = '';
    this._qaseSuite = '';
    this._qaseFields = '';
    this._qaseParameters = '';
    this._qaseGroupParameters = '';
    this._qaseIgnore = '';
    this._qaseMuted = '';
    this._qaseProjects = '';
    this._qaseTags = '';

    return meta;
  };

  private static toNormalizeRecord = (record: Record<string, string>) => {
    const stringRecord: Record<string, string> = {};
    for (const [key, value] of Object.entries(record)) {
      stringRecord[String(key)] = String(value);
    }
    return JSON.stringify(stringRecord);
  };
}
