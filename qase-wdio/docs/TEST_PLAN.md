# Running a Qase Test Plan

A Qase test plan lists the test cases to run. With the plan filter on, the Qase service loads the plan once before the workers start, and each worker runs only the tests linked to the plan's cases. The other tests do not run and nothing is sent to Qase for them.

It works with the Mocha, Jasmine and Cucumber frameworks.

---

## Setup

**1. Register the Qase service** in `wdio.conf.js`. The service selects the tests; without it the plan filter is not applied (every test runs, and only the results of the plan's tests are sent to Qase).

```javascript
const WDIOQaseReporter = require('wdio-qase-reporter').default;
const { QaseWdioService, beforeRunHook, afterRunHook } = require('wdio-qase-reporter');

exports.config = {
  reporters: [[WDIOQaseReporter, { useCucumber: false }]],
  services: [[QaseWdioService, {}]],
  onPrepare: async () => { await beforeRunHook(); },
  onComplete: async () => { await afterRunHook(); },
  // ... other options
};
```

**2. Turn the filter on and choose the plan.** In `qase.config.json`:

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
QASE_TESTOPS_PLAN_ID=12 QASE_TESTOPS_PLAN_FILTER=true npx wdio run wdio.conf.js
```

Keep these settings in `qase.config.json` or `QASE_*` environment variables, not in the reporter options: the plan is loaded in the WebdriverIO launcher, which does not see the reporter options.

| Option | Environment variable | Description |
|--------|----------------------|-------------|
| `testops.plan.id` | `QASE_TESTOPS_PLAN_ID` | The test plan. Without `filter` it only links the created run to the plan. |
| `testops.plan.filter` | `QASE_TESTOPS_PLAN_FILTER` | Run only the tests of the plan. Default `false`. |
| `testops.plan.includeTestsWithoutId` | `QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID` | Also run the tests that have no Qase ID. Default `false`. |

Loading the plan needs `testops.project` and `testops.api.token` in any `mode`, also in `report` mode.

---

## How tests are matched

A test runs when one of its Qase IDs is a case of the plan. A test linked to cases 2 and 3 runs when the plan has case 3, and its result is sent to case 3 only. IDs are compared as whole numbers: case 1 does not select case 11.

### Mocha and Jasmine

The IDs are read from the test title, so link tests with `qase()`:

```javascript
const { qase } = require('wdio-qase-reporter');

describe('Checkout', () => {
  // Runs when the plan has case 1.
  it(qase(1, 'pays by card'), async () => { /* ... */ });

  // Runs when the plan has case 2 or case 3.
  it(qase([2, 3], 'pays by invoice'), async () => { /* ... */ });
});
```

### Cucumber

The IDs are read from the scenario tags, in any of the forms the reporter supports. Tags on a `Feature` or `Rule` apply to all its scenarios.

```gherkin
Feature: Checkout

  @QaseID=1
  Scenario: Pay by card
    ...

  @QaseID=2,3
  Scenario: Pay by invoice
    ...

  @Q-4
  Scenario: Apply a coupon
    ...
```

### Tests without a Qase ID

Tests without a Qase ID do not run. To run them as well, for example a login or smoke test that has no case, set `testops.plan.includeTestsWithoutId` to `true` (`QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID=true`). Their results are sent as before, without a case ID.

An ID set inside the test body with `qase.id()` is only known once the test has run. Such a test counts as a test without an ID. Put the ID into the title (`qase()`) or a tag to select the test by the plan.

---

## Combining with WebdriverIO's own filters

The plan narrows the tests WebdriverIO would run anyway; your own filters keep working on top of it:

| Feature | With the plan filter |
|---------|----------------------|
| `mochaOpts.grep` / `fgrep` / `invert` (also `--mochaOpts.grep`) | Runs the tests that match your grep **and** belong to the plan. |
| `jasmineOpts.grep` / `invertGrep` | Same as for Mocha. Jasmine marks the tests it leaves out as pending, and WebdriverIO reporters show them as skipped. Tests outside the plan are not sent to Qase, and plan tests left out by your grep are sent as skipped, as without the plan filter. |
| `cucumberOpts.tags` | Runs the scenarios that match your tag expression **and** belong to the plan. |
| `--spec`, `--suite`, `--exclude` | Only the selected spec files are used; their plan tests run. |
| `maxInstances`, several capabilities | Supported. The plan is loaded once in the launcher and passed to every worker. A spec file without plan tests is reported as skipped. |

For Mocha and Jasmine the filter sets `grep` to a pattern that matches the plan's Qase IDs; for Cucumber it sets `tags` to an expression made of the Qase ID tags found in the worker's feature files.

---

## What else to know

- **Plan load failure.** If the plan cannot be loaded (wrong ID, no access to the project, network error), the launcher stops with `SevereServiceError: Cannot load Qase test plan 12 of project DEMO: …` before any worker starts.
- **No matching tests.** If none of the tests belongs to the plan, every spec file is reported as skipped and nothing runs.
- **Cases without tests.** Plan cases that no test is linked to are not run; in the created Qase run they stay untested.
- **Multi-project mode.** The plan filter is not supported in `testops_multi` mode.
- **Other frameworks.** For a framework other than Mocha, Jasmine or Cucumber the service prints a warning and does not filter: every test runs, and only the results of the plan's tests are sent.

---

## Troubleshooting

**All tests run.** Check that `QaseWdioService` is in `services` and that `testops.plan.filter` is `true` in `qase.config.json` or the environment (not only in the reporter options). When the plan is loaded, the launcher prints `qase: running only the tests of test plan 12 (N cases)`.

**A test of the plan does not run.** For Mocha and Jasmine its title must contain the Qase ID, for example through `qase(5, 'name')`; for Cucumber the scenario (or its feature) must carry an ID tag such as `@QaseID=5`. IDs set with `qase.id()` are not visible before the test runs.

**`testops.plan.filter is on, but no plan is set`.** Set `testops.plan.id` or `QASE_TESTOPS_PLAN_ID`.

**`Cannot run the tests of a Qase test plan: set testops.project and testops.api.token`.** The plan is read from Qase even in `report` mode, so the project and token are required.
