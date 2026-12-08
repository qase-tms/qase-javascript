import { QaseStep, getMimeTypes, formatTitleWithProjectMapping } from 'qase-javascript-commons';
import path from 'path';

// Type for step function
type StepFunction = () => Promise<void> | void;

/** Project code → test case IDs for multi-project (testops_multi) mode. */
export type ProjectMapping = Record<string, number[]>;

// Function to add Qase ID to test name (single project)
export const addQaseId = (name: string, caseIds: number[]): string => {
  return `${name} (Qase ID: ${caseIds.join(',')})`;
};

/**
 * Build test name with multi-project markers (for testops_multi mode).
 * @param name — test title
 * @param mapping — e.g. { PROJ1: [1, 2], PROJ2: [3] }
 * @example it(addQaseProjects('Login flow', { PROJ1: [100], PROJ2: [200] }), async () => { ... });
 */
export const addQaseProjects = (name: string, mapping: ProjectMapping): string => {
  return formatTitleWithProjectMapping(name, mapping);
};

// Type for annotate function from Vitest
type AnnotateFunction = (message: string, type?: unknown, attachment?: unknown) => Promise<void>;

interface RetriedTask {
  result?: { retryCount?: number; repeatCount?: number };
}

// Type for qase wrapper functions
export interface QaseWrapper {
  annotate(message: string, options?: unknown): Promise<void>;
  title(value: string): Promise<void>;
  comment(value: string): Promise<void>;
  suite(value: string): Promise<void>;
  fields(values: Record<string, string>): Promise<void>;
  parameters(values: Record<string, string>): Promise<void>;
  groupParameters(values: Record<string, string>): Promise<void>;
  tags(...values: string[]): Promise<void>;
  mute(): Promise<void>;
  ignore(): Promise<void>;
  step(name: string, body: StepFunction, expectedResult?: string, data?: string): Promise<void>;
  attach(attach: {
    name?: string;
    type?: string;
    content?: string | Buffer;
    paths?: string[];
  }): Promise<void>;
}

// Type for test context with qase
export interface TestContextWithQase {
  qase: QaseWrapper;
  annotate: AnnotateFunction;
}

/**
 * Create qase wrapper for annotate function
 * @param annotate - Vitest annotate function
 * @returns QaseWrapper object with all qase methods
 */
const createQaseWrapper = (annotate: AnnotateFunction): QaseWrapper => {
  return {
    async annotate(message: string, options?: unknown) {
      return await annotate(message, options);
    },

    /**
     * Set a title for the test case
     * @param {string} value
     * @example
     * test('test', withQase(async ({ qase }) => {
     *    await qase.title("Title");
     *     expect(true).toBe(true);
     * }));
     */
    async title(value: string): Promise<void> {
      return await annotate(`Qase Title: ${value}`, { type: 'qase-title', body: value });
    },


    /**
     * Add a comment to the test case
     * @param {string} value
     * @example
     * test('test', withQase(async ({ qase }) => {
     *    await qase.comment("Comment");
     *     expect(true).toBe(true);
     * }));
     */
    async comment(value: string): Promise<void> {
      return await annotate(`Qase Comment: ${value}`, { type: 'qase-comment', body: value });
    },

    /**
     * Set a suite for the test case
     * @param {string} value
     * @example
     * test('test', withQase(async ({ qase }) => {
     *    await qase.suite("Suite");
     *     expect(true).toBe(true);
     * }));
     */
    async suite(value: string): Promise<void> {
      return await annotate(`Qase Suite: ${value}`, { type: 'qase-suite', body: value });
    },

    /**
     * Set fields for the test case
     * @param {Record<string, string>} values
     * @example
     * test('test', withQase(async ({ qase }) => {
     *    await qase.fields({field: "value"});
     *     expect(true).toBe(true);
     * }));
     */
    async fields(values: Record<string, string>): Promise<void> {
      return await annotate(`Qase Fields: ${JSON.stringify(values)}`, { type: 'qase-fields', body: JSON.stringify(values) });
    },

    /**
     * Set parameters for the test case
     * @param {Record<string, string>} values
     * @example
     * test('test', withQase(async ({ qase }) => {
     *    await qase.parameters({param: "value"});
     *     expect(true).toBe(true);
     * }));
     */
    async parameters(values: Record<string, string>): Promise<void> {
      return await annotate(`Qase Parameters: ${JSON.stringify(values)}`, { type: 'qase-parameters', body: JSON.stringify(values) });
    },

    /**
     * Set group parameters for the test case
     * @param {Record<string, string>} values
     * @example
     * test('test', withQase(async ({ qase }) => {
     *    await qase.groupParameters({param: "value"});
     *     expect(true).toBe(true);
     * }));
     */
    async groupParameters(values: Record<string, string>): Promise<void> {
      return await annotate(`Qase Group Parameters: ${JSON.stringify(values)}`, { type: 'qase-group-parameters', body: JSON.stringify(values) });
    },

    /**
     * Set tags for the test case
     * @param {...string} values
     * @example
     * test('test', withQase(async ({ qase }) => {
     *    await qase.tags('smoke', 'regression');
     *     expect(true).toBe(true);
     * }));
     */
    async tags(...values: string[]): Promise<void> {
      return await annotate(`Qase Tags: ${values.join(',')}`, { type: 'qase-tags', body: JSON.stringify(values) });
    },

    /**
     * Mark the test result as muted in Qase
     * @example
     * test('test', withQase(async ({ qase }) => {
     *    await qase.mute();
     *     expect(true).toBe(true);
     * }));
     */
    async mute(): Promise<void> {
      return await annotate('Qase Mute: true', { type: 'qase-mute', body: 'true' });
    },

    /**
     * Run the test but do not report it to Qase
     * @example
     * test('test', withQase(async ({ qase }) => {
     *    await qase.ignore();
     * }));
     */
    async ignore(): Promise<void> {
      return await annotate('Qase Ignore: true', { type: 'qase-ignore', body: 'true' });
    },

    /**
     * Add a step to the test case
     * @param name
     * @param body
     * @param expectedResult
     * @param data
     * @example
     * test('test', withQase(async ({ qase }) => {
     *    await qase.step("Step", () => {
     *      expect(true).toBe(true);
     *    });
     *     expect(true).toBe(true);
     * }));
     * @example
     * test('test', withQase(async ({ qase }) => {
     *    await qase.step("Step", () => {
     *      expect(true).toBe(true);
     *    }, "Expected result", "Input data");
     *     expect(true).toBe(true);
     * }));
     */
    async step(name: string, body: StepFunction, expectedResult?: string, data?: string): Promise<void> {
      const stepName = expectedResult || data 
        ? `${name} QaseExpRes:${expectedResult ? `: ${expectedResult}` : ''} QaseData:${data ? `: ${data}` : ''}` 
        : name;
      await annotate(`Qase Step Start: ${stepName}`, { type: 'qase-step-start', body: stepName });
      try {
        const runningStep = new QaseStep(stepName);
        await runningStep.run(body, async (step) => {
          const stepName = 'action' in step.data ? step.data.action : 'name' in step.data ? step.data.name : `${step.data.request_method} ${step.data.request_url}`;
          await annotate(`Qase Step: ${stepName}`, { type: 'qase-step', body: stepName });
        });
        await annotate(`Qase Step End: ${stepName}`, { type: 'qase-step-end', body: stepName });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        await annotate(`Qase Step Failed: ${stepName} - ${errorMessage}`, { type: 'qase-step-failed', body: `${stepName} - ${errorMessage}` });
        throw error;
      }
    },

    /**
     * Add an attachment to the test case
     * @param attach
     * @example
     * test('test', withQase(async ({ qase }) => {
     *   await qase.attach({ name: 'attachment.txt', content: 'Hello, world!', type: 'text/plain' });
     *   await qase.attach({ paths: ['/path/to/file', '/path/to/another/file']});
     *     expect(true).toBe(true);
     * }));
     */
    async attach(attach: {
      name?: string;
      type?: string;
      content?: string | Buffer;
      paths?: string[];
    }): Promise<void> {
      if (attach.paths) {
        for (const file of attach.paths) {
          const attachmentName = path.basename(file);
          const contentType: string = getMimeTypes(file);

          await annotate(`Qase Attachment: ${attachmentName}`, 'qase-attachment', {
            path: file,
            contentType,
          });
        }
        return;
      }

      if (attach.content) {
        // Encoded here rather than left to Vitest, which reads a string body as base64 by default.
        await annotate(`Qase Attachment: ${attach.name ?? 'attachment'}`, 'qase-attachment', {
          contentType: attach.type ?? 'application/octet-stream',
          body: Buffer.from(attach.content).toString('base64'),
          bodyEncoding: 'base64',
        });
      }
    }
  };
};

/**
 * Higher-order function that extends test context with qase functions
 * @param testFn - Test function that receives context with qase
 * @returns Wrapped test function
 * @example
 * test('hello world', withQase(async ({ qase, annotate }) => {
 *   await qase.title("My Test Title");
 *   await qase.comment("This is a test comment");
 *   
 *   if (condition) {
 *     await qase.annotate('this should\'ve errored', 'error');
 *   }
 * }));
 */
export const withQase = <T extends unknown[]>(
  testFn: (context: TestContextWithQase & T[0]) => unknown
) => {
  return async (context: T[0] & { annotate: AnnotateFunction; task?: RetriedTask }) => {
    const qase = createQaseWrapper(context.annotate);
    // Annotations of every attempt reach the reporter; this marks where the attempt that is
    // reported starts, so steps and metadata of failed attempts are dropped.
    const result = context.task?.result;
    if (result?.retryCount || result?.repeatCount) {
      const attempt = String((result.repeatCount ?? 0) + (result.retryCount ?? 0) + 1);
      await context.annotate(`Qase Attempt: ${attempt}`, { type: 'qase-attempt', body: attempt });
    }
    return await testFn({ ...context, qase } as TestContextWithQase & T[0]);
  };
};




