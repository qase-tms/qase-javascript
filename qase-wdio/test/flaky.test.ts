/* eslint-disable */
import { describe, expect, it, jest } from '@jest/globals';

const upstream = {
  isCaptureLogs: jest.fn(() => false),
  isMarkAsFlaky: jest.fn(() => true),
  addTestResult: jest.fn(async () => undefined),
};

jest.mock('qase-javascript-commons', () => {
  const actual = jest.requireActual<typeof import('qase-javascript-commons')>('qase-javascript-commons');
  return {
    ...actual,
    QaseReporter: { getInstance: jest.fn(() => upstream) },
    ConfigLoader: jest.fn().mockImplementation(() => ({ load: () => ({}) })),
  };
});

import WDIOQaseReporter from '../src/reporter';

describe('WDIOQaseReporter markAsFlaky', () => {
  const run = async (retries: number, markAsFlaky = true) => {
    upstream.isMarkAsFlaky.mockReturnValue(markAsFlaky);
    const reporter = new (WDIOQaseReporter as any)({ stdout: true, writeStream: { write: () => true } });
    const fields: Record<string, string>[] = [];
    (reporter as any).finalizer.finalize = jest.fn(async () => {
      fields.push({ ...(reporter as any).storage.getCurrentTest().fields });
    });
    reporter.onTestStart({ title: 't', cid: '0-0', start: new Date() });
    await reporter.onTestPass({ title: 't', retries });
    return fields[0];
  };

  it('marks a test that passed on a retry as flaky', async () => {
    expect(await run(1)).toEqual({ is_flaky: 'true' });
  });

  it('does not mark a test that passed first time, or when markAsFlaky is off', async () => {
    expect(await run(0)).toEqual({});
    expect(await run(2, false)).toEqual({});
  });

  describe('with useCucumber', () => {
    const scenario = { uid: 's1', title: 'scenario', cid: '0-0', type: 'scenario', tags: [], hooks: [], tests: [] as any[] };
    const step = (title: string, state: string) => ({ title, state, errors: [] });

    const runScenario = async (retried: boolean, markAsFlaky = true) => {
      upstream.isMarkAsFlaky.mockReturnValue(markAsFlaky);
      const reporter = new (WDIOQaseReporter as any)({ stdout: true, writeStream: { write: () => true }, useCucumber: true });
      let finished: any;
      (reporter as any).finalizer.finalize = jest.fn(async () => {
        finished = (reporter as any).storage.getCurrentTest();
      });

      reporter.onSuiteStart({ ...scenario });
      reporter.onTestStart(step('first try', 'passed'));
      if (retried) {
        reporter.onTestFail(step('first try', 'failed'));
        reporter.onSuiteRetry({ ...scenario });
        reporter.onTestStart(step('second try', 'passed'));
        await reporter.onTestPass(step('second try', 'passed'));
      } else {
        await reporter.onTestPass(step('first try', 'passed'));
      }
      await reporter.onSuiteEnd({ ...scenario, tests: [step(retried ? 'second try' : 'first try', 'passed')] });
      return { finished };
    };

    it('drops the failed attempt and marks a scenario that passed on a retry as flaky', async () => {
      const { finished } = await runScenario(true);
      expect(finished.fields).toEqual({ is_flaky: 'true' });
      expect(finished.steps.map((s: any) => s.data.action)).toEqual(['second try']);
    });

    it('does not mark a scenario that was not retried, or when markAsFlaky is off', async () => {
      expect((await runScenario(false)).finished.fields).toEqual({});
      expect((await runScenario(true, false)).finished.fields).toEqual({});
    });
  });
});
