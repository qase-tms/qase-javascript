/* eslint-disable */
import { expect } from '@jest/globals';

const beforeRunHookMock = jest.fn(async () => {});
const afterRunHookMock = jest.fn(async () => {});
const afterSpecHookMock = jest.fn(async () => {});

jest.mock('../src/hooks', () => ({
  beforeRunHook: beforeRunHookMock,
  afterRunHook: afterRunHookMock,
  afterSpecHook: afterSpecHookMock,
  resolveUserOptions: jest.requireActual('../src/hooks').resolveUserOptions,
}));

jest.mock('qase-javascript-commons', () => ({
  ConfigLoader: jest.fn().mockImplementation(() => ({ load: jest.fn(() => ({})) })),
  composeOptions: jest.fn(() => ({ profilers: [] })),
  loadTestPlanFilter: jest.fn(),
  isTestPlanFilterOn: jest.requireActual<typeof import('qase-javascript-commons')>('qase-javascript-commons').isTestPlanFilterOn,
}));

describe('plugin registration', () => {
  beforeEach(() => {
    jest.resetModules();
    beforeRunHookMock.mockClear();
    afterRunHookMock.mockClear();
    afterSpecHookMock.mockClear();
  });

  function loadPlugin() {
    // require fresh each test so that internal state (if any) is clean
    return require('../src/plugin.js');
  }

  it('registers an after:spec handler that calls afterSpecHook', async () => {
    const handlers: Record<string, Function> = {};
    const on = jest.fn((event: string, handler: Function) => {
      handlers[event] = handler;
    });
    const config = { reporterOptions: null, env: {} };

    const plugin = loadPlugin();
    plugin(on, config);

    expect(on).toHaveBeenCalledWith('after:spec', expect.any(Function));
    const spec = { name: 'login.cy.js', relative: 'cypress/e2e/login.cy.js' };
    await handlers['after:spec']!(spec, {});

    expect(afterSpecHookMock).toHaveBeenCalledWith(spec, config);
  });

  it('still registers before:run and after:run handlers', () => {
    const events: string[] = [];
    const on = jest.fn((event: string) => {
      events.push(event);
    });
    const plugin = loadPlugin();
    plugin(on, { reporterOptions: null, env: {} });

    expect(events).toEqual(expect.arrayContaining(['before:run', 'after:run', 'after:spec']));
  });

  it('does not throw when reporterOptions is null', () => {
    const on = jest.fn();
    const plugin = loadPlugin();
    expect(() => plugin(on, { reporterOptions: null, env: {} })).not.toThrow();
  });

  // Changes to config.env are dropped unless setupNodeEvents returns the config, so the
  // support file asks for the profiler settings through a task.
  const profilerTask = (profilers: string[], skip?: string[], captureLogs?: boolean) => {
    // Modules are reset before each test; take the mock the plugin will load.
    require('qase-javascript-commons').composeOptions.mockReturnValueOnce({ profilers, networkProfiler: { skip_domains: skip }, captureLogs });
    const tasks: Record<string, Function> = {};
    const on = jest.fn((event: string, handlers: Record<string, Function>) => {
      if (event === 'task') Object.assign(tasks, handlers);
    });
    loadPlugin()(on, { reporterOptions: null, env: {} });
    return tasks['qaseProfilerConfig']!();
  };

  it('tells the support file to profile when the network profiler is on', () => {
    expect(profilerTask(['network'], ['analytics.test'])).toEqual({ enabled: true, skipDomains: ['analytics.test'], captureLogs: false, planFilter: false });
  });

  it('tells the support file not to profile otherwise', () => {
    expect(profilerTask([])).toEqual({ enabled: false, skipDomains: [], captureLogs: false, planFilter: false });
  });

  it('tells the support file to capture logs when captureLogs is on', () => {
    expect(profilerTask([], [], true)).toEqual({ enabled: false, skipDomains: [], captureLogs: true, planFilter: false });
  });

  // With `reporter: 'cypress-qase-reporter'` Cypress passes the options unwrapped.
  it('reads the profiler settings from unwrapped reporter options', () => {
    const reporterOptions = { profilers: ['network'], testops: { project: 'P' } };
    loadPlugin()(jest.fn(), { reporterOptions, env: {} });
    const { composeOptions } = require('qase-javascript-commons');
    expect(composeOptions).toHaveBeenCalledWith(reporterOptions, expect.anything());
  });

  it('reads the profiler settings from cypress-multi-reporters options', () => {
    const inner = { profilers: ['network'] };
    loadPlugin()(jest.fn(), { reporterOptions: { reporterEnabled: 'cypress-qase-reporter', cypressQaseReporterReporterOptions: inner }, env: {} });
    const { composeOptions } = require('qase-javascript-commons');
    expect(composeOptions).toHaveBeenCalledWith(inner, expect.anything());
  });

  describe('test plan', () => {
    const { TestPlanFilter } = jest.requireActual('qase-javascript-commons');
    const planOptions = { profilers: [], testops: { plan: { id: 5, filter: true } } };

    afterEach(() => {
      delete process.env['QASE_TESTOPS_PLAN_FILTER'];
    });

    it('returns the config unchanged and synchronously when the plan filter is off', () => {
      const config = { reporterOptions: null, env: {} };
      expect(loadPlugin()(jest.fn(), config)).toBe(config);
    });

    it('hands the plan to the browser through env', async () => {
      const commons = require('qase-javascript-commons');
      commons.composeOptions.mockReturnValueOnce(planOptions);
      commons.loadTestPlanFilter.mockResolvedValueOnce(new TestPlanFilter(5, [1, 3]));
      const config = { reporterOptions: null, env: { existing: 1 } };

      const returned = await loadPlugin()(jest.fn(), config);

      expect(commons.loadTestPlanFilter).toHaveBeenCalledWith(planOptions);
      expect(returned.env.existing).toBe(1);
      expect(returned.env.qaseTestPlan).toEqual(expect.objectContaining({ planId: 5, flags: 'i' }));
    });

    it('hands the plan to the browser through expose when Cypress has it', async () => {
      const commons = require('qase-javascript-commons');
      commons.composeOptions.mockReturnValueOnce(planOptions);
      commons.loadTestPlanFilter.mockResolvedValueOnce(new TestPlanFilter(5, [1]));
      const config = { reporterOptions: null, env: {}, expose: {} };

      const returned = await loadPlugin()(jest.fn(), config);

      expect(returned.expose.qaseTestPlan.planId).toBe(5);
      expect(returned.env.qaseTestPlan).toBeUndefined();
    });

    it('tells the support file that the plan filter is on', () => {
      process.env['QASE_TESTOPS_PLAN_FILTER'] = 'true';
      const commons = require('qase-javascript-commons');
      commons.loadTestPlanFilter.mockReturnValueOnce(new Promise(() => {}));
      const tasks: Record<string, Function> = {};
      const on = jest.fn((event: string, handlers: Record<string, Function>) => {
        if (event === 'task') Object.assign(tasks, handlers);
      });
      void loadPlugin()(on, { reporterOptions: null, env: {} });
      expect(tasks['qaseProfilerConfig']!().planFilter).toBe(true);
    });

    it('fails setupNodeEvents when the plan cannot be loaded', async () => {
      const commons = require('qase-javascript-commons');
      commons.composeOptions.mockReturnValueOnce(planOptions);
      commons.loadTestPlanFilter.mockRejectedValueOnce(new Error('Cannot load Qase test plan 5'));
      await expect(loadPlugin()(jest.fn(), { reporterOptions: null, env: {} })).rejects.toThrow('Cannot load Qase test plan 5');
    });
  });
});
