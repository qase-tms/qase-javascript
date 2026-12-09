# Running a Qase Test Plan

A Qase test plan lists the test cases to run. With the plan filter on, the reporter loads the plan before Vitest collects the tests and runs only the tests linked to its cases. The other tests are not executed: Vitest shows them as skipped, and nothing is sent to Qase for them.

Requires Vitest 3.0 or newer, the same as the reporter.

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

or in the reporter options in `vitest.config.ts`:

```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    reporters: [
      'default',
      ['vitest-qase-reporter', {
        mode: 'testops',
        testops: {
          project: 'DEMO',
          api: { token: process.env.QASE_TESTOPS_API_TOKEN },
          plan: { id: 12, filter: true },
        },
      }],
    ],
  },
});
```

or, without changing any file:

```bash
QASE_TESTOPS_PLAN_ID=12 QASE_TESTOPS_PLAN_FILTER=true npx vitest run
```

| Option | Environment variable | Description |
|--------|----------------------|-------------|
| `testops.plan.id` | `QASE_TESTOPS_PLAN_ID` | The test plan to run |
| `testops.plan.filter` | `QASE_TESTOPS_PLAN_FILTER` | Run only the tests of the plan. Default `false`: the plan ID then only links the created run to the plan |
| `testops.plan.includeTestsWithoutId` | `QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID` | Also run tests that have no Qase ID. Default `false` |

Loading the plan needs `testops.project` and `testops.api.token` in any `mode`. In `testops` mode the created run is linked to the plan.

---

## How tests are matched

Vitest selects tests by name, so the plan is matched against the Qase ID in the test name:

```typescript
import { describe, test } from 'vitest';
import { addQaseId } from 'vitest-qase-reporter/vitest';

describe('auth', () => {
  // The name becomes "login (Qase ID: 1)"
  test(addQaseId('login', [1]), () => { /* ... */ });

  // Several IDs
  test(addQaseId('checkout', [2, 3]), () => { /* ... */ });

  // Writing the marker by hand works too
  test('logout (Qase ID: 4)', () => { /* ... */ });
});
```

- A test linked to several cases runs when at least one of them is in the plan, and its result is sent only to the planned cases. With a plan that has case 3 but not 2, `checkout` above runs and is reported to case 3 only.
- Put the ID in the test name, not in a `describe` title: the reporter reads IDs from the test name only.
- Metadata added with `withQase()` inside the test body (title, fields, steps and so on) does not affect the selection.
- Cases of the plan without a matching test are not run; in the created run they stay untested.

---

## Tests without a Qase ID

By default, tests without a Qase ID do not run. To run them as well (for example, smoke checks that have no case in Qase):

```bash
QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID=true QASE_TESTOPS_PLAN_ID=12 QASE_TESTOPS_PLAN_FILTER=true npx vitest run
```

---

## Combining with Vitest's own filtering

The reporter adds the plan to Vitest's test name pattern, so tests outside the plan are skipped the same way `-t` skips tests.

| Vitest feature | Behavior |
|----------------|----------|
| `-t` / `--testNamePattern`, root `test.testNamePattern` | Combined with the plan: a test runs only when it matches both. A test of the plan that `-t` leaves out is reported to Qase as skipped, as with `-t` alone |
| File filters (`npx vitest run auth`), `.only`, `.skip` | Applied as usual, together with the plan |
| `testNamePattern` inside an entry of `test.projects` | Replaced by the plan pattern, the same as `-t` replaces it. Use `-t` or the root `testNamePattern` instead |
| `--shard` | Applied as usual: each shard runs the planned tests of its files. Each shard loads the plan itself; all shards must use the same plan ID |
| Pools, workers, `--no-isolate` | Not affected. The plan is loaded once in the main process |

---

## What happens when

| Situation | Result |
|-----------|--------|
| The plan cannot be loaded (wrong ID, no access, network error, no `testops.plan.id`) | Vitest stops before any test with the reason, for example `Error: Cannot load Qase test plan 12 of project DEMO: 404 Plan not found`, and exits with code 1. No test runs: running every test would hide that the plan was not applied |
| No test matches the plan | Every test is skipped and Vitest exits with code 0. Nothing is sent to Qase |
| `mode` is `testops_multi` | Not supported: the run stops with an error |
| Watch mode | The plan applies to the first run and to reruns. Changing or clearing the test name filter during watch mode (the `t` prompt or the Vitest UI) drops the plan for the following runs |

---

## Troubleshooting

**A test from the plan did not run.** Check that its name contains the ID marker (`(Qase ID: 5)`), for example through `addQaseId()`, and that the marker is in the test name rather than a `describe` title. Also check that `-t` does not leave it out.

**Tests outside the plan still run.** Make sure `testops.plan.filter` (or `QASE_TESTOPS_PLAN_FILTER=true`) is set, not only `testops.plan.id`, and that `vitest-qase-reporter` is in `reporters`.

**`Cannot run the tests of a Qase test plan: set testops.project and testops.api.token`.** The plan is loaded through the Qase API even in `report` or `off` mode, so the project and token are required whenever the filter is on.

---

## See Also

- [Usage Guide](usage.md)
- [Configuration reference](../../qase-javascript-commons/README.md#running-a-test-plan)
