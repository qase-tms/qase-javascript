# [Qase TestOps](https://qase.io) WebdriverIO Reporter

[![License](https://lxgaming.github.io/badges/License-Apache%202.0-blue.svg)](https://www.apache.org/licenses/LICENSE-2.0)
[![npm downloads](https://img.shields.io/npm/dm/wdio-qase-reporter.svg)](https://www.npmjs.com/package/wdio-qase-reporter)

Qase WebdriverIO Reporter enables seamless integration between your WebdriverIO (WDIO) tests and [Qase TestOps](https://qase.io), providing automatic test result reporting, test case management, and comprehensive test analytics.

## Features

- Link automated tests to Qase test cases by ID
- Auto-create test cases from your test code
- Report test results with rich metadata (fields, attachments, steps)
- Support for parameterized tests
- Multi-project reporting support
- Flexible configuration (file, environment variables, wdio.conf.js)
- Support for both Mocha/Jasmine and Cucumber test frameworks
- Network Profiler for automatic HTTP request capture

## Installation

```bash
npm install --save-dev wdio-qase-reporter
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

**2. Configure reporter in `wdio.conf.js`:**

```javascript
const WDIOQaseReporter = require('wdio-qase-reporter').default;
const { afterRunHook, beforeRunHook } = require('wdio-qase-reporter');

exports.config = {
  reporters: [[WDIOQaseReporter, {
    disableWebdriverStepsReporting: true,
    disableWebdriverScreenshotsReporting: true,
    useCucumber: false,
  }]],

  // Hooks
  onPrepare: async function() {
    await beforeRunHook();
  },
  onComplete: async function() {
    await afterRunHook();
  },

  // ... other options
};
```

Keep the Qase settings (`mode`, `testops`, `report`) in `qase.config.json` or `QASE_*` environment variables. `beforeRunHook` and `afterRunHook` run in the WebdriverIO launcher, which does not see the reporter options, and they create and complete the run that all workers share.

**3. Add Qase ID to your test:**

**For Mocha/Jasmine:**
```javascript
import { qase } from 'wdio-qase-reporter';

describe('Authentication', () => {
  it(qase(1, 'User can log in'), () => {
    expect(true).to.equal(true);
  });
});
```

**For Cucumber:**
```gherkin
Feature: User Authentication

  @QaseId=1
  Scenario: User can log in
    Given I am on the login page
    When I enter valid credentials
    Then I should see the dashboard
```

**4. Run your tests:**

```bash
QASE_MODE=testops npx wdio run wdio.conf.js
```

## Configuration

The reporter is configured via (in order of priority):

1. **`wdio.conf.js` reporter options** (WDIO-specific, highest priority)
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
      "title": "WDIO Automated Run"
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

### WDIO Reporter Options

Configure in `wdio.conf.js`:

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `disableWebdriverStepsReporting` | boolean | `false` | Disable automatic step reporting for WebDriver commands |
| `disableWebdriverScreenshotsReporting` | boolean | `false` | Disable automatic screenshot attachments |
| `useCucumber` | boolean | `false` | Enable Cucumber integration (set to `true` if using Cucumber) |

> **Full configuration reference:** See [qase-javascript-commons](https://github.com/qase-tms/qase-javascript/blob/main/qase-javascript-commons/README.md) for all available options including logging, status mapping, execution plans, and more.

## Usage

### Link Tests with Test Cases

**Mocha/Jasmine - Single ID:**
```javascript
import { qase } from 'wdio-qase-reporter';

describe('Test Suite', () => {
  it(qase(1, 'Test with single ID'), () => {
    expect(true).to.equal(true);
  });
});
```

**Mocha/Jasmine - Multiple IDs:**
```javascript
it(qase([1, 2, 3], 'Test linked to multiple cases'), () => {
  expect(true).to.equal(true);
});
```

**Cucumber - Tags:**
```gherkin
@QaseId=1
Scenario: Single test case

@QaseId=2,3,4
Scenario: Multiple test cases
```

### Add Metadata

**Mocha/Jasmine:**
```javascript
import { qase } from 'wdio-qase-reporter';

it('Test with metadata', () => {
  qase.title('Custom test title');
  qase.fields({
    'severity': 'critical',
    'priority': 'high',
    'layer': 'api',
  });
  qase.suite('Authentication\tLogin');

  expect(true).to.equal(true);
});
```

**Cucumber:**
```gherkin
@QaseId=1
@QaseTitle=Custom_test_title
@QaseSuite=Authentication\tLogin
@QaseFields={'severity':'critical'}
Scenario: Login with metadata
  Given I am on the login page
```

Gherkin tags cannot contain whitespace, so tag values use `_` instead of spaces. See the [full list of tags](https://github.com/qase-tms/qase-javascript/blob/main/qase-wdio/docs/usage.md#supported-cucumber-tags), including `@QaseIgnore`, `@QaseParameters` and `@qaseid.PROJ(ids)`.

### Add Steps

**Mocha/Jasmine:**
```javascript
import { qase } from 'wdio-qase-reporter';

it('Test with steps', async () => {
  await qase.step('Navigate to login page', async (step) => {
    await browser.url('/login');
  });

  await qase.step('Enter credentials', async (step) => {
    await step.step('Type email', async () => {
      await $('#email').setValue('user@example.com');
    });

    await step.step('Type password', async () => {
      await $('#password').setValue('password123');
    });
  });

  await qase.step('Submit form', async () => {
    await $('#login-button').click();
  });
});
```

**Cucumber:** Cucumber steps are automatically reported as Qase steps.

### Attach Files

**Mocha/Jasmine:**
```javascript
import { qase } from 'wdio-qase-reporter';

it('Test with attachments', async () => {
  const screenshot = await browser.takeScreenshot();

  qase.attach({
    name: 'screenshot.png',
    content: screenshot,
    type: 'image/png',
  });

  qase.attach({ paths: '/path/to/log.txt' });
});
```

**Cucumber:** Use step attachments or configure automatic screenshot capture.

### Ignore Tests

**Mocha/Jasmine:**
```javascript
it('Ignored test', () => {
  qase.ignore();
  expect(true).to.equal(true);
});
```

**Cucumber:** No direct support - use tags to filter tests.

### Test Result Statuses

| WDIO Result | Qase Status |
|-------------|-------------|
| passed | passed |
| failed | failed |
| skipped | skipped |

> For more usage examples, see the [Usage Guide](https://github.com/qase-tms/qase-javascript/blob/main/qase-wdio/docs/usage.md).

## Running Tests

### Basic Execution

```bash
# Run all tests
QASE_MODE=testops npx wdio run wdio.conf.js

# Run specific spec file
QASE_MODE=testops npx wdio run wdio.conf.js --spec ./tests/login.spec.js

# Run specific suite
QASE_MODE=testops npx wdio run wdio.conf.js --suite smoke
```

### Cucumber

```bash
# Run Cucumber tests
QASE_MODE=testops npx wdio run wdio.conf.js
```

### Environment Variables

```bash
# Override configuration (set QASE_TESTOPS_API_HOST to eu.qase.io on the EU cluster)
QASE_MODE=testops \
QASE_TESTOPS_PROJECT=DEMO \
QASE_TESTOPS_API_TOKEN=your_token \
QASE_TESTOPS_API_HOST=qase.io \
npx wdio run wdio.conf.js
```

### Parallel Execution

```bash
# Run with max instances
QASE_MODE=testops npx wdio run wdio.conf.js --maxInstances 5
```

## Multi-Project Support

Qase WebdriverIO Reporter supports sending test results to multiple Qase projects simultaneously using `qase.projects()`:

**Mocha/Jasmine:**
```javascript
import { qase } from 'wdio-qase-reporter';

it(qase.projects({ PROJ1: [1], PROJ2: [2] }, 'Multi-project test'), () => {
  expect(true).to.equal(true);
});
```

**Configuration:**
```json
{
  "mode": "testops",
  "testops": {
    "multiproject": {
      "enabled": true
    }
  }
}
```

For detailed information, see the [Multi-Project Support Guide](https://github.com/qase-tms/qase-javascript/blob/main/qase-wdio/docs/MULTI_PROJECT.md).

## Running a Qase Test Plan

To run only the tests linked to the cases of a Qase test plan, register `QaseWdioService` and turn the filter on in `qase.config.json` or the environment:

```javascript
// wdio.conf.js
const { QaseWdioService } = require('wdio-qase-reporter');

exports.config = {
  // ... other config
  services: [[QaseWdioService, {}]],
};
```

```bash
QASE_TESTOPS_PLAN_ID=12 QASE_TESTOPS_PLAN_FILTER=true npx wdio run wdio.conf.js
```

| Option | Environment Variable | Description |
|--------|---------------------|-------------|
| `testops.plan.filter` | `QASE_TESTOPS_PLAN_FILTER` | Run only the tests of the plan in `testops.plan.id` (default `false`) |
| `testops.plan.includeTestsWithoutId` | `QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID` | Also run tests without a Qase ID (default `false`) |

Works with Mocha, Jasmine and Cucumber. For details, see the [Test Plan Guide](https://github.com/qase-tms/qase-javascript/blob/main/qase-wdio/docs/TEST_PLAN.md).

## Network Profiler

The Network Profiler automatically captures outgoing HTTP requests made during test execution and reports them as REQUEST-type steps in Qase TestOps.

**Additional setup:** Register `QaseWdioService` in your WDIO configuration. It works with Mocha, Jasmine and Cucumber; in Cucumber the requests of a scenario are added to that scenario's result:

```javascript
// wdio.conf.js
const { QaseWdioService } = require('wdio-qase-reporter');

exports.config = {
  // ... other config
  services: [[QaseWdioService, {}]],
};
```

> Note: Network profiling works in same-process WDIO configurations (`maxInstances: 1`).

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

- Node.js >= 18
- WebdriverIO >= 8.40.0

## Documentation

| Guide | Description |
|-------|-------------|
| [Usage Guide](https://github.com/qase-tms/qase-javascript/blob/main/qase-wdio/docs/usage.md) | Complete usage reference with all methods and options |
| [Attachments](https://github.com/qase-tms/qase-javascript/blob/main/qase-wdio/docs/ATTACHMENTS.md) | Adding screenshots, logs, and files to test results |
| [Steps](https://github.com/qase-tms/qase-javascript/blob/main/qase-wdio/docs/STEPS.md) | Defining test steps for detailed reporting |
| [Multi-Project Support](https://github.com/qase-tms/qase-javascript/blob/main/qase-wdio/docs/MULTI_PROJECT.md) | Reporting to multiple Qase projects |
| [Test Plan](https://github.com/qase-tms/qase-javascript/blob/main/qase-wdio/docs/TEST_PLAN.md) | Running only the tests of a Qase test plan |
| [Upgrade Guide](https://github.com/qase-tms/qase-javascript/blob/main/qase-wdio/docs/UPGRADE.md) | Migration guide for breaking changes |
| [Configuration Reference](https://github.com/qase-tms/qase-javascript/blob/main/qase-javascript-commons/README.md) | Full configuration options |

## Examples

See the [examples directory](https://github.com/qase-tms/qase-javascript/tree/main/examples) for complete working examples:
- [Single-project example](https://github.com/qase-tms/qase-javascript/tree/main/examples/single/wdio)
- [Multi-project example](https://github.com/qase-tms/qase-javascript/tree/main/examples/multiProject/wdio)

## License

Apache License 2.0. See [LICENSE](https://github.com/qase-tms/qase-javascript/blob/main/qase-wdio/LICENSE) for details.
