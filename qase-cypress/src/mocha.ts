import type { Test } from 'mocha';
import { formatTitleWithProjectMapping } from 'qase-javascript-commons';

/** Project code → test case IDs for multi-project (testops_multi) mode. */
export type ProjectMapping = Record<string, number[]>;

export const qase = (
  caseId: number | string | number[] | string[],
  test: Test | string,
): Test | string => {
  const caseIds = Array.isArray(caseId) ? caseId : [caseId];

  if (typeof test === 'string') {
    return `${test} (Qase ID: ${caseIds.join(',')})`;
  }

  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  if (!test?.title) {
    return test;
  }

  test.title = `${test.title} (Qase ID: ${caseIds.join(',')})`;

  return test;
};

/**
 * Build test title with multi-project markers (for testops_multi mode).
 * Supports two usages:
 * - it(qase.projects({ PROJ1: [100], PROJ2: [200] }, 'Login flow'), () => { ... }) — returns formatted title string.
 * - qase.projects({ PROJ1: [100], PROJ2: [200] }, it('Login flow', () => { ... })) — mutates test.title and returns the test.
 * @param mapping — e.g. { PROJ1: [1, 2], PROJ2: [3] }
 * @param nameOrTest — test title string or Mocha Test (when passing it(...)); the test title is updated with markers so the reporter can parse testops_project_mapping.
 */
function isTestObject(nameOrTest: string | Test): nameOrTest is Test {
  return Boolean(
    nameOrTest && typeof nameOrTest === 'object' && 'title' in nameOrTest && typeof (nameOrTest as { title: unknown }).title === 'string',
  );
}

qase.projects = (mapping: ProjectMapping, nameOrTest: string | Test): string | Test => {
  if (isTestObject(nameOrTest)) {
    nameOrTest.title = formatTitleWithProjectMapping(nameOrTest.title, mapping);
    return nameOrTest;
  }
  return formatTitleWithProjectMapping(String(nameOrTest), mapping);
};

/**
 * Set a title for the test case
 * @param {string} value
 * @example
 * it('test', () => {
 *    qase.title("Title");
 *    cy.visit('https://example.com');
 * });
 */
qase.title = (
  value: string,
) => {
  return cy.task('qaseTitle', value).then(() => {
    //
  });
};


/**
 * Set fields for the test case
 * @param {Record<string, string>} values
 * @example
 * it('test', () => {
 *    qase.fields({description: "Description"});
 *    cy.visit('https://example.com');
 * });
 */
qase.fields = (
  values: Record<string, string>,
) => {
  return cy.task('qaseFields', values).then(() => {
    //
  });
};

/**
 * Ignore the test case result in Qase
 * @example
 * it('test', () => {
 *    qase.ignore();
 *    cy.visit('https://example.com');
 * });
 */
qase.ignore = () => {
  return cy.task('qaseIgnore').then(() => {
    //
  });
};

/**
 * Mute the test case result in Qase
 * @example
 * it('test', () => {
 *    qase.mute();
 *    cy.visit('https://example.com');
 * });
 */
qase.mute = () => {
  return cy.task('qaseMute').then(() => {
    //
  });
};

/**
 * Set parameters for the test case
 * @param {Record<string, string>} values
 * @example
 * it('test', () => {
 *    qase.parameters({param01: "value01"});
 *    cy.visit('https://example.com');
 * });
 */
qase.parameters = (
  values: Record<string, string>,
) => {
  return cy.task('qaseParameters', values).then(() => {
    //
  });
};

/**
 * Set group parameters for the test case
 * @param {Record<string, string>} values
 * @example
 * it('test', () => {
 *    qase.groupParameters({param01: "value01"});
 *    cy.visit('https://example.com');
 * });
 */
qase.groupParameters = (
  values: Record<string, string>,
) => {
  return cy.task('qaseGroupParameters', values).then(() => {
    //
  });
};

/**
 * Set a suite for the test case
 * @param {string} value
 * @example
 * it('test', () => {
 *    qase.suite("Suite 01");
 *    cy.visit('https://example.com');
 * });
 */
qase.suite = (
  value: string,
) => {
  return cy.task('qaseSuite', value).then(() => {
    //
  });
};

/**
 * Set a comment for the test case
 * @param {string} value
 * @example
 * it('test', () => {
 *    qase.comment("Some comment");
 *    cy.visit('https://example.com');
 * });
 */
qase.comment = (
  value: string,
) => {
  return cy.task('qaseComment', value).then(() => {
    //
  });
};

/**
 * Set tags for the test case
 * @param {string[]} values
 * @example
 * it('test', () => {
 *    qase.tags('smoke', 'regression');
 *    cy.visit('https://example.com');
 * });
 */
qase.tags = (...values: string[]) => {
  return cy.task('qaseTags', values).then(() => {
    //
  });
};

/**
 * Add a step to  the test case
 * @param {string} name
 * @param {() => T | PromiseLike<T>} body
 * @param {string} expectedResult
 * @param {string} data
 * @example
 * it('test', () => {
 *    qase.step("Some step", () => {
 *      // some actions
 *    }, "Expected result", "Step data");
 *    cy.visit('https://example.com');
 * });
 */
qase.step = <T = void>(
  name: string,
  body: () => T | PromiseLike<T>,
  expectedResult?: string,
  data?: string,
) => {
  return cy.task('qaseStepStart', { name, expectedResult, data }).then(() => {
    return Cypress.Promise.resolve(body());
  }).then(() => {
    cy.task('qaseStepEnd', 'passed').then(() => {
      //
    });
  });
};

/**
 * Attach a file to the test case or the step
 * @param attach
 * @example
 * it('test', () => {
 *   qase.attach({ name: 'attachment.txt', content: 'Hello, world!', contentType: 'text/plain' });
 *   qase.attach({ paths: '/path/to/file'});
 *   qase.attach({ paths: ['/path/to/file', '/path/to/another/file']});
 *   cy.visit('https://example.com');
 *  });
 */
qase.attach = (attach: {
  name?: string,
  paths?: string | string[],
  content?: Buffer | string,
  contentType?: string,
}) => {
  return cy.task('qaseAttach', attach).then(() => {
    //
  });
};
