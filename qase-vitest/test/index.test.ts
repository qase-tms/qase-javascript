/* eslint-disable */
import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { VitestQaseReporter } from '../src/index';
import VitestQaseReporterDefault from '../src/index';

const reporterMock = {
  startTestRun: jest.fn(),
  publish: jest.fn().mockResolvedValue(undefined),
  addTestResult: jest.fn().mockResolvedValue(undefined),
  isCaptureLogs: jest.fn(() => false),
  isMarkAsFlaky: jest.fn(() => false),
};

jest.mock('qase-javascript-commons', () => {
  const actual = jest.requireActual<typeof import('qase-javascript-commons')>('qase-javascript-commons');
  return {
    ...actual,
    QaseReporter: {
      getInstance: jest.fn(() => reporterMock),
    },
    composeOptions: jest.fn(() => ({})),
    determineTestStatus: jest.fn((error: unknown, originalStatus: string) => {
      if (error) return 'failed';
      if (originalStatus === 'passed') return 'passed';
      if (originalStatus === 'skipped') return 'skipped';
      return 'failed';
    }),
    ConfigLoader: jest.fn().mockImplementation(() => ({
      load: jest.fn(() => null),
    })),
  };
});

const mkTestCase = (overrides: any = {}) => ({
  name: 'Test',
  id: 'test-id',
  fullName: 'Suite > Test',
  result: jest.fn().mockReturnValue({ state: 'passed', errors: [] }),
  diagnostic: jest.fn().mockReturnValue({ duration: 100 }),
  meta: jest.fn().mockReturnValue({}),
  parent: { type: 'suite', name: 'Suite', parent: { type: 'module', moduleId: '/root/test.test.ts' } },
  module: { type: 'module', moduleId: '/root/test.test.ts' },
  project: { config: { root: '/root' } },
  ...overrides,
}) as any;

describe('VitestQaseReporter', () => {
  let reporter: VitestQaseReporter;

  beforeEach(() => {
    jest.clearAllMocks();
    reporter = new VitestQaseReporter();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('exports', () => {
    it('VitestQaseReporter is the default export', () => {
      expect(VitestQaseReporterDefault).toBe(VitestQaseReporter);
    });
  });

  describe('constructor', () => {
    it('initializes commons reporter with framework metadata', () => {
      const { QaseReporter } = require('qase-javascript-commons');
      expect(QaseReporter.getInstance).toHaveBeenCalledWith(expect.objectContaining({
        frameworkPackage: 'vitest',
        frameworkName: 'vitest',
        reporterName: 'vitest-qase-reporter',
      }));
    });

    it('accepts custom configLoader and calls load() on it', () => {
      const mockConfigLoader = { load: jest.fn().mockReturnValue({ debug: true }) };
      const composeOptionsMock = jest.requireMock('qase-javascript-commons').composeOptions;
      new VitestQaseReporter({}, mockConfigLoader as any);
      expect(mockConfigLoader.load).toHaveBeenCalled();
      expect(composeOptionsMock).toHaveBeenCalledWith({}, { debug: true });
    });

    it('passes constructor options to composeOptions', () => {
      const mockConfigLoader = { load: jest.fn().mockReturnValue(null) };
      const composeOptionsMock = jest.requireMock('qase-javascript-commons').composeOptions;
      new VitestQaseReporter({ mode: 'off' } as any, mockConfigLoader as any);
      expect(composeOptionsMock).toHaveBeenCalledWith({ mode: 'off' }, null);
    });

    it('initializes metadataAccumulator and profilerTracker', () => {
      expect((reporter as any).metadataAccumulator).toBeDefined();
      expect((reporter as any).profilerTracker).toBeDefined();
    });
  });

  describe('onTestRunStart', () => {
    it('calls commons reporter.startTestRun', () => {
      reporter.onTestRunStart?.();
      expect(reporterMock.startTestRun).toHaveBeenCalled();
    });
  });

  describe('onTestRunEnd', () => {
    it('awaits commons reporter.publish', async () => {
      await reporter.onTestRunEnd?.();
      expect(reporterMock.publish).toHaveBeenCalled();
    });
  });

  describe('onTestCaseAnnotate', () => {
    it('forwards annotations to MetadataAccumulator', () => {
      const tc = mkTestCase();
      reporter.onTestCaseAnnotate?.(tc, { message: 'Qase Title: From Annotation' } as any);
      const m = (reporter as any).metadataAccumulator.getMetadata('test-id');
      expect(m?.title).toBe('From Annotation');
    });
  });

  describe('onInit', () => {
    const mkVitest = () => ({ provide: jest.fn() });

    it('hands the network profiler options to the workers', () => {
      const composeOptionsMock = jest.requireMock('qase-javascript-commons').composeOptions;
      composeOptionsMock.mockReturnValueOnce({
        profilers: ['network'],
        networkProfiler: { skip_domains: ['example.org'], track_on_fail: true },
      });
      const vitest = mkVitest();
      new VitestQaseReporter({}).onInit?.(vitest as any);
      expect(vitest.provide).toHaveBeenCalledWith('qaseNetworkProfiler', {
        skipDomains: ['example.org'],
        trackOnFail: true,
      });
    });

    it('tells the workers the network profiler is off when not configured', () => {
      const vitest = mkVitest();
      reporter.onInit?.(vitest as any);
      expect(vitest.provide).toHaveBeenCalledWith('qaseNetworkProfiler', null);
    });
  });

  describe('onTestCaseResult', () => {
    it('forwards a built result to commons reporter.addTestResult', async () => {
      const tc = mkTestCase({ name: 'Test (Qase ID: 42)' });
      await reporter.onTestCaseResult?.(tc);
      expect(reporterMock.addTestResult).toHaveBeenCalled();
      const call = (reporterMock.addTestResult.mock.calls[0] as any[])[0];
      expect(call.testops_id).toBe(42);
      expect(call.execution.status).toBe('passed');
    });

    it('applies metadata.title from annotation', async () => {
      const tc = mkTestCase({ name: 'Test (Qase ID: 1)' });
      reporter.onTestCaseAnnotate?.(tc, { message: 'Qase Title: Override' } as any);
      await reporter.onTestCaseResult?.(tc);
      const call = (reporterMock.addTestResult.mock.calls[0] as any[])[0];
      expect(call.title).toBe('Override');
    });

    it('reports each test with the suite of its own file when files run in parallel', async () => {
      const mod = (id: string) => ({ type: 'module', moduleId: id });
      const suiteA = { type: 'suite', name: 'Suite A', parent: mod('/root/a.test.ts') };
      const suiteB = { type: 'suite', name: 'Suite B', parent: mod('/root/b.test.ts') };
      const tcA = mkTestCase({ id: 'a', name: 'test a', fullName: 'Suite A > test a', parent: suiteA, module: suiteA.parent });
      const tcB = mkTestCase({ id: 'b', name: 'test b', fullName: 'Suite B > test b', parent: suiteB, module: suiteB.parent });

      (reporter as any).onTestSuiteReady?.(suiteA);
      (reporter as any).onTestSuiteReady?.(suiteB);
      await reporter.onTestCaseResult?.(tcA);
      (reporter as any).onTestSuiteResult?.(suiteB);
      await reporter.onTestCaseResult?.(tcB);

      const suites = reporterMock.addTestResult.mock.calls.map(
        (c: any[]) => c[0].relations?.suite?.data.map((d: any) => d.title),
      );
      expect(suites).toEqual([['Suite A'], ['Suite B']]);
    });

    it('clears metadata after processing the test case', async () => {
      const tc = mkTestCase();
      reporter.onTestCaseAnnotate?.(tc, { message: 'Qase Title: x' } as any);
      await reporter.onTestCaseResult?.(tc);
      const m = (reporter as any).metadataAccumulator.getMetadata('test-id');
      expect(m).toBeUndefined();
    });

    it('appends worker profiler steps from testCase.meta()._qaseProfilerSteps', async () => {
      const profilerSteps = [{ id: 'worker-step-1' }];
      const tc = mkTestCase({
        meta: jest.fn().mockReturnValue({ _qaseProfilerSteps: JSON.stringify(profilerSteps) }),
      });
      await reporter.onTestCaseResult?.(tc);
      const call = (reporterMock.addTestResult.mock.calls[0] as any[])[0];
      expect(call.steps.length).toBeGreaterThan(0);
    });

    it('silently swallows malformed worker profiler steps JSON', async () => {
      const tc = mkTestCase({
        meta: jest.fn().mockReturnValue({ _qaseProfilerSteps: 'not-json' }),
      });
      await expect(reporter.onTestCaseResult?.(tc)).resolves.not.toThrow();
    });
  });
});

describe('VitestQaseReporter captureLogs', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const log = (taskId: string | undefined, type: 'stdout' | 'stderr', content: string) =>
    ({ taskId, type, content, time: 0, size: content.length }) as any;

  it('attaches the console output of each test, including output that arrives after the result', async () => {
    reporterMock.isCaptureLogs.mockReturnValue(true);
    const reporter = new VitestQaseReporter();
    reporter.onUserConsoleLog?.(log('a', 'stdout', 'before\n'));
    await reporter.onTestCaseResult?.(mkTestCase({ id: 'a' }));
    await reporter.onTestCaseResult?.(mkTestCase({ id: 'b' }));
    reporter.onUserConsoleLog?.(log('a', 'stderr', 'late error\n'));
    reporter.onUserConsoleLog?.(log(undefined, 'stdout', 'module scope\n'));
    expect(reporterMock.addTestResult).not.toHaveBeenCalled();

    await reporter.onTestRunEnd?.();

    const [a, b] = reporterMock.addTestResult.mock.calls.map(([r]: any) => r);
    expect(a.attachments.map((x: any) => [x.file_name, x.content])).toEqual([
      ['stdout.log', 'before\n'],
      ['stderr.log', 'late error\n'],
    ]);
    expect(b.attachments).toEqual([]);
    expect(reporterMock.publish).toHaveBeenCalled();
  });

  it('sends results right away and attaches nothing when captureLogs is off', async () => {
    reporterMock.isCaptureLogs.mockReturnValue(false);
    const reporter = new VitestQaseReporter();
    reporter.onUserConsoleLog?.(log('a', 'stdout', 'ignored\n'));
    await reporter.onTestCaseResult?.(mkTestCase({ id: 'a' }));
    expect(reporterMock.addTestResult).toHaveBeenCalledTimes(1);
    expect(reporterMock.addTestResult.mock.calls[0]![0].attachments).toEqual([]);
  });
});

describe('VitestQaseReporter ignore', () => {
  it('does not report a test that called qase.ignore()', async () => {
    jest.clearAllMocks();
    const reporter = new VitestQaseReporter();
    reporter.onTestCaseAnnotate?.(mkTestCase({ id: 'ignored' }), { message: 'Qase Ignore: true', type: 'qase-ignore' } as any);
    await reporter.onTestCaseResult?.(mkTestCase({ id: 'ignored' }));
    expect(reporterMock.addTestResult).not.toHaveBeenCalled();
  });
});
