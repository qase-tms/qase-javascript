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
});
