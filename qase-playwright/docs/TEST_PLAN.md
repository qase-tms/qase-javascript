# Running a Qase Test Plan

A Qase test plan lists the test cases to run. With the plan filter on, the reporter loads the plan before Playwright starts the tests and leaves out every test that is not linked to one of its cases. Those tests are not executed, do not appear in Playwright's own reports (list, HTML, JSON), and nothing is sent to Qase for them.

Requires Playwright 1.62 or newer (see [Older Playwright versions](#older-playwright-versions)).

---

## Setup

Set the plan ID and turn the filter on in `qase.config.json`:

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

or in the reporter options in `playwright.config.ts`:

```typescript
import { defineConfig } from '@playwright/test';

export default defineConfig({
  reporter: [
    ['list'],
    ['playwright-qase-reporter', {
      mode: 'testops',
      testops: {
        project: 'DEMO',
        api: { token: process.env.QASE_TESTOPS_API_TOKEN },
        plan: { id: 12, filter: true },
      },
    }],
  ],
});
```

or, without changing any file:

```bash
QASE_TESTOPS_PLAN_ID=12 QASE_TESTOPS_PLAN_FILTER=true npx playwright test
```

| Option | Environment variable | Description |
|--------|----------------------|-------------|
| `testops.plan.id` | `QASE_TESTOPS_PLAN_ID` | The test plan to run |
| `testops.plan.filter` | `QASE_TESTOPS_PLAN_FILTER` | Run only the tests of the plan. Default `false`: the plan ID then only links the created run to the plan |
| `testops.plan.includeTestsWithoutId` | `QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID` | Also run tests that have no Qase ID. Default `false` |

Loading the plan needs `testops.project` and `testops.api.token` in any `mode`. In `testops` mode the created run is linked to the plan.

When the plan is applied, the reporter prints:

```text
qase: running only the tests of test plan 12 (8 cases)
qase: 14 test(s) are not in test plan 12 and will not run
```

---

## How tests are matched

A test runs when one of its Qase IDs is a case of the plan. The IDs are read before the run, from the test title and from `QaseID` annotations:

```typescript
import { test } from '@playwright/test';
import { qase } from 'playwright-qase-reporter';

// Title helper: the title becomes "Login (Qase ID: 1)"
test(qase(1, 'Login'), async ({ page }) => { /* ... */ });

// Native annotation (the type is case-insensitive)
test('Logout', {
  annotation: { type: 'QaseID', description: '2' },
}, async ({ page }) => { /* ... */ });

// Several IDs
test(qase([3, 4], 'Checkout'), async ({ page }) => { /* ... */ });
```

- When a test has both, the annotation is used and the title marker is ignored, as when results are reported.
- A test linked to several cases runs when at least one of them is in the plan, and its result is sent only to the planned cases. With a plan that has case 4 but not 3, `Checkout` above runs and is reported to case 4 only.
- Cases of the plan without a matching test are not run; in the created run they stay untested.

### IDs set inside the test body

`qase.id()` called inside a test, and annotations pushed to `testInfo.annotations` while the test runs, are only known after the test has started. The filter cannot see them, so such a test counts as a test without an ID. Use the `qase()` title helper or a `QaseID` annotation in the test details for tests that belong to a plan.

---

## Tests without a Qase ID

By default, tests without a Qase ID do not run. To run them as well (for example, smoke checks that have no case in Qase):

```bash
QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID=true QASE_TESTOPS_PLAN_ID=12 QASE_TESTOPS_PLAN_FILTER=true npx playwright test
```

### Setup and teardown projects

Playwright does not let a reporter leave out tests of setup (dependency) and teardown projects, so these tests always run, as they do with `--grep`. Their results are sent to Qase only when they are linked to a case of the plan, or have no ID and `includeTestsWithoutId` is on.

---

## Combining with Playwright's own filtering

| Playwright feature | Behavior |
|--------------------|----------|
| `--grep`, `--grep-invert`, `--project`, file arguments, `test.only` | Applied first. The plan then narrows the remaining tests further: a test runs only when it matches both |
| `--shard` | Applied after the plan, so the shards split only the planned tests. Each shard loads the plan itself; all shards must use the same plan ID |
| `workers`, `fullyParallel` | Not affected. The plan is applied once in the main process |
| `retries` | Not affected. Planned tests are retried as usual |
| Other reporters | A reporter listed before `playwright-qase-reporter` that also implements `preprocess()` sees the tests before the plan is applied |

---

## What happens when

| Situation | Result |
|-----------|--------|
| The plan cannot be loaded (wrong ID, no access, network error, no `testops.plan.id`) | The run stops before any test with the reason, for example `Error: Cannot load Qase test plan 12 of project DEMO: 404 Plan not found`, and exits with code 1. No test runs: running every test would hide that the plan was not applied |
| No test matches the plan | Playwright reports `Error: No tests found` and exits with code 1. Add `--pass-with-no-tests` to treat that as success |
| `mode` is `testops_multi` | Not supported: the run stops with an error |

### Older Playwright versions

Playwright before 1.62 does not call the `preprocess()` hook the filter relies on. The reporter then prints

```text
qase: testops.plan.filter is on, but Playwright did not call Reporter.preprocess() (it needs Playwright 1.62 or newer): the test plan is not applied and every test runs.
```

and every test runs. The results of tests outside the plan are still not sent to Qase. Update Playwright to make the filter take effect.

---

## Troubleshooting

**A test from the plan did not run.** Check that its ID is in the title (`(Qase ID: 5)`) or in a `QaseID` annotation, not set with `qase.id()` inside the test. Run with `--list` to see which tests remain after the filter.

**Tests outside the plan still run.** Check the Playwright version (`npx playwright --version`, 1.62+ is required) and look for the warning above. Make sure `testops.plan.filter` (or `QASE_TESTOPS_PLAN_FILTER=true`) is set, not only `testops.plan.id`.

**The warning appears with `npx playwright merge-reports`.** Merging reports does not run tests and does not call `preprocess()`; the warning can be ignored there.

**`Cannot run the tests of a Qase test plan: set testops.project and testops.api.token`.** The plan is loaded through the Qase API even in `report` or `off` mode, so the project and token are required whenever the filter is on.

---

## See Also

- [Usage Guide](usage.md)
- [Configuration reference](../../qase-javascript-commons/README.md#running-a-test-plan)
