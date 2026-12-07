import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { QaseReporter } from '../src/qase';
import { Logger } from '../src/utils/logger';

describe('QaseReporter captureLogs support', () => {
  let log: jest.SpiedFunction<Logger['log']>;

  beforeEach(() => {
    (QaseReporter as unknown as { instance: unknown }).instance = undefined;
    log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    log.mockRestore();
    (QaseReporter as unknown as { instance: unknown }).instance = undefined;
  });

  const create = (reporterName: string, captureLogs: boolean) =>
    QaseReporter.getInstance({
      mode: 'off',
      captureLogs,
      frameworkPackage: 'test',
      frameworkName: 'test',
      reporterName,
      logging: { console: false, file: false },
    } as never);

  const warned = () =>
    log.mock.calls.some(([message]) => message.includes('captureLogs is not supported'));

  it('warns when a reporter that cannot capture logs is asked to', () => {
    create('jest-qase-reporter', true);
    expect(warned()).toBe(true);
  });

  it('does not warn for a reporter that captures logs', () => {
    create('playwright-qase-reporter', true);
    expect(warned()).toBe(false);
  });

  it('does not warn when captureLogs is off', () => {
    create('jest-qase-reporter', false);
    expect(warned()).toBe(false);
  });
});
