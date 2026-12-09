# newman-reporter-qase@2.7.0

## Added

- Run only the requests of a Qase test plan: `npx qase-newman-plan collection.json planned.json` (or `filterCollection` from `newman-reporter-qase/plan`) writes a collection with only the requests whose Qase IDs are in the plan, for `newman run`. See `docs/TEST_PLAN.md`.
- Requires `qase-javascript-commons` 2.13.0.

# newman-reporter-qase@2.6.2

## Changed

- Requires `qase-javascript-commons` 2.12.0, in step with the other reporters: text attachments that looked like base64 are no longer decoded, and runs created on CI carry the build link, branch and commit.

# newman-reporter-qase@2.6.1

## Changed

- Requires `qase-javascript-commons` 2.11.0, in step with the other reporters.

# newman-reporter-qase@2.6.0

## Added

- With `captureLogs`, the `console.*` output of a request's pre-request and test scripts is attached to its result as `console.log`, one line per call with its level (`[log]`, `[warn]`, …). Requires `qase-javascript-commons` 2.10.1.

# newman-reporter-qase@2.5.0

## Added

- Each `pm.test()` of a request is reported as a step of the request's result, with its status: passed, failed, or skipped for `pm.test.skip()`. Results had no steps.

## Fixed

- The documentation said that each `pm.test()` is reported as a separate result. A request is reported as one result; the documentation now describes this, with `pm.test()` calls as its steps.

# newman-reporter-qase@2.4.1

## Fixed

- Space-separated case IDs such as `// qase: 4 5 6` link the request to cases 4, 5 and 6. Only commas were treated as separators, so the IDs were dropped and the result was reported without a case.
- A request skipped with `pm.execution.skipRequest()` is reported as `skipped`, and a request whose pre-request or test script throws, or which fails to be sent (for example, connection refused), is reported as `invalid` with the error message. All of them were reported as `passed`.
- Parameters keep the case of their names and values from the data file: `UserName` was reported as `username`. Names in `// qase.parameters:` still match data keys regardless of case.
- Iterations of a data-driven run are reported as separate results. Parameters were not part of the result signature, so every iteration of a request was merged into one test in Qase.

## Documentation

- The status table lists the `skipped` and `invalid` cases; a troubleshooting example used a `TestOps` config key instead of `testops`; the multi-project example README named `QASE_TOKEN` instead of `QASE_TESTOPS_API_TOKEN`.

# newman-reporter-qase@2.4.0

## Added

- Attachment uploads are now parallelised and paced adaptively. `testops.attachments.concurrency` (`QASE_TESTOPS_ATTACHMENTS_CONCURRENCY`, default `4`, clamped to `1`..`16`) sets how many attachment batches are uploaded at once, and `testops.attachments.timeout` (`QASE_TESTOPS_ATTACHMENTS_TIMEOUT`, default `120` seconds) caps a single upload request. The fixed pause between batches now applies only while the API is rate limiting, so runs that never see a `429` no longer pay for it. Retries of file-backed attachments also open fresh read streams and, after a connection error, use a new connection. Bumped `qase-javascript-commons` pin to `~2.9.0`.

# newman-reporter-qase@2.3.3

## Fixed

- Qase test case IDs that are `<= 0` (e.g. `// qase: 0` in a Postman test script) are now dropped with a warning instead of being sent to the API, which previously rejected the whole batch with HTTP 400. Bumped `qase-javascript-commons` pin to `~2.7.4`.

# newman-reporter-qase@2.3.2

## Fixed

- Added `repository.directory: "qase-newman"` so npmjs.com correctly resolves relative links in the README. Bumped `qase-javascript-commons` pin to `~2.7.3`.

# newman-reporter-qase@2.3.1

## Changed

- `engines.node` raised from `>=14` to `>=18`; Node 14/16 are EOL.
- Bumped `qase-javascript-commons` pin from `~2.7.0` to `~2.7.2`.

# newman-reporter-qase@2.3.0

## Changed

- Decomposed `reporter.ts` (433 LOC) into a thin event-driven orchestrator plus 3 focused modules under `src/modules/` (`MetadataExtractor`, `IterationDataParser`, `ResultBuilder`). Public contract preserved 1:1: `NewmanQaseReporter` named export, all 3 static regexps (`qaseIdRegExp`, `qaseParamRegExp`, `qaseProjectRegExp`), all 4 static methods (`getCaseIds`, `getProjectMapping`, `getParameters`, `getParentTitles`), constructor signature, and `NewmanQaseOptionsType` re-export.
- Bumped `qase-javascript-commons` peer dependency to `~2.7.0` (sync with monorepo; no helper migrations — newman doesn't import from `qase-javascript-commons/internal`).

## Internal

- Added per-module unit tests for the three new modules (37 new tests, 55 total).

# qase-newman@2.2.0

## What's new

- Added support for multi-project support.

# qase-newman@2.1.5

## What's new

- Added support for status filter in the test run.
- Improved error handling.

# qase-newman@2.1.4

## What's new

Fixed an issue where the start and end times were not properly set in the test results. Now results correctly display the
start and end times.

# qase-newman@2.1.1

## What's new

Fixed an issue where parent suite hierarchy was not properly handled in test results. Now results correctly display the
full structure of suites.

# qase-newman@2.1.0

## What's new

- Updated to the latest minor version of the common package for improved compatibility and features.
- Fixed all ESLint warnings across the project to ensure code quality and maintainability.

# qase-newman@2.0.5

## What's new

Enhanced handling of start and end times for tests and steps, ensuring greater accuracy in reporting.

# qase-newman@2.0.4

## What's new

Resolved error when uploading results due to bad request:

```log
 Error: Error on uploading results: Bad request. Body: 
 {"message":"The execution.start time must be at least 1732623290. (and 1 more error)","errors":{"execution.start_time":["The execution.start time must be at least 1732623290."],"execution.end_time":["The execution.end time must be at least 1732623290."]}}
```

# qase-newman@2.0.3

## What's new

Added support parameters from data files in Newman on collection and folder levels.

# qase-newman@2.0.2

## What's new

Added support parameters from data files in Newman.
How to use parameters from data files in Newman, see [here](./docs/usage.md).

# qase-newman@2.0.0

## What's new

This is the first release in the 2.x series of the Newman reporter.
It brings new and more flexible configs, uploading results in parallel with running tests,
and other powerful features.

This changelog entry will be updated soon.
For more information about the new features and a guide for migration from v1, refer to the
[reporter documentation](https://github.com/qase-tms/qase-javascript/tree/main/qase-newman#readme)

# qase-newman@2.0.0-beta.2

## What's new

Add support for suites in test results.

# qase-newman@2.0.0-beta.1

## What's new

First major beta release for the version 2 series of the Qase Newman reporter.
