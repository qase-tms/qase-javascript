# Qase JavaScript Commons

This module is an SDK for developing test reporters for Qase TMS.
It's using `qase-api-client` and `qase-api-v2-client` as API clients, and all Qase reporters are, in turn,
using this package.
You should use it if you're developing your own test reporter for a special-purpose framework.

To report results from tests using a popular framework or test runner,
don't install this module directly and
use the corresponding reporter module instead:

* [CucumberJS](https://github.com/qase-tms/qase-javascript/tree/main/qase-cucumberjs#readme)
* [Cypress](https://github.com/qase-tms/qase-javascript/tree/main/qase-cypress#readme)
* [Jest](https://github.com/qase-tms/qase-javascript/tree/main/qase-jest#readme)
* [Mocha](https://github.com/qase-tms/qase-javascript/tree/main/qase-mocha#readme)
* [Newman](https://github.com/qase-tms/qase-javascript/tree/main/qase-newman#readme)
* [Playwright](https://github.com/qase-tms/qase-javascript/tree/main/qase-playwright#readme)
* [TestCafe](https://github.com/qase-tms/qase-javascript/tree/main/qase-testcafe#readme)
* [Vitest](https://github.com/qase-tms/qase-javascript/tree/main/qase-vitest#readme)
* [WebdriverIO](https://github.com/qase-tms/qase-javascript/tree/main/qase-wdio#readme)

## Installation

```bash
npm install qase-javascript-commons
```

## Configuration

Qase JS Reporters can be configured in multiple ways:

* using a config file `qase.config.json`
* using environment variables

All configuration options are listed in the table below:

| Description                                                                                                           | Config file                | Environment variable            | Default value                           | Required | Possible values            |
|-----------------------------------------------------------------------------------------------------------------------|----------------------------|---------------------------------|-----------------------------------------|----------|----------------------------|
| **Common**                                                                                                            |                            |                                 |                                         |          |                            |
| Mode of reporter                                                                                                      | `mode`                     | `QASE_MODE`                     | `off`                                  | No       | `testops`, `testops_multi`, `report`, `off` |
| Fallback mode of reporter                                                                                             | `fallback`                 | `QASE_FALLBACK`                 | `off`                                   | No       | `testops`, `testops_multi`, `report`, `off` |
| Environment                                                                                                           | `environment`              | `QASE_ENVIRONMENT`              | undefined                              | No       | Any string                 |
| Root suite                                                                                                            | `rootSuite`                | `QASE_ROOT_SUITE`               | undefined                               | No       | Any string                 |
| Enable debug logs                                                                                                     | `debug`                    | `QASE_DEBUG`                    | `False`                                 | No       | `True`, `False`            |
| Enable capture logs from `stdout` and `stderr` (uploaded unmasked, see [Capturing Console Output](#capturing-console-output)) | `captureLogs`              | `QASE_CAPTURE_LOGS`             | `False`                                 | No       | `True`, `False`            |
| Mark a test that passed after a failed attempt as flaky (see [Flaky Tests](#flaky-tests)) | `markAsFlaky` | `QASE_MARK_AS_FLAKY` | `False` | No | `True`, `False` |
| Map test result statuses to different values (format: `fromStatus=toStatus`)                                          | `statusMapping`                     | `QASE_STATUS_MAPPING`                    | undefined                               | No       | Object mapping statuses (e.g., `{"invalid": "failed", "skipped": "passed"}`) |
| Profilers to enable, in reporters that support them (Cypress, Jest, Playwright, TestCafe, WebdriverIO)                | `profilers`                | N/A                             | `[]`                                    | No       | `["network"]`              |
| Domains the network profiler does not record                                                                          | `networkProfiler.skip_domains` | N/A                         | `[]`                                    | No       | Array of strings           |
| Record the response body of failed requests (status >= 400)                                                          | `networkProfiler.track_on_fail` | N/A                        | `true`                                  | No       | `true`, `false`            |
| **Logging configuration**                                                                                             |                            |                                 |                                         |          |                            |
| Enable/disable console output for reporter logs                                                                       | `logging.console`          | `QASE_LOGGING_CONSOLE`          | `True`                                  | No       | `True`, `False`            |
| Enable/disable file output for reporter logs                                                                          | `logging.file`             | `QASE_LOGGING_FILE`             | Same as `debug` setting                 | No       | `True`, `False`            |
| **Qase Report configuration**                                                                                         |                            |                                 |                                         |          |                            |
| Driver used for report mode                                                                                           | `report.driver`            | N/A                             | `local`                                 | No       | `local`                    |
| Path to save the report                                                                                               | `report.connection.local.path` | `QASE_REPORT_CONNECTION_PATH`   | `./build/qase-report`                   |          |                            |
| Local report format                                                                                                   | `report.connection.local.format` | `QASE_REPORT_CONNECTION_FORMAT` | `json`                                  |          | `json`, `jsonp`            |
| **Qase TestOps configuration**                                                                                        |                            |                                 |                                         |          |                            |
| Token for [API access](https://developers.qase.io/#authentication)                                                    | `testops.api.token`        | `QASE_TESTOPS_API_TOKEN`        |  undefined                              | Yes      | Any string                 |
| Qase API host. `qase.io` is the US cluster; set `eu.qase.io` if your workspace is on the EU cluster (you open Qase at `app-eu.qase.io`). Enterprise users can give a host (`example.qase.io`, resolved as `https://api-example.qase.io`) or a full base URL used verbatim (`https://qase.internal`, `http://localhost:8080`) | `testops.api.host`         | `QASE_TESTOPS_API_HOST`         | `qase.io`                               | Yes, on the EU cluster | Host name or base URL      |
| Timeout of a single API request, in seconds                                                                           | `testops.api.timeout`      | `QASE_TESTOPS_API_TIMEOUT`      | `30`                                    | No       | Any positive integer       |
| How many extra attempts a failed result upload gets                                                                   | `testops.api.retries`      | `QASE_TESTOPS_API_RETRIES`      | `3`                                     | No       | Any non-negative integer   |
| First backoff step between result upload attempts, in seconds (doubles per attempt, capped at 30s; a `Retry-After` header wins over it) | `testops.api.retryBackoff` | `QASE_TESTOPS_API_RETRY_BACKOFF` | `1`                                    | No       | Any positive number        |
| Code of your project, which you can take from the URL: `https://app.qase.io/project/DEMOTR` - `DEMOTR` is the project code | `testops.project`          | `QASE_TESTOPS_PROJECT`          |  undefined                              | Yes      | Any string                 |
| Qase test run ID                                                                                                      | `testops.run.id`           | `QASE_TESTOPS_RUN_ID`           |  undefined                              | No       | Any integer                |
| Qase test run title                                                                                                   | `testops.run.title`        | `QASE_TESTOPS_RUN_TITLE`        | `Automated run <Current date and time>` | No       | Any string                 |
| Qase test run description                                                                                             | `testops.run.description`  | `QASE_TESTOPS_RUN_DESCRIPTION`  | `<Framework name> automated run`        | No       | Any string                 |
| Qase test run complete                                                                                                | `testops.run.complete`     | `QASE_TESTOPS_RUN_COMPLETE`     | `True`                                  |          | `True`, `False`            |
| Array of tags to be added to the test run                                                                             | `testops.run.tags`         | `QASE_TESTOPS_RUN_TAGS`         | `[]`                                    | No       | Array of strings           |
| External link to associate with test run (e.g., Jira ticket)                                                          | `testops.run.externalLink` | `QASE_TESTOPS_RUN_EXTERNAL_LINK` | undefined                              | No       | JSON object with `type` (`jiraCloud` or `jiraServer`) and `link` (e.g., `PROJ-123`) |
| Add the CI build link, branch and commit to the run description, and link the run in the GitHub Actions job summary (see [CI Information](#ci-information)) | `testops.run.ciInfo` | `QASE_TESTOPS_RUN_CI_INFO` | `True` | No | `True`, `False` |
| Qase test plan ID                                                                                                     | `testops.plan.id`          | `QASE_TESTOPS_PLAN_ID`          |  undefined                              | No       | Any integer                |
| Run only the tests of the plan in `testops.plan.id` (see [Running a Test Plan](#running-a-test-plan)) | `testops.plan.filter` | `QASE_TESTOPS_PLAN_FILTER` | `False` | No | `True`, `False` |
| With `testops.plan.filter`, also run tests that have no Qase ID | `testops.plan.includeTestsWithoutId` | `QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID` | `False` | No | `True`, `False` |
| Size of batch for sending test results                                                                                | `testops.batch.size`       | `QASE_TESTOPS_BATCH_SIZE`       | `200`                                   | No       | `1`–`200`                  |
| Enable defects for failed test cases                                                                                  | `testops.defect`           | `QASE_TESTOPS_DEFECT`           | `False`                                 | No       | `True`, `False`            |
| Enable/disable attachment uploads                                                                                     | `testops.uploadAttachments`        | `QASE_TESTOPS_UPLOAD_ATTACHMENTS`       | `true`                                  | No       | `True`, `False`            |
| How many attachment batches are uploaded at the same time                                                             | `testops.attachments.concurrency`  | `QASE_TESTOPS_ATTACHMENTS_CONCURRENCY`  | `4`                                     | No       | Integer, clamped to `1`..`16` |
| Timeout of a single attachment upload request, in seconds                                                             | `testops.attachments.timeout`      | `QASE_TESTOPS_ATTACHMENTS_TIMEOUT`      | `120`                                   | No       | Any positive integer       |
| Filter test results by status (comma-separated list of statuses to exclude from reporting)                           | `testops.statusFilter`              | `QASE_TESTOPS_STATUS_FILTER`             | undefined                               | No       | Array of strings (`passed`, `failed`, `skipped`, `invalid`) |
| Configuration values to create/find in groups (format: `group1=value1,group2=value2`)                                | `testops.configurations.values`     | `QASE_TESTOPS_CONFIGURATIONS_VALUES`     | undefined                               | No       | Comma-separated key=value pairs |
| Create configuration groups if they don't exist                                                                       | `testops.configurations.createIfNotExists` | `QASE_TESTOPS_CONFIGURATIONS_CREATE_IF_NOT_EXISTS` | `false`                          | No       | `True`, `False`            |
| Enable public report link generation and display after test run completion                                            | `testops.showPublicReportLink`      | `QASE_TESTOPS_SHOW_PUBLIC_REPORT_LINK`   | `False`                                 | No       | `True`, `False`            |
| **Qase TestOps Multi-Project configuration**                                                                          |                                     |                                            |                                         |          |                            |
| Default project code for tests without explicit project mapping                                                       | `testops_multi.default_project`     | N/A (use config file)                     | First project in `projects`             | No       | Any string (must match one of `projects[].code`) |
| Array of project configurations                                                                                      | `testops_multi.projects`             | N/A (use config file)                     | `[]`                                    | Yes\*\*  | Array of objects           |
| Project code                                                                                                         | `testops_multi.projects[].code`     | N/A                                       | undefined                               | Yes\*\*  | Any string                 |
| Project-specific test run title                                                                                      | `testops_multi.projects[].run.title` | N/A                                       | Same as single-project default          | No       | Any string                 |
| Project-specific test run description                                                                               | `testops_multi.projects[].run.description` | N/A                                | Same as single-project default          | No       | Any string                 |
| Project-specific test run complete                                                                                  | `testops_multi.projects[].run.complete`    | N/A                                | Global `testops.run.complete`           | No       | `true`, `false`            |
| Project-specific test run tags                                                                                      | `testops_multi.projects[].run.tags` | N/A                                       | Global `testops.run.tags`               | No       | Array of strings           |
| Project-specific test run ID                                                                                        | `testops_multi.projects[].run.id`   | N/A                                       | Global `testops.run.id` only if the project has no `run` | No | Any integer       |
| Project-specific test plan ID                                                                                       | `testops_multi.projects[].plan.id`  | N/A                                       | undefined                               | No       | Any integer                |
| Project-specific environment                                                                                        | `testops_multi.projects[].environment`     | N/A                                | Uses global `environment` if not set     | No       | Any string                 |

\*\* Required when using `testops_multi` mode

In `testops_multi` mode the global `testops.run` settings are defaults for every project: a project's own `run` overrides only the keys it sets. The global run `id` is used only by projects that have no `run` of their own.

### Example `qase.config.json` config

```json
{
  "mode": "testops",
  "fallback": "report",
  "debug": false,
  "environment": "local",
  "captureLogs": false,
  "markAsFlaky": false,
  "statusMapping": {
    "invalid": "failed",
    "skipped": "passed"
  },
  "logging": {
    "console": true,
    "file": true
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
  "testops": {
    "api": {
      "token": "<token>",
      "host": "qase.io",
      "timeout": 30,
      "retries": 3,
      "retryBackoff": 1
    },
    "run": {
      "title": "Regress run",
      "description": "Regress run description",
      "complete": true,
      "tags": ["tag1", "tag2"],
      "externalLink": {
        "type": "jiraCloud",
        "link": "PROJ-123"
      }
    },
    "defect": false,
    "project": "<project_code>",
    "uploadAttachments": true,
    "showPublicReportLink": true,
    "statusFilter": ["passed", "skipped"],
    "batch": {
      "size": 100
    },
    "attachments": {
      "concurrency": 4,
      "timeout": 120
    },
    "configurations": {
      "values": [
        {
          "name": "group1",
          "value": "value1"
        },
        {
          "name": "group2", 
          "value": "value2"
        }
      ],
      "createIfNotExists": true
    }
  }
}
```

### Multi-Project Configuration (`testops_multi` mode)

Example `qase.config.json` for multi-project reporting:

```json
{
  "mode": "testops_multi",
  "fallback": "report",
  "debug": false,
  "environment": "local",
  "logging": {
    "console": true,
    "file": false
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
  "testops": {
    "api": {
      "token": "<token>",
      "host": "qase.io"
    },
    "batch": { "size": 100 },
    "showPublicReportLink": true
  },
  "testops_multi": {
    "default_project": "PROJ1",
    "projects": [
      {
        "code": "PROJ1",
        "run": {
          "title": "PROJ1 Multi-Project Run",
          "description": "Test run for PROJ1 project",
          "complete": true
        },
        "plan": { "id": 1 },
        "environment": "staging"
      },
      {
        "code": "PROJ2",
        "run": {
          "title": "PROJ2 Multi-Project Run",
          "description": "Test run for PROJ2 project",
          "complete": true
        },
        "environment": "production"
      }
    ]
  }
}
```

### Environment Variables Example

```bash
# Set external link for Jira Cloud
export QASE_TESTOPS_RUN_EXTERNAL_LINK='{"type":"jiraCloud","link":"PROJ-123"}'

# Set external link for Jira Server
export QASE_TESTOPS_RUN_EXTERNAL_LINK='{"type":"jiraServer","link":"PROJ-456"}'

# Filter out test results with specific statuses
export QASE_TESTOPS_STATUS_FILTER="passed,failed"

# Map test result statuses
export QASE_STATUS_MAPPING="invalid=failed,skipped=passed"

# Logging configuration
export QASE_LOGGING_CONSOLE=false  # Disable console output
export QASE_LOGGING_FILE=true      # Enable file output

# Enable public report link generation
export QASE_TESTOPS_SHOW_PUBLIC_REPORT_LINK=true
```

## CI Information

When the reporter creates the test run on a CI server, it adds the build link, branch and commit to the run description, after the configured `testops.run.description`:

```text
GitHub Actions: https://github.com/acme/shop/actions/runs/42
Branch: main
Commit: 9f1c2e7d0b3a4c5e6f708192a3b4c5d6e7f80912
```

Supported: GitHub Actions, GitLab CI, Azure Pipelines, CircleCI and Jenkins. The details come from the CI's environment variables only (no `git` commands). Outside these systems the description is left as configured, and a problem reading the details never stops the run.

On GitHub Actions the reporter also adds a link to the completed run to the job summary (`GITHUB_STEP_SUMMARY`). If the summary cannot be written, a warning is logged and the run is completed as usual.

Set `testops.run.ciInfo` to `false` (`QASE_TESTOPS_RUN_CI_INFO=false`) to turn both off. The description of an existing run (`testops.run.id`) is not changed.

## Running a Test Plan

A Qase test plan lists the cases to run. With `testops.plan.filter` on, the reporter loads the plan in `testops.plan.id` before the tests start, and only the tests linked to its cases run. The other tests are not executed and nothing is sent to Qase for them.

```json
{
  "mode": "testops",
  "testops": {
    "project": "DEMO",
    "api": { "token": "<token>" },
    "plan": { "id": 12, "filter": true }
  }
}
```

or, without changing the config file:

```bash
QASE_TESTOPS_PLAN_ID=12 QASE_TESTOPS_PLAN_FILTER=true npx playwright test
```

How tests are matched:

- A test runs when one of its Qase IDs is a case of the plan. A test linked to cases 2 and 3 runs when the plan has case 3, and its result is sent to case 3 only.
- The Qase ID must be known before the test starts: in the title (`qase(1, 'name')`), a Playwright annotation, a Gherkin tag (`@QaseID=1`) or TestCafe meta. An ID set inside the test body (`qase.id()`, `this.qaseId()`) is only known once the test has run, so such a test counts as a test without an ID.
- Tests without a Qase ID do not run. Set `testops.plan.includeTestsWithoutId` (`QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID=true`) to run them too, for example to keep a login or setup test.
- Cases of the plan that have no test are not run; in the created run they stay untested.

What else to know:

- The plan is loaded once per run and shared with worker processes. If it cannot be loaded (wrong ID, no access, network error), the run stops with an error instead of running every test.
- Loading the plan needs `testops.project` and `testops.api.token`, in any `mode`. In `testops` mode the created run is linked to the plan, as with `testops.plan.id` alone.
- A plan with no matching tests runs nothing; some frameworks report that as an error (for example "No tests match your filter").
- Not supported in `testops_multi` mode.
- Without `filter`, `testops.plan.id` only links the created run to the plan, as before.

Each framework selects tests differently, and some need a line in their config:

| Reporter | Setup | Requires |
|---|---|---|
| Playwright | none | Playwright 1.62+ |
| Vitest | none | Vitest 3.0+ |
| WebdriverIO | the Qase service: `services: [[QaseWdioService, {}]]` | |
| Mocha | `--require mocha-qase-reporter/plan` | Mocha 8+ |
| CucumberJS | `plugin: ['cucumberjs-qase-reporter/plan']` | Cucumber 12.5+ |
| Jest | none | Jest 28+ with jest-circus (the default runner) |
| Cypress | `return` the Qase plugin's result from `setupNodeEvents`, and import `cypress-qase-reporter/support` | |
| TestCafe | `filter` from `testcafe-reporter-qase/plan` in `.testcaferc.js` | |
| Newman | `npx qase-newman-plan collection.json planned.json`, then run `planned.json` | |

See each reporter's `docs/TEST_PLAN.md` for the details.

## Flaky Tests

With `markAsFlaky` (`QASE_MARK_AS_FLAKY=true`), a test that fails and then passes on a retry is marked flaky in Qase (the case's `is_flaky` field). A test that passes on its first attempt, or fails on every attempt, is not marked.

| Reporter | Retries it understands |
|---|---|
| Playwright | `retries` in the config or `test.describe.configure` (also `framework.playwright.markAsFlaky`) |
| Jest | `jest.retryTimes()`; every attempt is reported, the passing one marked flaky |
| Vitest | `retry` (`diagnostic().flaky`) |
| Mocha | `this.retries()` / `--retries`, also in `--parallel` |
| CucumberJS | `--retry` |
| WebdriverIO | Mocha/Jasmine retries (`this.retries()`, `jasmine` `retries`); with Cucumber, `cucumberOpts.retry` (WebdriverIO 9+) |
| TestCafe | quarantine mode, when the test is reported as unstable |
| Cypress | `retries` in the config or per test |

Newman has no retries. With Cucumber on WebdriverIO 9+, a retried scenario is reported once, with the steps of its last attempt.

## Capturing Console Output

With `captureLogs` (`QASE_CAPTURE_LOGS=true`), what a test writes to the console is attached to its result as `stdout.log` and `stderr.log` (`console.log` for Newman). Tests that write nothing get no attachment, and output written outside a test (module scope, `beforeAll`) is not attached.

> [!WARNING]
> Captured output is uploaded to Qase as is; it is not masked. If your tests or the application under test print secrets such as API tokens, passwords, session cookies or personal data, they end up in Qase attachments, visible to everyone with access to the project. Keep secrets out of console output, or leave `captureLogs` off. The reporter logs a reminder when `captureLogs` is on in `testops` mode.

| Reporter | What is captured | Limits |
|---|---|---|
| Playwright | `stdout` and `stderr` of the test | |
| Mocha | `stdout` and `stderr` of the test | |
| Jest | `console.*` calls of the test, including `test.concurrent` | The reporter adds its setup file to `setupFilesAfterEnv`; if the config cannot be changed, add `jest-qase-reporter/console` there yourself |
| Vitest | `console.*` calls of the test | Results are sent at the end of the run instead of as tests finish |
| CucumberJS | `stdout` and `stderr` of the scenario; output of other formatters is left out | Not captured with `--parallel` |
| WebdriverIO | `stdout` and `stderr` of the test in its worker; output of other reporters is left out | |
| TestCafe | `stdout` and `stderr` of the test; output of other reporters is left out | Not captured with `concurrency` above 1 |
| Cypress | `cy.log`, and `console.*` of the spec and of the application under test, in the browser | Not the Node.js output of the Cypress process |
| Newman | `console.*` calls of the request's scripts, one line per call with its level | |

## Multi-Project Support

The multi-project feature allows you to send test results to multiple Qase projects simultaneously, with different test case IDs for each project. This is useful when:

* You need to report the same test to different projects
* Different projects track the same functionality with different test case IDs
* You want to maintain separate test runs for different environments or teams

### How It Works

1. Configure multiple projects in the `testops_multi.projects` array
2. Each project can have its own run configuration (title, description, plan, environment)
3. Use framework-specific helpers or markers to map test cases to projects (see table below)
4. Tests without explicit project mapping are sent to `default_project` (or the first project). Results without any case ID are also sent to the default project without linking to a test case.

### Framework-Specific Documentation

For detailed framework-specific documentation on multi-project support, see:

* **[Cypress Multi-Project Guide](../qase-cypress/docs/MULTI_PROJECT.md)** — `qase.projects(mapping, it(...))`, title markers
* **[Playwright Multi-Project Guide](../qase-playwright/docs/MULTI_PROJECT.md)** — `qase.projects(mapping)`, `qase.projectsTitle()`, annotations
* **[Jest Multi-Project Guide](../qase-jest/docs/MULTI_PROJECT.md)** — `qase.projects(mapping, name)`
* **[Vitest Multi-Project Guide](../qase-vitest/docs/MULTI_PROJECT.md)** — `addQaseProjects(name, mapping)`
* **[Mocha Multi-Project Guide](../qase-mocha/docs/MULTI_PROJECT.md)** — `qase.projects(mapping, name)`
* **[WDIO Multi-Project Guide](../qase-wdio/docs/MULTI_PROJECT.md)** — `qase.projects(mapping, name)`
* **[CucumberJS Multi-Project Guide](../qase-cucumberjs/docs/MULTI_PROJECT.md)** — tags `@qaseid.PROJ(ids)` in feature files
* **[Newman](../examples/multiProject/newman/README.md)** — comments in test script
* **[TestCafe](../examples/multiProject/testcafe/README.md)** — `qase.projects(mapping).create()` in `test.meta()`

### Example Usage

For runnable examples, see the [multi-project examples directory](../examples/multiProject/).

### Configuration

Set `mode` to `testops_multi` and add a `testops_multi` section with `default_project` and `projects`:

```json
{
  "mode": "testops_multi",
  "testops": {
    "api": { "token": "<token>", "host": "qase.io" },
    "batch": { "size": 100 }
  },
  "testops_multi": {
    "default_project": "PROJ1",
    "projects": [
      {
        "code": "PROJ1",
        "run": { "title": "Project 1 Run", "complete": true },
        "plan": { "id": 1 },
        "environment": "staging"
      },
      {
        "code": "PROJ2",
        "run": { "title": "Project 2 Run", "id": 123, "complete": true },
        "environment": "production"
      }
    ]
  }
}
```

### Test case mapping

For each result you can set `testops_project_mapping` (or use the helpers on `TestResultType`):

- **`testops_project_mapping`**: `Record<string, number[]>` — project code → list of test case IDs.
- **Backward compatibility**: if `testops_project_mapping` is empty or missing, the result uses `testops_id` and is sent to `default_project` (or the first project).

### How to specify projects and IDs in tests

Use the syntax below **only when `mode` is `testops_multi`**. For single-project mode (`testops`), keep using the usual single-project syntax (e.g. `(Qase ID: 123)` or `qase(1, 'name')`).

Use the **helper methods** below so project codes and IDs are formatted correctly (same idea as `qase(id, name)` for single-project).

#### Vitest

- **Single project:** `addQaseId(name, caseIds)` → `"name (Qase ID: 1,2)"`.
- **Multi-project:** `addQaseProjects(name, mapping)` → `"name (Qase PROJ1: 1,2) (Qase PROJ2: 3)"`.

```js
import { addQaseId, addQaseProjects } from 'vitest-qase-reporter/vitest';

// Single project (legacy)
it(addQaseId('login flow', [100]), async () => { ... });

// Multi-project — use helper so title is formatted correctly
it(addQaseProjects('login flow', { PROJ1: [100], PROJ2: [200] }), async () => { ... });

// Multiple IDs per project
it(addQaseProjects('checkout', { PROJ1: [10, 11], PROJ2: [20] }), async () => { ... });
```

#### Jest

- **Single project:** `qase(caseId, name)`.
- **Multi-project:** `qase.projects(mapping, name)`.

```js
const { qase } = require('jest-qase-reporter');

// Single project
test(qase(100, 'login flow'), () => { ... });

// Multi-project
test(qase.projects({ PROJ1: [100], PROJ2: [200] }, 'login flow'), () => { ... });
```

#### Cypress

- **Single project:** `qase(caseId, test)` (mutates test title) or title string `(Qase ID: 100)`.
- **Multi-project:** `qase.projects(mapping, name)` returns the title string; use it as the first argument to `it()`.

```js
const { qase } = require('cypress-qase-reporter');

// Single project
it(qase(100, 'login flow'), () => { ... });  // if qase receives test
it('login flow (Qase ID: 100)', () => { ... });

// Multi-project — use helper
it(qase.projects({ PROJ1: [100], PROJ2: [200] }, 'login flow'), () => { ... });
```

**Tags (Cucumber/BDD):** `@qaseid.PROJ1(100) @qaseid.PROJ2(200)`.

#### Playwright

- **Single project:** `qase(caseId, name)` or `qase.id([1, 2])` in test.
- **Multi-project:** `qase.projects(mapping)` inside the test (metadata, not title).

```js
const { test } = require('@playwright/test');
const { qase } = require('playwright-qase-reporter');

// Multi-project: set mapping inside the test
test('login and checkout', async ({ page }) => {
  qase.projects({ PROJ1: [1, 2], PROJ2: [3] });
  await page.goto('/login');
  // ...
});

// Single project
test(qase(1, 'single project test'), async ({ page }) => { ... });
```

#### Mocha

- **Single project:** `qase(caseId, name)`.
- **Multi-project:** `qase.projects(mapping, name)`.

```js
const { qase } = require('mocha-qase-reporter');

it(qase(100, 'login flow'), function () { ... });
it(qase.projects({ PROJ1: [100], PROJ2: [200] }, 'login flow'), function () { ... });
```

#### WDIO (WebdriverIO)

- **Single project:** `qase(qaseId, name)`.
- **Multi-project:** `qase.projects(mapping, name)`.

```js
const { qase } = require('wdio-qase-reporter');

it(qase(1, 'should work'), async () => { ... });
it(qase.projects({ PROJ1: [100], PROJ2: [200] }, 'Login flow'), async () => { ... });
```

You can still type markers manually in the title (e.g. `(Qase PROJ1: 100) (Qase PROJ2: 200)`); the helpers avoid typos and keep the format consistent.

#### Summary

| Framework   | Single project (legacy)     | Multi-project (project: IDs in title or API)     |
|------------|-----------------------------|--------------------------------------------------|
| **Vitest** | `(Qase ID: 123)` in title   | `(Qase PROJ1: 123) (Qase PROJ2: 456)` in title   |
| **Jest**   | `(Qase ID: 123)` in title   | `(Qase PROJ1: 123) (Qase PROJ2: 456)` in title   |
| **Cypress**| `(Qase ID: 123)` or `@qaseid(123)` | `(Qase PROJ1: 123) (Qase PROJ2: 456)` or `@qaseid.PROJ1(123) @qaseid.PROJ2(456)` |
| **Playwright** | `qase(1, 'name')` or metadata | `qase.projects({ PROJ1: [1, 2], PROJ2: [3] })` in test |
| **Mocha**  | `(Qase ID: 123)` in title   | `(Qase PROJ1: 123) (Qase PROJ2: 456)` in title   |
| **WDIO**   | `(Qase ID: 123)` in title   | `(Qase PROJ1: 123) (Qase PROJ2: 456)` in title   |

- **Title format:** `(Qase PROJECT_CODE: id1,id2,...)` — space after `Qase`, project code (letters, numbers, underscores), colon, then one or more IDs separated by commas. Several projects = several such blocks in one title.
- **Cypress tags:** `@qaseid.PROJECT_CODE(id1,id2,...)`.
- **Playwright:** `qase.projects({ PROJECT_CODE: [id1, id2, ...], ... })`; project codes must match `testops_multi.projects[].code`.

Tests that do not specify any multi-project mapping are sent to `default_project` (or the first project) using their usual single-project ID, if any.
