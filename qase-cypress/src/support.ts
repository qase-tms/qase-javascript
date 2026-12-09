/// <reference types="cypress" />

import {
  isBrowserTestPlan,
  pruneAfterDeclaration,
  pruneSuite,
  TEST_PLAN_CONFIG_KEY,
  titleMatcher,
} from './plan-support';

// Matched against the parsed host, not the raw URL: a substring check also skips
// `https://evil.test/?u=qase.io` and `https://qase.io.evil.test`.
function hostMatchesDomain(rawUrl: string, domain: string): boolean {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return false;
  }
  const normalized = domain.toLowerCase();
  const hostname = url.hostname.toLowerCase();
  return hostname === normalized
    || hostname.endsWith(`.${normalized}`)
    || url.host.toLowerCase() === normalized;
}

interface ProfilerConfig {
  enabled: boolean;
  skipDomains: string[];
  captureLogs?: boolean;
  planFilter?: boolean;
}

// Typed by hand: these members differ between the Cypress versions the reporter supports.
interface CypressGlobals {
  expose?: (name: string) => unknown;
  env?: (name: string) => unknown;
  mocha: { getRootSuite(): Parameters<typeof pruneSuite>[0] };
}
const cypressGlobals = Cypress as unknown as CypressGlobals;

// Cypress 16 hands values to the spec through `expose`; older versions through `env`.
const readConfigValue = (key: string): unknown => (typeof cypressGlobals.expose === 'function'
  ? cypressGlobals.expose(key)
  : cypressGlobals.env?.(key));

const testPlan = readConfigValue(TEST_PLAN_CONFIG_KEY);
if (isBrowserTestPlan(testPlan)) {
  const matches = titleMatcher(testPlan);
  pruneAfterDeclaration(globalThis as unknown as Record<string, unknown>, () => {
    pruneSuite(cypressGlobals.mocha.getRootSuite(), matches);
  });
}

// What the test logs in the browser: `cy.log`, and `console` of the spec and of the app.
let logs = { stdout: '', stderr: '' };
let capturingLogs = false;

const CONSOLE_STREAMS = { log: 'stdout', info: 'stdout', debug: 'stdout', warn: 'stderr', error: 'stderr' } as const;
const WRAPPED_CONSOLE = Symbol.for('qase.cypress.console');

const formatArg = (arg: unknown): string => {
  if (typeof arg === 'string') return arg;
  if (arg instanceof Error) return arg.stack ?? arg.message;
  try {
    // undefined for functions and undefined itself.
    const json = JSON.stringify(arg) as string | undefined;
    return json ?? String(arg);
  } catch {
    return String(arg);
  }
};

const recordLog = (stream: 'stdout' | 'stderr', args: unknown[]): void => {
  if (!capturingLogs) return;
  logs[stream] += `${args.map(formatArg).join(' ')}\n`;
};

const wrapConsole = (target: Console & { [WRAPPED_CONSOLE]?: boolean }): void => {
  if (target[WRAPPED_CONSOLE]) return;
  target[WRAPPED_CONSOLE] = true;
  for (const [method, stream] of Object.entries(CONSOLE_STREAMS) as [keyof typeof CONSOLE_STREAMS, 'stdout' | 'stderr'][]) {
    const original = target[method].bind(target);
    target[method] = (...args: unknown[]): void => {
      recordLog(stream, args);
      original(...args);
    };
  }
};

// The spec runs in this window; the app under test gets a new window on every visit.
wrapConsole(console);
Cypress.on('window:before:load', (win: Window & { console: Console }) => {
  wrapConsole(win.console);
});
Cypress.on('log:added', (attrs: { name?: string; message?: string }) => {
  if (attrs.name === 'log') recordLog('stdout', [attrs.message ?? '']);
});

interface RecordedRequest {
  method: string;
  url: string;
  statusCode: number;
  duration: number;
  responseBody: string | null;
  startTime: number;
}

let recorded: RecordedRequest[] = [];

beforeEach(() => {
  recorded = [];
  logs = { stdout: '', stderr: '' };
  capturingLogs = false;

  // The plugin cannot pass this through `config.env`: Cypress drops changes to the config
  // unless `setupNodeEvents` returns it, and the documented setup does not.
  cy.task<ProfilerConfig | null>('qaseProfilerConfig', null, { log: false }).then((config) => {
    capturingLogs = config?.captureLogs === true;
    if (config?.planFilter && !isBrowserTestPlan(testPlan)) {
      throw new Error(
        'Qase: testops.plan.filter is on, but the test plan did not reach the browser. '
        + "Return the plugin's result from setupNodeEvents: "
        + "`return require('cypress-qase-reporter/plugin')(on, config);`",
      );
    }
    if (!config?.enabled) {
      return;
    }

    cy.intercept('**', (req) => {
      const url: string = req.url;

      if (url.includes('/__cypress/')) {
        return;
      }

      if (['qase.io', ...config.skipDomains].some((domain) => hostMatchesDomain(url, domain))) {
        return;
      }

      const startTime = Date.now();

      req.continue((res) => {
        const statusCode: number = res.statusCode;

        let responseBody: string | null = null;
        if (statusCode >= 400) {
          const body = res.body as unknown;
          if (typeof body === 'string') {
            responseBody = body.slice(0, 10000);
          } else if (body !== null && body !== undefined) {
            try {
              responseBody = JSON.stringify(body).slice(0, 10000);
            } catch {
              responseBody = null;
            }
          }
        }

        // cy commands cannot run inside an intercept handler; the requests are sent after the test.
        recorded.push({ method: req.method, url, statusCode, duration: Date.now() - startTime, responseBody, startTime });
      });
    });
  });
});

afterEach(() => {
  capturingLogs = false;
  const captured = logs;
  logs = { stdout: '', stderr: '' };
  if (captured.stdout || captured.stderr) {
    cy.task('qaseLogs', captured, { log: false });
  }

  const requests = recorded;
  recorded = [];
  for (const request of requests) {
    cy.task('qaseNetworkRequest', request, { log: false });
  }
});
