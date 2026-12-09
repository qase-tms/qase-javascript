# [Qase TestOps](https://qase.io) Jest Reporter

[![License](https://lxgaming.github.io/badges/License-Apache%202.0-blue.svg)](https://www.apache.org/licenses/LICENSE-2.0)
[![npm downloads](https://img.shields.io/npm/dm/jest-qase-reporter.svg)](https://www.npmjs.com/package/jest-qase-reporter)

Qase Jest Reporter enables seamless integration between your Jest tests and [Qase TestOps](https://qase.io), providing automatic test result reporting, test case management, and comprehensive test analytics.

## Features

- Link automated tests to Qase test cases by ID
- Auto-create test cases from your test code
- Report test results with rich metadata (fields, attachments, steps)
- Support for parameterized tests
- Multi-project reporting support
- Run only the tests of a Qase test plan
- Flexible configuration (file, environment variables, Jest config)
- Network Profiler for automatic HTTP request capture

## Installation

```sh
npm install --save-dev jest-qase-reporter
```

## Quick Start

**1. Create `qase.config.json` in your project root:**

```json
{
  "mode": "testops",
  "testops": {
    "project": "YOUR_PROJECT_CODE",
    "api": {
      "token": "YOUR_API_TOKEN",
      "host": "qase.io"
    }
  }
}
```

If your workspace is on the EU cluster (you open Qase at `app-eu.qase.io`), set `host` to `eu.qase.io`. The default, `qase.io`, is the US cluster.

**2. Add Qase ID to your test:**

```javascript
const { qase } = require('jest-qase-reporter/jest');

describe('User Authentication', () => {
  test(qase(1, 'User can login with valid credentials'), () => {
    expect(true).toBe(true);
  });
});
```

**3. Run your tests:**

```sh
npx jest
```

## Configuration

The reporter is configured via (in order of priority):

1. **jest.config.js** (Jest-specific, highest priority)
2. **Environment variables** (`QASE_*`)
3. **Config file** (`qase.config.json`)

### Minimal Configuration

| Option | Environment Variable | Description |
|--------|---------------------|-------------|
| `mode` | `QASE_MODE` | Set to `testops` to enable reporting |
| `testops.project` | `QASE_TESTOPS_PROJECT` | Your Qase project code |
| `testops.api.token` | `QASE_TESTOPS_API_TOKEN` | Your Qase API token |
| `testops.api.host` | `QASE_TESTOPS_API_HOST` | `qase.io` (US cluster, the default) or `eu.qase.io` (EU cluster). Required if your workspace is on the EU cluster |

### Example `qase.config.json`

```json
{
  "mode": "testops",
  "fallback": "report",
  "testops": {
    "project": "YOUR_PROJECT_CODE",
    "api": {
      "token": "YOUR_API_TOKEN",
      "host": "qase.io"
    },
    "run": {
      "title": "Jest Automated Run"
    },
    "batch": {
      "size": 100
    }
  },
  "report": {
    "driver": "local",
    "connection": {
      "local": {
        "path": "./build/qase-report",
        "format": "json"
      }
    }
  }
}
```

### Example `jest.config.js`

```javascript
module.exports = {
  reporters: [
    'default',
    [
      'jest-qase-reporter',
      {
        mode: 'testops',
        testops: {
          api: {
            token: process.env.QASE_API_TOKEN,
            host: 'qase.io', // 'eu.qase.io' for the EU cluster
          },
          project: 'YOUR_PROJECT_CODE',
          run: {
            complete: true,
          },
        },
      },
    ],
  ],
};
```

> **Full configuration reference:** See [qase-javascript-commons](../qase-javascript-commons/README.md) for all available options including logging, status mapping, execution plans, and more.

## Usage

### Link Tests with Test Cases

Associate your tests with Qase test cases using test case IDs:

```javascript
const { qase } = require('jest-qase-reporter/jest');

describe('Test suite', () => {
  // Single test case ID
  test(qase(1, 'Test name'), () => {
    expect(true).toBe(true);
  });

  // Multiple test case IDs
  test(qase([1, 2, 3], 'Test covering multiple cases'), () => {
    expect(true).toBe(true);
  });
});
```

### Add Metadata

Enhance your tests with additional information:

```javascript
const { qase } = require('jest-qase-reporter/jest');

test(qase(1, 'Test with metadata'), () => {
  qase.title('User can successfully login');
  qase.fields({
    severity: 'critical',
    priority: 'high',
    layer: 'api',
  });
  qase.suite('Authentication / Login');

  // Test logic
  expect(true).toBe(true);
});
```

### Ignore Tests

Exclude specific tests from Qase reporting (test still runs, but results are not sent):

```javascript
const { qase } = require('jest-qase-reporter/jest');

test('This test runs but is not reported to Qase', () => {
  qase.ignore();
  expect(true).toBe(true);
});
```

### Test Result Statuses

| Jest Result | Qase Status |
|-------------|-------------|
| passed      | passed      |
| failed      | failed      |
| skipped     | skipped     |

> For more usage examples, see the [Usage Guide](docs/usage.md).

## Running Tests

```bash
# Run all tests with Qase reporting
QASE_MODE=testops npx jest

# Run specific test file
QASE_MODE=testops npx jest path/to/test.spec.js

# Run tests matching pattern
QASE_MODE=testops npx jest --testPathPattern="auth"

# Run with custom test run title
QASE_MODE=testops QASE_TESTOPS_RUN_TITLE="Nightly Regression" npx jest
```

### Parallel Execution

Since 2.8.0, `qase.*` calls work with any number of Jest workers, so `--runInBand` is not needed. All workers report into a single test run. This also covers `test.concurrent` tests, retries (`jest.retryTimes`, each attempt is reported with its own metadata) and `injectGlobals: false`.

- Calls in `beforeEach` and `afterEach` apply to the test they run for. Calls in `beforeAll` and `afterAll` are ignored, because they do not belong to a single result.
- With [Jest `projects`](https://jestjs.io/docs/configuration#projects-arraystring--projectconfig) that run the same test file, give each project its own `globals` (an empty `globals: {}` is enough). Projects without one share Jest's default object, and the reporter cannot tell them apart when they run the same file at the same time.
- The [Network Profiler](#network-profiler) still needs `--runInBand` (or `maxWorkers: 1`).

```javascript
// jest.config.js — the same tests in two environments
module.exports = {
  projects: [
    { displayName: 'node', testEnvironment: 'node', globals: {} },
    { displayName: 'dom', testEnvironment: 'jsdom', globals: {} },
  ],
  reporters: ['default', ['jest-qase-reporter', { mode: 'testops' }]],
};
```

### Running a Qase Test Plan

To run only the tests linked to the cases of a Qase test plan, turn the plan filter on. The reporter loads the plan before the tests start and removes the other tests from each file; the Jest config needs no other change.

```bash
QASE_TESTOPS_PLAN_ID=12 QASE_TESTOPS_PLAN_FILTER=true npx jest
```

| Option | Environment Variable | Description |
|--------|---------------------|-------------|
| `testops.plan.filter` | `QASE_TESTOPS_PLAN_FILTER` | Run only the tests of the plan in `testops.plan.id` |
| `testops.plan.includeTestsWithoutId` | `QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID` | Also run tests without a Qase ID |

See [Running a Qase Test Plan](docs/TEST_PLAN.md) for matching rules and limitations.

## Network Profiler

The Network Profiler automatically captures outgoing HTTP requests made during test execution and reports them as REQUEST-type steps in Qase TestOps.

The profiler records requests made in the process that runs the reporter, so run Jest with `--runInBand` (or `maxWorkers: 1`) when it is enabled. Other `qase.*` calls work with any number of workers.

**Enable in `qase.config.json`:**

```json
{
  "profilers": ["network"],
  "networkProfiler": {
    "skip_domains": ["analytics.example.com"],
    "track_on_fail": true
  }
}
```

| Option | Description | Default |
|--------|-------------|---------|
| `profilers` | Array of profilers to enable. Use `["network"]` for HTTP capture | `[]` |
| `networkProfiler.skip_domains` | Domains to exclude from profiling | `[]` |
| `networkProfiler.track_on_fail` | Capture response body for failed requests (status >= 400) | `true` |

> Requests to `qase.io` are always excluded automatically.

## Requirements

- Node.js >= 14
- Jest >= 27.0.0

> **Note:** Testing frameworks that use Jest as a test runner, such as Puppeteer, Appium, and Detox, can also be used with Jest reporter.

## Documentation

| Guide | Description |
|-------|-------------|
| [Usage Guide](docs/usage.md) | Complete usage reference with all methods and options |
| [Attachments](docs/ATTACHMENTS.md) | Adding screenshots, logs, and files to test results |
| [Steps](docs/STEPS.md) | Defining test steps for detailed reporting |
| [Multi-Project Support](docs/MULTI_PROJECT.md) | Reporting to multiple Qase projects |
| [Running a Qase Test Plan](docs/TEST_PLAN.md) | Running only the tests of a Qase test plan |
| [Upgrade Guide](docs/UPGRADE.md) | Migration guide for breaking changes |

## Examples

See the [examples directory](../examples/) for complete working examples.

## License

Apache License 2.0. See [LICENSE](LICENSE) for details.
