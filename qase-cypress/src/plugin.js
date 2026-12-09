const { afterRunHook, afterSpecHook, beforeRunHook, resolveUserOptions } = require('./hooks');
const { ConfigLoader, composeOptions } = require('qase-javascript-commons');
const { configSchema } = require('./configSchema');
const { applyTestPlan, isTestPlanRequested } = require('./plan');

module.exports = function (on, config) {
  // Also carries `captureLogs` and `planFilter`, read by the support file through the same task.
  const profiler = { enabled: false, skipDomains: [], captureLogs: false, planFilter: false };
  let composed = null;
  try {
    const configLoader = new ConfigLoader(configSchema);
    const qaseConfig = configLoader.load();
    const reporterOptions = resolveUserOptions(config.reporterOptions);
    composed = composeOptions(reporterOptions, qaseConfig);
    profiler.captureLogs = composed.captureLogs === true || process.env.QASE_CAPTURE_LOGS === 'true';
    if (composed.profilers?.includes('network')) {
      profiler.enabled = true;
      profiler.skipDomains = composed.networkProfiler?.skip_domains ?? [];
    }
  } catch (e) {
    // Silent — profiler config errors must not break test runs
  }
  profiler.planFilter = isTestPlanRequested(composed);

  // Read by `cypress-qase-reporter/support` before each test.
  on('task', {
    qaseProfilerConfig() {
      return profiler;
    },
  });

  on('before:browser:launch', (browser, launchOptions) => {
    config.browser = browser;
    return launchOptions;
  });

  on('before:run', async () => {
    await beforeRunHook(config);
  });

  // Auto-register after:spec so results buffered by the browser-side Mocha reporter
  // (via ResultsManager file bridge) are flushed to Qase without the user having to
  // wire this hook manually. Previously users had to add an explicit
  // `on('after:spec', ...)` in setupNodeEvents; forgetting it produced empty runs.
  on('after:spec', async (spec) => {
    await afterSpecHook(spec, config);
  });

  on('after:run', async () => {
    await afterRunHook(config);
  });

  // The plan reaches the browser only through the config that setupNodeEvents returns, so the
  // plugin returns a promise of it, and setupNodeEvents has to return that.
  if (profiler.planFilter) {
    return applyTestPlan(config, composed ?? undefined);
  }
  return config;
};
