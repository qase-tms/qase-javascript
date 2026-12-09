# Running a Qase Test Plan

A Qase test plan lists the cases to run. With `testops.plan.filter` on, the reporter loads the plan before Cypress starts the specs, and only the tests linked to its cases run. The other tests are removed from the spec before the run: they do not execute, do not appear in the Cypress output, and nothing is sent to Qase for them.

## Setup

1. Return the result of the Qase plugin from `setupNodeEvents`. The plan reaches the browser through the config that `setupNodeEvents` returns, so the `return` is required:

```javascript
// cypress.config.js
const { defineConfig } = require('cypress');

module.exports = defineConfig({
  reporter: 'cypress-qase-reporter',
  e2e: {
    setupNodeEvents(on, config) {
      require('cypress-qase-reporter/metadata')(on);
      return require('cypress-qase-reporter/plugin')(on, config);
    },
  },
});
```

If your `setupNodeEvents` changes the config itself, wait for the plugin and return the config:

```javascript
async setupNodeEvents(on, config) {
  config = await require('cypress-qase-reporter/plugin')(on, config);
  // ...your own changes
  return config;
},
```

2. Import the support file, which removes the tests that are not in the plan:

```javascript
// cypress/support/e2e.js
import 'cypress-qase-reporter/support';
```

3. Turn the filter on in `qase.config.json`:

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
QASE_TESTOPS_PLAN_ID=12 QASE_TESTOPS_PLAN_FILTER=true npx cypress run
```

| Option | Environment variable | Description |
|--------|---------------------|-------------|
| `testops.plan.id` | `QASE_TESTOPS_PLAN_ID` | The test plan to run |
| `testops.plan.filter` | `QASE_TESTOPS_PLAN_FILTER` | Run only the tests of the plan. Default `false` |
| `testops.plan.includeTestsWithoutId` | `QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID` | Also run the tests that have no Qase ID. Default `false` |

## How tests are matched

A test runs when one of the Qase IDs in its title is a case of the plan. Both forms of `qase()` work:

```javascript
import { qase } from 'cypress-qase-reporter/mocha';

describe('Checkout', () => {
  it(qase(1, 'pays by card'), () => { /* ... */ });        // runs when the plan has case 1
  qase(3, it('pays by invoice', () => { /* ... */ }));     // runs when the plan has case 3
  it(qase([2, 3], 'pays in two parts'), () => { /* ... */ }); // runs when the plan has case 2 or 3
  it('opens the cart', () => { /* ... */ });               // no ID: does not run
});
```

- A test linked to several cases runs when one of them is in the plan, and its result is sent only to the cases of the plan. With a plan of cases 1 and 3, `pays in two parts` is reported to case 3.
- IDs are matched whole: a plan with case 1 does not run a test with ID 11.
- A `describe` block whose tests are all removed is removed too, with its hooks. A spec with no tests left still opens and reports 0 tests.
- The ID must be in the title. An ID set inside the test body (`qase.id()`) is known only after the test has run, so such a test counts as a test without an ID.

## Tests without a Qase ID

Tests without a Qase ID do not run. To keep them, for example a login or setup test, set `testops.plan.includeTestsWithoutId` to `true` (`QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID=true`). Their results are sent as usual.

## Combining with Cypress filtering

- `--spec` and `specPattern` choose the spec files first; the plan then selects tests inside them. Every spec in the pattern is still opened, even when the plan has none of its tests.
- `.only`: Cypress runs the `.only` tests that are in the plan. A `.only` test outside the plan is removed, and when no `.only` test is left in a spec, the spec runs all its tests of the plan.
- `.skip` tests stay skipped.
- Tag and grep plugins (such as `@cypress/grep`) apply on top of the plan: a test runs only when both select it.

## Limitations

- Tested with Cypress 15.21 and 16.2. On Cypress 16 the plan is passed through `expose`, on older versions through `env`.
- The tests must be declared when the spec file loads. Tests declared later, for example after an `await` at the top of the spec, are not removed; they run, and their results are not sent to Qase.
- Cucumber preprocessors (`@badeball/cypress-cucumber-preprocessor` and others) are not supported: the tests run, and only the results outside the plan are dropped.
- Component testing is not covered: add the support import to the component support file and the plugin to `component.setupNodeEvents` at your own risk.
- Not supported in `testops_multi` mode.
- Loading the plan needs `testops.project` and `testops.api.token`, in any `mode`. In `testops` mode the created run is linked to the plan.

## What happens when

- **The plan cannot be loaded** (wrong ID, no access, network error): `setupNodeEvents` fails with `Cannot load Qase test plan <id> of project <code>: <reason>` and Cypress does not run any spec.
- **No test of the run is in the plan**: every spec reports 0 tests, and the run passes.
- **Cases of the plan have no test**: they are not run; in the created Qase run they stay untested.

## Troubleshooting

**`Qase: testops.plan.filter is on, but the test plan did not reach the browser`** — `setupNodeEvents` does not return the plugin's result. Add `return` as shown in [Setup](#setup). Every test fails with this error until it is fixed, so a run never silently runs everything.

**Tests outside the plan still run** — the support file is not imported. Add `import 'cypress-qase-reporter/support';` to the support file of your e2e config (`supportFile`). Without it the results outside the plan are still not sent to Qase, but the tests execute.

**A test of the plan does not run** — check that its title has the `(Qase ID: N)` marker that `qase()` adds, and that the ID is not set with `qase.id()` inside the test.

**The plan filter seems ignored** — check that `testops.plan.filter` is `true` and that `QASE_TESTOPS_PLAN_FILTER` is not set to `false`. When the plan is loaded, the output has the line `qase: running only the tests of test plan <id> (<n> cases)`.
