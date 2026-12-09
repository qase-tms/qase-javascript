# Running a Qase Test Plan

A Qase test plan lists the cases to run. The reporter ships a TestCafe filter that loads the plan before the tests start and selects only the tests linked to its cases. The other tests do not execute and nothing is sent to Qase for them.

## Setup

1. Add the filter to `.testcaferc.js`:

```javascript
// .testcaferc.js
module.exports = {
  reporter: ['spec', 'qase'],
  filter: require('testcafe-reporter-qase/plan').filter,
};
```

The filter is a function, so it needs the JavaScript config file (`.testcaferc.js` or `.testcaferc.cjs`), not `.testcaferc.json`.

With the programmatic API, pass it to `runner.filter()`:

```javascript
const createTestCafe = require('testcafe');
const { filter } = require('testcafe-reporter-qase/plan');

const testcafe = await createTestCafe();
const failed = await testcafe.createRunner()
  .src(['tests/*.test.js'])
  .browsers('chrome:headless')
  .reporter(['spec', 'qase'])
  .filter(filter)
  .run();
await testcafe.close();
```

2. Turn the filter on in `qase.config.json`:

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
QASE_TESTOPS_PLAN_ID=12 QASE_TESTOPS_PLAN_FILTER=true npx testcafe
```

| Option | Environment variable | Description |
|--------|---------------------|-------------|
| `testops.plan.id` | `QASE_TESTOPS_PLAN_ID` | The test plan to run |
| `testops.plan.filter` | `QASE_TESTOPS_PLAN_FILTER` | Run only the tests of the plan. Default `false` |
| `testops.plan.includeTestsWithoutId` | `QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID` | Also run the tests that have no Qase ID. Default `false` |

The filter reads `qase.config.json` and `QASE_*` variables. With `testops.plan.filter` off it selects every test, so it can stay in the config permanently. To pass the options in code instead, use `createFilter(options)` from the same module.

## How tests are matched

A test runs when one of the Qase IDs in its meta is a case of the plan:

```javascript
import { qase } from 'testcafe-reporter-qase/qase';

fixture('Checkout').page('https://example.com');

test.meta(qase.id(1).create())('pays by card', async (t) => { /* ... */ });        // runs when the plan has case 1
test.meta(qase.id([2, 3]).create())('pays in two parts', async (t) => { /* ... */ }); // runs when the plan has case 2 or 3
test.meta({ QaseID: '4' })('pays by invoice', async (t) => { /* ... */ });         // plain meta works too
test('opens the cart', async (t) => { /* ... */ });                                // no ID: does not run
```

- A test linked to several cases runs when one of them is in the plan, and its result is sent only to the cases of the plan. With a plan of cases 1 and 3, `pays in two parts` is reported to case 3.
- The legacy `CID` meta is read too, as the reporter does.
- Only the test's own meta counts. A `QaseID` on the fixture (`fixture(...).meta(...)`) does not select its tests, because the reporter does not report it either.
- An ID set inside the test body is known only after the test has run, so such a test counts as a test without an ID.

## Tests without a Qase ID

Tests without a Qase ID do not run. To keep them, for example a login or setup test, set `testops.plan.includeTestsWithoutId` to `true` (`QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID=true`). Their results are sent as usual.

## Combining with TestCafe filtering

- The command-line filter flags (`-t`, `-T`, `-f`, `-F`, `--test-meta`, `--fixture-meta`) replace the `filter` of the config file. With one of them, the plan does not select tests: the tests they select run, and only the results outside the plan are dropped before they are sent to Qase. To combine your own condition with the plan, write it into the filter:

```javascript
const { filter: planFilter } = require('testcafe-reporter-qase/plan');

module.exports = {
  filter: async (testName, fixtureName, fixturePath, testMeta, fixtureMeta) =>
    testMeta.smoke === 'true' && planFilter(testName, fixtureName, fixturePath, testMeta, fixtureMeta),
};
```

- `test.only` and `fixture.only` apply before the filter: TestCafe takes the `.only` tests first, then the plan selects among them.
- Concurrency (`-c`) and several browsers work as usual: the plan is loaded once per TestCafe process.

## Limitations

- Requires TestCafe 2.0 or later (async filters). Tested with TestCafe 3.7.
- Not supported in `testops_multi` mode.
- Loading the plan needs `testops.project` and `testops.api.token`, in any `mode`. In `testops` mode the created run is linked to the plan.

## What happens when

- **The plan cannot be loaded** (wrong ID, no access, network error): TestCafe stops before running any test with `ERROR Error: Cannot load Qase test plan <id> of project <code>: <reason>` and exit code 1.
- **No test is in the plan**, or the `.only` tests are all outside it: TestCafe stops with `ERROR No tests match your filter.` and exit code 1.
- **Cases of the plan have no test**: they are not run; in the created Qase run they stay untested.

## Troubleshooting

**Tests outside the plan still run** — the run uses a command-line filter flag, which replaces the config filter (see above), or the config is `.testcaferc.json`, which cannot hold a function.

**A test of the plan does not run** — check that its `QaseID` meta is on the test, not on the fixture, and that it has the ID of a case in the plan.

**The plan filter seems ignored** — check that `testops.plan.filter` is `true` and that `QASE_TESTOPS_PLAN_FILTER` is not set to `false`. When the plan is loaded, the output has the line `qase: running only the tests of test plan <id> (<n> cases)`.
