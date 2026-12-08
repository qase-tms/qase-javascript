import { events } from './events';
import { QaseStep, StepFunction, StepTextData, formatTitleWithProjectMapping } from 'qase-javascript-commons';
import { filterPositiveIds } from 'qase-javascript-commons/internal';

/**
 * Send event to reporter
 * @param {string} event  - event name
 * @param {object} msg - event payload
 * @private
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sendEvent = (event: string, msg: any = {}) => {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-explicit-any
  process.emit(event as any, msg);
};

/**
 * Set IDs for the test case
 *
 * @param qaseId
 * @param name
 * @example
 * describe('suite', () => {
 *  it(qase(1, 'should work'), () => {
 *    // test code
 *  });
 * });
 * @returns {string}
 */
export const qase = (
  qaseId: number | string | number[] | string[],
  name: string,
): string => {
  const caseIds = Array.isArray(qaseId) ? qaseId : [qaseId];
  const ids: number[] = [];

  for (const id of caseIds) {
    if (typeof id === 'number') {
      ids.push(id);
      continue;
    }

    const parsedId = parseInt(id);

    if (!isNaN(parsedId)) {
      ids.push(parsedId);
      continue;
    }

    console.log(`qase: qase ID ${id} should be a number`);
  }

  const newName = `${name} (Qase ID: ${caseIds.join(',')})`;

  return newName;
};

/** Project code → test case IDs for multi-project (testops_multi) mode. */
export type ProjectMapping = Record<string, number[]>;

/**
 * Build test name with multi-project markers (for testops_multi mode).
 * @param mapping — e.g. { PROJ1: [1, 2], PROJ2: [3] }
 * @param name — test title
 * @example it(qase.projects({ PROJ1: [100], PROJ2: [200] }, 'Login flow'), () => { ... });
 */
qase.projects = (mapping: ProjectMapping, name: string): string => {
  return formatTitleWithProjectMapping(name, mapping);
};

/**
 * Set IDs for the test case.
 * Deprecated: Use qase(qaseId, name) instead.
 *
 * @param value
 * @returns {string}
 * @example
 * describe('suite', () => {
 *  it('should work', () => {
 *    qase.id(1);
 *    // test code
 *  });
 * });
 */
qase.id = (value: number | number[]) => {
  const ids = filterPositiveIds(Array.isArray(value) ? value : [value]);
  if (ids.length > 0) {
    sendEvent(events.addQaseID, { ids });
  }
  return this;
};

/**
 * Set a title for the test case
 * @param {string} value
 * @example
 * describe('suite', () => {
 *  it('should work', () => {
 *    qase.title("Title");
 *    // test code
 *  });
 * });
 */
qase.title = (value: string) => {
  sendEvent(events.addTitle, { title: value });
  return this;
};

/**
 * Set parameters for the test case
 * @param {Record<string, string>} values
 * @example
 * describe('suite', () => {
 *  it('should work', () => {
 *    qase.parameters({ param1: 'value1', param2: 'value2' });
 *    // test code
 *  });
 * });
 */
qase.parameters = (values: Record<string, string>) => {
  sendEvent(events.addParameters, { records: values });
  return this;
};

/**
 * Set group parameters for the test case
 * @param {Record<string, string>} values
 * @example
 * describe('suite', () => {
 *  it('should work', () => {
 *    qase.groupParameters({ param1: 'value1', param2: 'value2' });
 *    // test code
 *  });
 * });
 */
qase.groupParameters = (values: Record<string, string>) => {
  sendEvent(events.addGroupParameters, { records: values });
  return this;
};

/**
 * Set fields for the test case
 * @param {Record<string, string>} values
 * @example
 * describe('suite', () => {
 *  it('should work', () => {
 *    qase.fields({ field1: 'value1', field2: 'value2' });
 *    // test code
 *  });
 * });
 */
qase.fields = (values: Record<string, string>) => {
  sendEvent(events.addFields, { records: values });
  return this;
};

/**
 * Set suite for the test case
 * @param {string} value
 * @example
 * describe('suite', () => {
 *  it('should work', () => {
 *    qase.suite('Suite');
 *    // test code
 *  });
 * });
 */
qase.suite = (value: string) => {
  sendEvent(events.addSuite, { suite: value });
  return this;
};

/**
 * Set tags for the test case
 * @param {...string} values
 * @example
 * it('should work', () => {
 *   qase.tags('smoke', 'regression');
 *   // test code
 * });
 */
qase.tags = function(...values: string[]) {
  sendEvent(events.addTags, { tags: values });
  return this;
};

/**
 * Set a comment for the test case
 * @param {string} value
 * @example
 * describe('suite', () => {
 *  it('should work', () => {
 *    qase.comment('Some comment');
 *    // test code
 *  });
 * });
 */
qase.comment = (value: string) => {
  sendEvent(events.addComment, { comment: value });
  return this;
};

/**
 * Set ignore for the test case
 * @example
 * describe('suite', () => {
 *  it('should work', () => {
 *    qase.ignore();
 *    // test code
 *  });
 * });
 */
qase.ignore = () => {
  sendEvent(events.addIgnore, {});
  return this;
};

/**
 * Mark the test result as muted in Qase. The test is still reported.
 * @example
 * describe('suite', () => {
 *  it('should work', () => {
 *    qase.mute();
 *    // test code
 *  });
 * });
 */
qase.mute = () => {
  sendEvent(events.addMute, {});
  return this;
};

/**
 * Set attachment for the test case
 * @param {object} attach
 * @example
 * describe('suite', () => {
 *  it('should work', () => {
 *    qase.attach({ name: 'attachment', type: 'text/plain', content: 'attachment content' });   
 *    // test code
 *  });
 * });
 */
qase.attach = (attach: {
  name?: string;
  type?: string;
  content?: string;
  paths?: string | string[];
}) => {
  sendEvent(events.addAttachment, attach);
  return this;
};

/**
 * Set step for the test case
 * @param {string} name
 * @param {StepFunction} body
 * @param {string} expectedResult
 * @param {string} data
 * @example
 * describe('suite', () => {
 *  it('should work', () => {
 *    qase.step('step', async () => {
 *      // step code
 *    }, 'Expected result', 'Step data');
 *    // test code
 *  });
 * });
 */
qase.step = async (name: string, body: StepFunction, expectedResult?: string, data?: string) => {
  const runningStep = new QaseStep(name);
  // eslint-disable-next-line @typescript-eslint/require-await
  await runningStep.run(body, async (message) => {
    const stepData = message.data as StepTextData;
    stepData.expected_result = expectedResult ?? null;
    stepData.data = data ?? null;
    sendEvent(events.addStep, message);
  });
  return this;
};
