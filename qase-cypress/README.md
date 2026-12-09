# [Qase TestOps](https://qase.io) Cypress Reporter

[![License](https://lxgaming.github.io/badges/License-Apache%202.0-blue.svg)](https://www.apache.org/licenses/LICENSE-2.0)
[![npm downloads](https://img.shields.io/npm/dm/cypress-qase-reporter.svg)](https://www.npmjs.com/package/cypress-qase-reporter)

Qase Cypress Reporter enables seamless integration between your Cypress tests and [Qase TestOps](https://qase.io), providing automatic test result reporting, test case management, and comprehensive test analytics.

## Features

- Link automated tests to Qase test cases by ID
- Auto-create test cases from your test code
- Report test results with rich metadata (fields, attachments, steps)
- Support for parameterized tests
- Multi-project reporting support
- Flexible configuration (file, environment variables, Cypress config)
- Cucumber/Gherkin integration support
- Automatic screenshot and video attachments
- Browser name as a test parameter
- Network Profiler for automatic HTTP request capture

## Installation

```sh
npm install --save-dev cypress-qase-reporter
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

**2. Configure Cypress to use the reporter in `cypress.config.js`:**

```javascript
const { defineConfig } = require('cypress');

module.exports = defineConfig({
  reporter: 'cypress-qase-reporter',
  reporterOptions: {
    mode: 'testops',
  },
  e2e: {
    setupNodeEvents(on, config) {
      require('cypress-qase-reporter/plugin')(on, config);
      require('cypress-qase-reporter/metadata')(on);
    },
  },
});
```

**3. Add Qase ID to your test:**

```javascript
import { qase } from 'cypress-qase-reporter/mocha';

describe('Login Suite', () => {
  it(qase(1, 'User can login with valid credentials'), () => {
    cy.visit('https://example.com/login');
    cy.get('#email').type('user@example.com');
    cy.get('#password').type('password123');
    cy.get('button[type="submit"]').click();
    cy.url().should('include', '/dashboard');
  });
});
```

**4. Run your tests:**

```sh
npx cypress run
```

## Configuration

The reporter is configured via (in order of priority):

1. **Environment variables** (`QASE_*`, highest priority)
2. **Config file** (`qase.config.json`)
3. **cypress.config.js** (`reporterOptions`, lowest priority)

### Minimal Configuration

| Option | Environment Variable | Description |
|--------|---------------------|-------------|
| `mode` | `QASE_MODE` | Set to `testops` to enable reporting |
| `testops.project` | `QASE_TESTOPS_PROJECT` | Your Qase project code |
| `testops.api.token` | `QASE_TESTOPS_API_TOKEN` | Your Qase API token |
| `testops.api.host` | `QASE_TESTOPS_API_HOST` | `qase.io` (US cluster, the default) or `eu.qase.io` (EU cluster). Required if your workspace is on the EU cluster |
| `testops.plan.filter` | `QASE_TESTOPS_PLAN_FILTER` | Run only the tests of the test plan in `testops.plan.id`. See [Running a Qase Test Plan](docs/TEST_PLAN.md) |
| `testops.plan.includeTestsWithoutId` | `QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID` | With `testops.plan.filter`, also run the tests that have no Qase ID |

### Example `cypress.config.js`

```javascript
const { defineConfig } = require('cypress');

module.exports = defineConfig({
  reporter: 'cypress-qase-reporter',
  reporterOptions: {
    mode: 'testops',
    debug: false,
    testops: {
      api: {
        token: process.env.QASE_API_TOKEN,
        host: 'qase.io', // 'eu.qase.io' for the EU cluster
      },
      project: 'DEMO',
      uploadAttachments: true,
      run: {
        title: 'Cypress Automated Run',
        complete: true,
      },
      batch: {
        size: 100,
      },
    },
    framework: {
      cypress: {
        screenshotsFolder: 'cypress/screenshots',
        videosFolder: 'cypress/videos',
        browser: {
          addAsParameter: true,
          parameterName: 'browser',
        },
      },
    },
  },
  e2e: {
    setupNodeEvents(on, config) {
      require('cypress-qase-reporter/plugin')(on, config);
      require('cypress-qase-reporter/metadata')(on);
    },
  },
});
```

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
      "title": "Cypress Automated Run"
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
  },
  "framework": {
    "cypress": {
      "screenshotsFolder": "cypress/screenshots",
      "videosFolder": "cypress/videos",
      "browser": {
        "addAsParameter": true,
        "parameterName": "browser"
      }
    }
  }
}
```

### Video options

| Option | Description | Default |
|--------|-------------|---------|
| `framework.cypress.videosFolder` | Folder the reporter searches for spec videos to attach. Videos are not uploaded without it | — |
| `framework.cypress.uploadDelay` | Seconds to wait after each spec before uploading its video (0–300). The wait applies to every spec that has a video, so it adds up on long suites; lower it to speed up runs. At `0` the first video upload of a run can fail and leave the run without results, so keep at least a few seconds | `10` |

> **Full configuration reference:** See [qase-javascript-commons](../qase-javascript-commons/README.md) for all available options including logging, status mapping, execution plans, and more.

## Usage

### Link Tests with Test Cases

Associate your tests with Qase test cases using test case IDs:

**Single ID:**

```javascript
import { qase } from 'cypress-qase-reporter/mocha';

describe('Authentication', () => {
  it(qase(1, 'Login with valid credentials'), () => {
    cy.visit('/login');
    cy.get('#email').type('user@example.com');
    cy.get('button').click();
  });
});
```

**Multiple IDs:**

```javascript
describe('Authentication', () => {
  it(qase([1, 2, 3], 'Login works across multiple browsers'), () => {
    cy.visit('/login');
    cy.get('#email').type('user@example.com');
    cy.get('button').click();
  });
});
```

### Add Metadata

Enhance your tests with additional information:

```javascript
it('User can login', () => {
  qase.title('User successfully logs in with valid credentials');
  qase.fields({
    severity: 'critical',
    priority: 'high',
    layer: 'e2e',
    description: 'Tests the core login flow',
  });
  qase.suite('Authentication / Login');

  cy.visit('/login');
  cy.get('#email').type('user@example.com');
  cy.get('#password').type('password123');
  cy.get('button').click();
});
```

### Ignore Tests

Exclude specific tests from Qase reporting (test still runs, but results are not sent):

```javascript
it('Test under development', () => {
  qase.ignore();
  cy.visit('/new-feature');
  cy.get('.coming-soon').should('be.visible');
});
```

### Test Result Statuses

| Cypress Result | Qase Status |
|----------------|-------------|
| Passed | Passed |
| Failed | Failed |
| Pending | Skipped |
| Skipped | Skipped |

> For more usage examples, see the [Usage Guide](docs/usage.md).

## Running Tests

Run Cypress tests with Qase reporting:

```bash
# Run all tests
npx cypress run

# Run specific spec file
npx cypress run --spec "cypress/e2e/login.cy.js"

# Run in headed mode
npx cypress open

# Run with environment variables
QASE_MODE=testops QASE_TESTOPS_PROJECT=DEMO npx cypress run
```

## Browser as Parameter

When running tests with `--browser`, the reporter can automatically add the browser name as a test parameter. This is useful for distinguishing test results across different browsers.

**Enable in `qase.config.json`:**

```json
{
  "framework": {
    "cypress": {
      "browser": {
        "addAsParameter": true,
        "parameterName": "browser"
      }
    }
  }
}
```

| Option | Description | Default |
|--------|-------------|---------|
| `browser.addAsParameter` | Add browser name as a test parameter | `false` |
| `browser.parameterName` | Name of the parameter | `browser` |

## Network Profiler

The Network Profiler automatically captures browser-originated HTTP requests made during test execution and reports them as REQUEST-type steps in Qase TestOps.

**Additional setup:** Import the support file in your `cypress/support/e2e.ts` (or `e2e.js`):

```typescript
// cypress/support/e2e.ts
import 'cypress-qase-reporter/support';
```

The support file registers a `beforeEach` hook that installs `cy.intercept('**')` to capture all application HTTP requests. No changes to spec files are needed. It reads the profiler settings from `cypress-qase-reporter/plugin`, so register the plugin in `setupNodeEvents` as shown in [Quick Start](#quick-start).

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

> Requests to `qase.io` and Cypress internal requests (`/__cypress/`) are always excluded automatically.

## Requirements

- Node.js 22, 24 or >= 26 (the versions Cypress 16 supports)
- Cypress >= 13.0.0 < 17.0.0

## Documentation

| Guide | Description |
|-------|-------------|
| [Usage Guide](docs/usage.md) | Complete usage reference with all methods and options |
| [Cucumber Integration](docs/cucumber.md) | Gherkin/Cucumber support with preprocessors |
| [Attachments](docs/ATTACHMENTS.md) | Adding screenshots, logs, and files to test results |
| [Steps](docs/STEPS.md) | Defining test steps for detailed reporting |
| [Multi-Project Support](docs/MULTI_PROJECT.md) | Reporting to multiple Qase projects |
| [Test Plan](docs/TEST_PLAN.md) | Running only the tests of a Qase test plan |
| [Upgrade Guide](docs/UPGRADE.md) | Migration guide for breaking changes |

## Examples

See the [examples directory](../examples/) for complete working examples:

- [Single project example](../examples/single/cypress/)
- [Cucumber (badeball) example](../examples/single/cypressBadeballCucumber/)
- [Cucumber (legacy) example](../examples/single/cypressCucumber/)

## License

Apache License 2.0. See [LICENSE](LICENSE) for details.
