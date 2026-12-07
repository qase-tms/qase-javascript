import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { QaseReporter } from '../src/qase';
import { Logger } from '../src/utils/logger';

describe('QaseReporter captureLogs warning', () => {
  let log: jest.SpiedFunction<Logger['log']>;

  const reset = () => {
    (QaseReporter as unknown as { instance: unknown }).instance = undefined;
    Reflect.deleteProperty(process.env, 'QASE_CAPTURE_LOGS_WARNED');
  };

  beforeEach(() => {
    reset();
    log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    log.mockRestore();
    reset();
  });

  const create = (mode: string, captureLogs: boolean) =>
    QaseReporter.getInstance({
      mode,
      fallback: 'off',
      captureLogs,
      testops: { api: { token: 'token' }, project: 'PRJ' },
      frameworkPackage: 'test',
      frameworkName: 'test',
      reporterName: 'test-reporter',
      logging: { console: false, file: false },
    } as never);

  const warnings = () =>
    log.mock.calls.filter(([message]) => message.includes('captureLogs is on')).length;

  it('warns that console output, secrets included, is uploaded to Qase', () => {
    create('testops', true);
    expect(warnings()).toBe(1);
    expect(log.mock.calls.find(([m]) => m.includes('captureLogs is on'))?.[0]).toContain('secrets');
  });

  it('warns once per run, also when another process of the run starts the reporter', () => {
    create('testops', true);
    (QaseReporter as unknown as { instance: unknown }).instance = undefined;
    create('testops', true);
    expect(warnings()).toBe(1);
  });

  it('does not warn when the logs stay in a local report', () => {
    create('report', true);
    expect(warnings()).toBe(0);
  });

  it('does not warn when captureLogs is off', () => {
    create('testops', false);
    expect(warnings()).toBe(0);
  });
});

describe('QaseReporter markAsFlaky', () => {
  afterEach(() => {
    (QaseReporter as unknown as { instance: unknown }).instance = undefined;
  });

  const create = (markAsFlaky?: boolean) =>
    QaseReporter.getInstance({
      mode: 'off',
      markAsFlaky,
      frameworkPackage: 'test',
      frameworkName: 'test',
      reporterName: 'test-reporter',
      logging: { console: false, file: false },
    } as never);

  it('is off unless enabled', () => {
    expect(create().isMarkAsFlaky()).toBe(false);
  });

  it('reports the option when enabled', () => {
    expect(create(true).isMarkAsFlaky()).toBe(true);
  });
});
