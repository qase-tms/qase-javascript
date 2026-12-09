/* eslint-disable */
import { describe, expect, it, beforeEach, afterEach, jest } from '@jest/globals';
import * as fs from 'fs';
import * as path from 'path';
import * as ts from 'typescript';
import { TestPlanFilter } from 'qase-javascript-commons';
import {
  excludeTestsOutsidePlan,
  staticQaseIds,
} from '../src/test-plan';
import { PlaywrightQaseReporter } from '../src/reporter';

const loadTestPlanFilter = jest.fn<(...args: unknown[]) => Promise<TestPlanFilter | undefined>>();
const reporterMock = {
  startTestRun: jest.fn(),
  isCaptureLogs: () => false,
  isMarkAsFlaky: () => false,
};

jest.mock('qase-javascript-commons', () => {
  const actual = jest.requireActual<typeof import('qase-javascript-commons')>('qase-javascript-commons');
  return {
    ...actual,
    QaseReporter: { getInstance: jest.fn(() => reporterMock) },
    loadTestPlanFilter: (...args: unknown[]) => loadTestPlanFilter(...args),
  };
});

const loaderWith = (config: unknown) => ({ load: () => config }) as any;

const makeTest = (title: string, project: string, annotations: { type: string; description?: string }[] = []) =>
  ({ title, annotations, parent: { project: () => ({ name: project }) } }) as any;

const makeParams = (tests: any[], projects: { name: string; dependencies?: string[]; teardown?: string }[]) => {
  const exclude = jest.fn();
  return {
    exclude,
    params: {
      config: { projects: projects.map((p) => ({ dependencies: [], ...p })) } as any,
      suite: { allTests: () => tests } as any,
      testRun: { exclude },
    },
  };
};

describe('staticQaseIds', () => {
  it('reads the IDs of the title marker', () => {
    expect(staticQaseIds(makeTest('login (Qase ID: 1,2)', 'p'))).toEqual([1, 2]);
  });

  it('reads QaseID annotations, case-insensitively, before the title', () => {
    const test = makeTest('login (Qase ID: 1)', 'p', [{ type: 'QaseId', description: '3, 4' }]);
    expect(staticQaseIds(test)).toEqual([3, 4]);
  });

  it('returns no IDs for a test without them', () => {
    expect(staticQaseIds(makeTest('login', 'p', [{ type: 'issue', description: '5' }]))).toEqual([]);
  });
});

describe('excludeTestsOutsidePlan', () => {
  const plan = new TestPlanFilter(5, [1, 3]);

  it('excludes the tests whose IDs are not in the plan', () => {
    const tests = [
      makeTest('a (Qase ID: 1)', 'chromium'),
      makeTest('b (Qase ID: 2)', 'chromium'),
      makeTest('c (Qase ID: 2,3)', 'chromium'),
      makeTest('d', 'chromium'),
      makeTest('e', 'chromium', [{ type: 'QaseID', description: '3' }]),
      makeTest('f (Qase ID: 11)', 'chromium'),
    ];
    const { params, exclude } = makeParams(tests, [{ name: 'chromium' }]);

    expect(excludeTestsOutsidePlan(plan, params)).toBe(3);
    expect(exclude.mock.calls.map(([t]) => (t as any).title)).toEqual(['b (Qase ID: 2)', 'd', 'f (Qase ID: 11)']);
  });

  it('keeps tests without an ID when includeTestsWithoutId is on', () => {
    const { params, exclude } = makeParams([makeTest('d', 'chromium')], [{ name: 'chromium' }]);
    excludeTestsOutsidePlan(new TestPlanFilter(5, [1], true), params);
    expect(exclude).not.toHaveBeenCalled();
  });

  it('leaves the tests of setup and teardown projects alone', () => {
    const tests = [
      makeTest('setup', 'setup'),
      makeTest('cleanup', 'cleanup'),
      makeTest('b (Qase ID: 2)', 'chromium'),
    ];
    const { params, exclude } = makeParams(tests, [
      { name: 'setup', teardown: 'cleanup' },
      { name: 'cleanup' },
      { name: 'chromium', dependencies: ['setup'] },
    ]);

    excludeTestsOutsidePlan(plan, params);
    expect(exclude.mock.calls.map(([t]) => (t as any).title)).toEqual(['b (Qase ID: 2)']);
  });
});

describe('PlaywrightQaseReporter test plan', () => {
  let warn: ReturnType<typeof jest.spyOn>;
  let log: ReturnType<typeof jest.spyOn>;

  beforeEach(() => {
    loadTestPlanFilter.mockReset();
    delete process.env['QASE_TESTOPS_PLAN_FILTER'];
    warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    warn.mockRestore();
    log.mockRestore();
  });

  const planConfig = { testops: { project: 'DEMO', plan: { id: 5, filter: true } } };

  it('loads the plan with the reporter options and excludes the other tests', async () => {
    loadTestPlanFilter.mockResolvedValue(new TestPlanFilter(5, [1]));
    const reporter = new PlaywrightQaseReporter({}, loaderWith(planConfig));
    const { params, exclude } = makeParams(
      [makeTest('a (Qase ID: 1)', 'p'), makeTest('b (Qase ID: 2)', 'p')],
      [{ name: 'p' }],
    );

    await reporter.preprocess(params);
    reporter.onBegin();

    expect(loadTestPlanFilter).toHaveBeenCalledWith(expect.objectContaining({ testops: planConfig.testops }));
    expect(exclude).toHaveBeenCalledTimes(1);
    expect(warn).not.toHaveBeenCalled();
  });

  it('excludes nothing when the filter is off', async () => {
    loadTestPlanFilter.mockResolvedValue(undefined);
    const reporter = new PlaywrightQaseReporter({}, loaderWith({}));
    const { params, exclude } = makeParams([makeTest('b (Qase ID: 2)', 'p')], [{ name: 'p' }]);

    await reporter.preprocess(params);
    expect(exclude).not.toHaveBeenCalled();
  });

  it('fails with the plan load error', async () => {
    loadTestPlanFilter.mockRejectedValue(new Error('Cannot load Qase test plan 5 of project DEMO: 404 Not found'));
    const reporter = new PlaywrightQaseReporter({}, loaderWith(planConfig));
    const { params } = makeParams([], [{ name: 'p' }]);

    await expect(reporter.preprocess(params)).rejects.toThrow('Cannot load Qase test plan 5');
  });

  it('warns when Playwright never called preprocess', () => {
    const reporter = new PlaywrightQaseReporter({}, loaderWith(planConfig));
    reporter.onBegin();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Playwright 1.62'));
  });

  it('does not warn when the filter is off', () => {
    const reporter = new PlaywrightQaseReporter({}, loaderWith({}));
    reporter.onBegin();
    expect(warn).not.toHaveBeenCalled();
  });

  // ts-jest runs with isolatedModules (no type-checking), so the type contract is checked with tsc here.
  it('still implements the Playwright Reporter interface', () => {
    // Inside the package, so '@playwright/test' resolves from the workspace node_modules.
    const dir = fs.mkdtempSync(path.join(__dirname, '.qase-pw-plan-types-'));
    const file = path.join(dir, 'contract.ts');
    const reporterModule = path.join(__dirname, '..', 'src', 'reporter').replace(/\\/g, '/');
    fs.writeFileSync(
      file,
      `import { Reporter } from '@playwright/test/reporter';\n`
      + `import { PlaywrightQaseReporter } from '${reporterModule}';\n`
      + `export const r: Reporter = new PlaywrightQaseReporter({});\n`,
    );
    try {
      const program = ts.createProgram([file], {
        strict: true,
        noEmit: true,
        skipLibCheck: true,
        target: ts.ScriptTarget.ESNext,
        module: ts.ModuleKind.CommonJS,
        esModuleInterop: true,
      });
      const messages = ts
        .getPreEmitDiagnostics(program)
        .filter((d) => d.file?.fileName === file)
        .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'));
      expect(messages).toEqual([]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
