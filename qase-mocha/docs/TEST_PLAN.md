# Running a Qase Test Plan

A Qase test plan lists the test cases to run. With the plan filter on, the reporter loads the plan before the tests start and Mocha runs only the tests linked to the plan's cases. The other tests do not run, are not shown by Mocha's reporters and nothing is sent to Qase for them.

---

## Setup

**1. Load the plan filter with Mocha's `--require`.** In `.mocharc.js`:

```javascript
module.exports = {
  reporter: 'mocha-qase-reporter',
  require: ['mocha-qase-reporter/plan'],
};
```

or on the command line:

```bash
npx mocha --require mocha-qase-reporter/plan
```

The module does nothing while the plan filter is off, so it can stay in the config.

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
QASE_TESTOPS_PLAN_ID=12 QASE_TESTOPS_PLAN_FILTER=true npx mocha
```

| Option | Environment variable | Description |
|--------|----------------------|-------------|
| `testops.plan.id` | `QASE_TESTOPS_PLAN_ID` | The test plan. Without `filter` it only links the created run to the plan. |
| `testops.plan.filter` | `QASE_TESTOPS_PLAN_FILTER` | Run only the tests of the plan. Default `false`. |
| `testops.plan.includeTestsWithoutId` | `QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID` | Also run the tests that have no Qase ID. Default `false`. |

Loading the plan needs `testops.project` and `testops.api.token` in any `mode`, also in `report` mode.

---

## How tests are matched

A test runs when one of its Qase IDs is a case of the plan. The IDs are read from the test title, so link tests with `qase()`:

```javascript
const { qase } = require('mocha-qase-reporter/mocha');

describe('Checkout', function () {
  // Runs when the plan has case 1.
  it(qase(1, 'pays by card'), function () { /* ... */ });

  // Runs when the plan has case 2 or case 3. If the plan has only case 3,
  // the result is sent to case 3 only.
  it(qase([2, 3], 'pays by invoice'), function () { /* ... */ });

  // A "(Qase ID: 4)" marker written by hand works the same way.
  it('applies a coupon (Qase ID: 4)', function () { /* ... */ });
});
```

IDs are compared as whole numbers: a plan with case 1 does not select `(Qase ID: 11)`.

### Tests without a Qase ID

Tests without a Qase ID do not run. To run them as well, for example a setup or smoke test that has no case, set `testops.plan.includeTestsWithoutId` to `true` (`QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID=true`). Their results are sent as before, without a case ID.

An ID set inside the test body with `this.qaseId()` is only known once the test has run. Such a test counts as a test without an ID: it does not run unless `includeTestsWithoutId` is on. Put the ID into the title with `qase()` to select the test by the plan.

Hooks (`before`, `beforeEach`, ...) run only for the suites that still have tests to run.

---

## Combining with Mocha's own filters

The plan narrows the tests Mocha would run anyway; Mocha's filters keep working on top of it:

| Mocha feature | With the plan filter |
|---------------|----------------------|
| `--grep`, `--fgrep`, `--invert` | Runs the tests that match the grep **and** belong to the plan. |
| `--spec`, file arguments | Only the given files are loaded; their plan tests run. |
| `it.only`, `describe.only` | Runs the `.only` tests that belong to the plan. If no `.only` test is in the plan, nothing runs. |
| `--retries`, `this.retries()` | Retries work as usual for the tests of the plan. |
| `--parallel` | Supported. The plan is loaded once in the main process and passed to the workers. (Mocha itself does not support `.only` in parallel mode.) |

---

## What else to know

- **Plan load failure.** If the plan cannot be loaded (wrong ID, no access to the project, network error), Mocha stops with an error such as `Cannot load Qase test plan 12 of project DEMO: 404 Not Found` and runs no tests.
- **No matching tests.** If none of the tests belongs to the plan, Mocha runs nothing and reports `0 passing`.
- **Cases without tests.** Plan cases that no test is linked to are not run; in the created Qase run they stay untested.
- **Multi-project mode.** The plan filter is not supported in `testops_multi` mode.
- **Mocha version.** Mocha 8 or newer is required. On older versions the plan filter is not applied (a warning is printed): every test runs, and only the results of the plan's tests are sent to Qase.

---

## Troubleshooting

**All tests run.** Check that `mocha-qase-reporter/plan` is in `require` (or passed with `--require`) and that `testops.plan.filter` is `true` — the reporter alone does not stop tests from running, it only leaves out the results that are not in the plan. When the plan is loaded, the reporter prints `qase: running only the tests of test plan 12 (N cases)`.

**A test of the plan does not run.** Its title must contain the Qase ID, for example through `qase(5, 'name')`. IDs set with `this.qaseId()` are not visible before the test runs.

**`testops.plan.filter is on, but no plan is set`.** Set `testops.plan.id` or `QASE_TESTOPS_PLAN_ID`.

**`Cannot run the tests of a Qase test plan: set testops.project and testops.api.token`.** The plan is read from Qase even in `report` mode, so the project and token are required.
