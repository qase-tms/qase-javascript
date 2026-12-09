# Running a Qase Test Plan

A Qase test plan lists the cases to run. Newman runs every request of a collection and a reporter cannot change that, so the plan is applied to the collection before the run: the reporter ships a command and a function that load the plan and write a copy of the collection with only the requests linked to its cases. Newman then runs that copy.

## Setup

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

| Option | Environment variable | Description |
|--------|---------------------|-------------|
| `testops.plan.id` | `QASE_TESTOPS_PLAN_ID` | The test plan to run |
| `testops.plan.filter` | `QASE_TESTOPS_PLAN_FILTER` | Run only the requests of the plan. Default `false` |
| `testops.plan.includeTestsWithoutId` | `QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID` | Also run the requests that have no Qase ID. Default `false` |

### Newman CLI

Filter the collection, then run the filtered copy:

```bash
npx qase-newman-plan collection.json planned.json
npx newman run planned.json -r cli,qase
```

or, without changing the config file:

```bash
export QASE_TESTOPS_PLAN_ID=12 QASE_TESTOPS_PLAN_FILTER=true
npx qase-newman-plan collection.json planned.json && npx newman run planned.json -r cli,qase
```

`qase-newman-plan` prints how many requests it kept (`qase: wrote planned.json with 3 of 8 requests`). With `testops.plan.filter` off it writes the collection unchanged, so the same script works for runs without a plan.

### Programmatic

```javascript
const newman = require('newman');
const { filterCollection } = require('newman-reporter-qase/plan');

const collection = await filterCollection('./collection.json');
newman.run({ collection, reporters: ['cli', 'qase'] }, (err) => {
  if (err) throw err;
});
```

`filterCollection` takes a file path, the collection JSON or a `postman-collection` `Collection`, and returns the filtered collection JSON. It reads `qase.config.json` and `QASE_*` variables; pass the options as the second argument to set them in code. The plan is loaded once per process, so the reporter in the same process does not load it again.

## How requests are matched

A request runs when one of the Qase IDs in its own test script is a case of the plan:

```javascript
// Tests tab of the "Create user" request
// qase: 1
pm.test('status is 201', () => pm.response.to.have.status(201));
```

```javascript
// Tests tab of the "Update user" request
// qase: 2, 3
pm.test('status is 200', () => pm.response.to.have.status(200));
```

- A request linked to several cases runs when one of them is in the plan, and its result is sent only to the cases of the plan. With a plan of cases 1 and 3, "Update user" runs and is reported to case 3.
- Only the request's own test script counts, as for reporting: an ID in a folder or collection script does not select requests.
- Folders keep their scripts and settings. A folder with no request left is removed.

## Requests without a Qase ID

Requests without a Qase ID are removed. This also removes setup requests, such as a login request that stores a token for the requests after it, and the requests that depend on it then fail. To keep them, either:

- set `testops.plan.includeTestsWithoutId` to `true` (`QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID=true`), which keeps every request without an ID; or
- move the setup into a collection or folder pre-request script, which is kept.

## Combining with Newman options

- `--folder` works on the filtered copy. If the plan has no request of that folder, the folder is removed and Newman reports that it cannot find it.
- `-n` (iterations) and `-d` (data files) work as usual.
- Running the original collection with the `qase` reporter and the plan filter on runs every request, but sends only the results of the plan to Qase.

## Limitations

- Collections in the Postman v2.0 / v2.1 format. A collection URL is not read: download it first.
- IDs set in a pre-request script or built at run time are not read.
- Not supported in `testops_multi` mode.
- Loading the plan needs `testops.project` and `testops.api.token`, in any `mode`. In `testops` mode the created run is linked to the plan.

## What happens when

- **The plan cannot be loaded** (wrong ID, no access, network error): `qase-newman-plan` prints `qase: Cannot load Qase test plan <id> of project <code>: <reason>`, writes no file and exits with code 1, so `&& newman run` does not start. `filterCollection` rejects with the same error.
- **No request is in the plan**: the filtered collection has no requests and Newman runs nothing.
- **Cases of the plan have no request**: they are not run; in the created Qase run they stay untested.

## Troubleshooting

**Requests after login fail with 401** — the login request has no Qase ID and was removed. See [Requests without a Qase ID](#requests-without-a-qase-id).

**A request of the plan is missing** — check that the `// qase: N` comment is in the request's Tests script, not in Pre-request or in the folder.

**The collection is not filtered** — check that `testops.plan.filter` is `true` and that `QASE_TESTOPS_PLAN_FILTER` is not set to `false`. When the plan is loaded, the output has the line `qase: running only the tests of test plan <id> (<n> cases)`.
