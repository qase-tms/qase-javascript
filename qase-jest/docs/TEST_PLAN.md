# Running a Qase Test Plan

A Qase test plan lists the test cases to run. With the plan filter on, Jest runs only the tests linked to the cases of the plan. The other tests are not executed, and nothing is sent to Qase for them.

The reporter does the filtering: before Jest starts the test files, it loads the plan from Qase, and in every test file it removes the tests outside the plan before any test or hook runs.

## Setup

No change to the Jest config is needed beyond the reporter itself:

```javascript
// jest.config.js
module.exports = {
  reporters: ['default', 'jest-qase-reporter'],
};
```

Turn the filter on in `qase.config.json`:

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

or in the reporter options in `jest.config.js` (`testops.plan`), or without changing any file:

```sh
QASE_TESTOPS_PLAN_ID=12 QASE_TESTOPS_PLAN_FILTER=true npx jest
```

| Option | Environment variable | Description |
|--------|----------------------|-------------|
| `testops.plan.id` | `QASE_TESTOPS_PLAN_ID` | ID of the test plan |
| `testops.plan.filter` | `QASE_TESTOPS_PLAN_FILTER` | Run only the tests of the plan. Default: `false` |
| `testops.plan.includeTestsWithoutId` | `QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID` | Also run tests without a Qase ID. Default: `false` |

Loading the plan needs `testops.project` and `testops.api.token` in any `mode`.

## How tests are matched

A test runs when one of its Qase IDs is a case of the plan. The IDs are read from the test's own title, as the reporter reads them for results: the `qase()` helper or a literal `(Qase ID: …)` marker. Titles of `describe` blocks are not used.

```javascript
const { qase } = require('jest-qase-reporter/jest');

describe('Checkout', () => {
  test(qase(1, 'Pay by card'), () => { /* ... */ });

  test(qase([2, 3], 'Pay with a gift card'), () => { /* ... */ });

  test(qase(4, 'Pay by invoice'), () => { /* ... */ });

  test.each([
    ['EUR', 10],
    ['USD', 11],
  ])('Pay in %s (Qase ID: %i)', (currency) => { /* ... */ });
});
```

With a plan of cases 1, 3 and 10:

- `Pay by card` runs.
- `Pay with a gift card` runs, because case 3 is in the plan. Its result is sent to case 3 only.
- `Pay by invoice` does not run.
- Of the `test.each` rows, only `Pay in EUR (Qase ID: 10)` runs. For `test.each`, put the ID into the title template, as above, so every row has its own ID.

### Tests without a Qase ID

Tests without a Qase ID do not run. To run them as well, for example a test that prepares data, turn on `includeTestsWithoutId`:

```json
{
  "testops": {
    "plan": { "id": 12, "filter": true, "includeTestsWithoutId": true }
  }
}
```

or `QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID=true`. Their results are reported as usual.

### Files without planned tests

Jest fails a test file that has no tests at all, so a file without any test of the plan is not emptied: its tests are marked as skipped, and Jest shows the file as skipped. None of its tests or `beforeAll`/`afterAll` hooks run, and nothing is sent to Qase for its tests.

In a file that has planned tests, the other tests and the `describe` blocks left without tests are removed, so their hooks do not run either.

## Combining with Jest's own filtering

The plan filter and Jest's own selection both apply, so a test runs only when both select it:

- **Test files** (`npx jest path/to/dir`, `--testPathPattern`, `--shard`): Jest picks the files, the plan picks the tests in them.
- **`-t` / `--testNamePattern`**: Jest skips the planned tests that do not match the pattern, and they are reported to Qase as skipped, as they are without the plan.
- **`test.only` / `describe.only`**: applies within the file as usual. If the focused test is outside the plan, it is removed, and the other planned tests of that file are skipped, because the file still has focused tests.
- **`test.skip`**: a skipped test of the plan is reported as skipped.
- **Workers, `--runInBand`, `test.concurrent`**: the plan is loaded once in the main process and used by every worker. Concurrent tests are filtered before they start.
- **`projects`**: every project is filtered, whether it is defined inline or in its own config file.
- **Test environments**: the filter works with any `testEnvironment`, including `jsdom`, custom environments and per-file `@jest-environment` docblocks.

## Limitations

- **Jest 28 or later, with the default `jest-circus` runner.** With another runner (for example `testRunner: 'jest-jasmine2'`), each test file logs `the Qase test plan is not applied to this file` and runs all its tests; results of tests outside the plan are still not sent.
- **Only IDs in titles count.** Metadata set inside a test body (`qase.title()`, `qase.fields()` and so on) is known only after the test has run and does not select tests.
- **The reporter must be in `reporters`.** The plan is loaded by the reporter, so the filter does not work when the reporter is not part of the run.
- **Plan load failure stops the run.** If the plan cannot be loaded (wrong plan ID, no access, network error), Jest stops before running any test with an error such as `Cannot load Qase test plan 12 of project DEMO: …` and exits with code 1.
- **Empty selection.** When no test matches the plan, every file is shown as skipped and Jest exits with code 0.
- **Not supported in `testops_multi` mode.**

## Troubleshooting

**All tests run, and the reporter logs "the Qase test plan could not be applied".**
The reporter could not add its setup file to the project config. This happens when the config object is frozen, for example by a custom tool that builds the Jest config; Jest's own config loading does not do this.

**All tests run, and no message is logged.**
Check that the filter is on (`QASE_TESTOPS_PLAN_FILTER=true` or `testops.plan.filter`), that `testops.plan.id` is set, and that `jest-qase-reporter` is listed in `reporters` of the config you run.

**A test of the plan does not run.**
Check that the ID is in the test's own title (`qase(12, 'name')` or `(Qase ID: 12)`), not only in a `describe` title, and that no `-t` pattern or `.only` in the same file excludes it.

**`Your test suite must contain at least one test`.**
This error does not come from the plan filter: files without planned tests keep their tests as skipped. Check the file itself.
