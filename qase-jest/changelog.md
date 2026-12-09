# jest-qase-reporter@2.11.0

## Added

- Run only the tests of a Qase test plan: with `testops.plan.filter` (`QASE_TESTOPS_PLAN_FILTER=true`) and `testops.plan.id`, tests whose Qase IDs are not in the plan are removed before they run, and nothing is sent for them. No change to the Jest config is needed. See `docs/TEST_PLAN.md`.
- Requires `qase-javascript-commons` 2.13.0.

# jest-qase-reporter@2.10.1

## Changed

- Requires `qase-javascript-commons` 2.12.0, in step with the other reporters: text attachments that looked like base64 are no longer decoded, and runs created on CI carry the build link, branch and commit.

# jest-qase-reporter@2.10.0

## Added

- With `markAsFlaky` (`QASE_MARK_AS_FLAKY=true`), a test that passes after a failed attempt is marked flaky in Qase (`jest.retryTimes()`; every attempt is still reported, the passing one is marked). Requires `qase-javascript-commons` 2.11.0.

# jest-qase-reporter@2.9.0

## Added

- With `captureLogs`, a test's `console.*` output is attached to its result as `stdout.log` and `stderr.log`, including for `test.concurrent`. The reporter adds its setup file to `setupFilesAfterEnv` itself; if the config cannot be changed, it says so and `jest-qase-reporter/console` can be added there by hand. Jest still shows where each message was logged. Requires `qase-javascript-commons` 2.10.1.

# jest-qase-reporter@2.8.2

## Fixed

- Enabling `captureLogs` logs a warning that this reporter does not capture console output. The option was ignored without a message. Requires `qase-javascript-commons` 2.10.0.

# jest-qase-reporter@2.8.1

## Fixed

- `qase.attach({ paths: 'file.txt' })` with a single path as a string attached each character of the path as a separate file, and the whole report then failed to publish. A string is now treated as one path, the same as an array with one element.
- `qase.attach()` ignored the documented `contentType` option and only read `type`, so attachments were sent as `application/octet-stream`. `contentType` is now used for content and file attachments; `type` still works.
- `qase.comment()` on a failed test replaced the test's error message. The result message is now the comment, a blank line, then the error message, as in the Playwright and Mocha reporters.
- `qase.suite('A\tB')` created one suite named `A\tB` instead of a suite `B` inside `A`. Suites are now split on a tab character or the literal characters `\t`.
- A `qase.step()` called inside another step was reported as a separate top-level step, after its parent. Nested steps are now reported under their parent, in the order they started.
- `qase.attach()` called inside a `qase.step()` added the attachment to the test. It is now added to the step that is running.
- A second `qase.fields()` call replaced the fields set by the first one. Calls are now merged; a later value for the same field wins.

## Documentation

- The upgrade guide said `mode: 'TestOps'`; the value is lowercase `testops`.

# jest-qase-reporter@2.8.0

## Fixed

- `qase.*` calls now work when Jest runs tests in several workers, which is Jest's default. The reporter exposed them through `global.Qase` in the main process, while tests run in worker processes, so with more than one worker every call failed with `TypeError: Cannot read properties of undefined` and the test was reported as `invalid`. Only `--runInBand` worked. Each test's metadata is now written to a temporary directory the reporter creates and read when the test's result arrives. Reported in #762.
- Metadata from `test.concurrent` tests is attributed to the test that set it. Before, calls made after an `await` in a concurrent test landed on whichever test was running at the time.
- Each retry attempt (`jest.retryTimes`) is reported with its own metadata instead of mixing calls from different attempts.
- `qase.*` calls in `beforeAll` and `afterAll` are ignored instead of being added to a neighbouring test's result. Calls in `beforeEach` and `afterEach` still apply to their test.
- Calling `qase.*` without the reporter configured (for example, running one file from an IDE) no longer fails the test.
- `qase.*` calls work with `injectGlobals: false`, when `expect` is imported from `@jest/globals`.
- With Jest `projects`, a test file run by several projects at the same time keeps each project's metadata on that project's result. Jest does not say which project a per-test result belongs to, so such overlapping runs are reported when the file finishes. Projects that define no `globals` of their own share Jest's default object and cannot be told apart this way; their overlapping runs of one file can still mix metadata.

## Changed

- The examples no longer force `--runInBand`. The network profiler still needs a single process, since it records requests made where the reporter runs; the README and the troubleshooting section say so.
- Removed the unused `src/env.ts` test environment, which was never exported from the package.

# jest-qase-reporter@2.7.0

## Added

- `qase.mute()` now exists. It was documented in the "Muting Tests" section but not implemented, so calling it failed with `Property 'mute' does not exist` in TypeScript and `qase.mute is not a function` at runtime. The test is still reported, and its result is marked as muted in Qase, the same as `qase.fields({ muted: 'true' })`. Bumped `qase-javascript-commons` pin to `~2.9.7`.

# jest-qase-reporter@2.6.0

## Added

- Attachment uploads are now parallelised and paced adaptively. `testops.attachments.concurrency` (`QASE_TESTOPS_ATTACHMENTS_CONCURRENCY`, default `4`, clamped to `1`..`16`) sets how many attachment batches are uploaded at once, and `testops.attachments.timeout` (`QASE_TESTOPS_ATTACHMENTS_TIMEOUT`, default `120` seconds) caps a single upload request. The fixed pause between batches now applies only while the API is rate limiting, so runs that never see a `429` no longer pay for it. Retries of file-backed attachments also open fresh read streams and, after a connection error, use a new connection. Bumped `qase-javascript-commons` pin to `~2.9.0`.

# jest-qase-reporter@2.5.4

## Fixed

- Qase test case IDs that are `<= 0` (e.g. an accidental `(Qase ID: 0)` in a test title) are now dropped with a warning instead of being sent to the API, which previously rejected the whole batch with HTTP 400. The signature derivation path also filters non-positive IDs to stay consistent with the reported IDs. Bumped `qase-javascript-commons` pin to `~2.7.4`.

# jest-qase-reporter@2.5.3

## Fixed

- Added `repository.directory: "qase-jest"` so npmjs.com correctly resolves relative links in the README. Bumped `qase-javascript-commons` pin to `~2.7.3`.

# jest-qase-reporter@2.5.2

## Security

- Bumped `uuid` from `^9.0.1` to `^11.1.1`, closing the advisory on uuid `v3/v5/v6` missing buffer bounds check that downstream consumers (e.g. Dependabot on user repos) saw via this reporter. Only `v4` is used here, so the advisory was not exploitable through this code path, but the version pin matters for users running `npm audit` on their projects.

## Changed

- `engines.node` raised from `>=14` to `>=18` to match uuid 11+ requirements; Node 14/16 are EOL.
- Bumped `qase-javascript-commons` pin from `~2.7.0` to `~2.7.2`.

# jest-qase-reporter@2.5.1

## Fixed

- `execution.start_time` and `execution.end_time` are now populated using Jest's `onTestCaseStart` hook (Jest 29+). The reporter records `TestCaseStartInfo.startedAt` per test in `onTestCaseStart` and derives `end_time = start_time + duration` in `onTestCaseResult`. Previously both fields were left `null`, so the Qase timeline fell back to ingestion timestamps. Units: `start_time` / `end_time` in Unix seconds (with fractional ms), `duration` in milliseconds.
- HTTP/fetch profiler steps (via `qase-javascript-commons@2.7.1`) now emit `start_time` / `end_time` in Unix seconds instead of milliseconds.

## Added

- `onTestCaseStart` lifecycle hook implementation. The hook is optional in the Jest reporter contract, and the public API surface of `JestQaseReporter` is unchanged otherwise.

# jest-qase-reporter@2.5.0

## Changed

- Decomposed `reporter.ts` (433 LOC) into a thin orchestrator plus 3 focused modules under `src/modules/` (`MetadataApplier`, `ProfilerTracker`, `ResultBuilder`). Public contract preserved: `JestQaseReporter` default export, `static statusMap`, all 5 lifecycle hooks (`onRunStart`, `onTestCaseResult`, `onTestResult`, `onRunComplete`, `onRunnerEnd`), `getLastError`, 10 `add*` mutators, `JestQaseOptionsType` re-export.

## Removed

- `static qaseIdRegExp` — deprecated since Phase 1; replaced by an internal helper inside `ResultBuilder`. Matches mocha 1.5.0 and cypress 3.6.0 precedent.

## Internal

- Extracted `STATUS_MAP` to a top-level `const`; `static statusMap` now references it. No change in behavior.
- Added per-module unit tests for the three new modules (~32 new tests, 82 total).

# jest-qase-reporter@2.4.0

## Changed

- Bumped `qase-javascript-commons` to `~2.7.0`.
- Internal: replaced local copies of `removeQaseIdsFromTitle`, `extractAndCleanStep`, and the suite-part normalizer with imports from `qase-javascript-commons/internal`. Note: `removeQaseIdsFromTitle` is now case-insensitive and also accepts `(Qase ID 1)` without colon (previously rejected).

# jest-qase-reporter@2.3.0

## What's new

- Added `qase.tags()` method to assign tag titles to test cases.
- Updated `qase-javascript-commons` dependency to `~2.6.0`.

# jest-qase-reporter@2.2.2

## Bug fixes

- Moved profiler import to separate sub-path (`qase-javascript-commons/profilers`) to avoid pulling `node:` modules into bundlers.
- Updated `qase-javascript-commons` dependency to `~2.5.7`.

# jest-qase-reporter@2.2.1

## What's new

- Added Network Profiler integration for automatic HTTP request capture during test execution.
- Updated `qase-javascript-commons` dependency to `~2.5.6`.

# jest-qase-reporter@2.2.0

## What's new

- Added support for multi-project support.

# jest-qase-reporter@2.1.4

## What's new

- Added support for expected results and data for steps.

# jest-qase-reporter@2.1.3

## What's new

- Added support for status filter in the test run.
- Improved error handling.

# jest-qase-reporter@2.1.0

## What's new

- Updated to the latest minor version of the common package for improved compatibility and features.
- Fixed all ESLint warnings across the project to ensure code quality and maintainability.

# jest-qase-reporter@2.0.4

## What's new

Improved test name processing: Qase IDs are now automatically removed when uploading results

# jest-qase-reporter@2.0.3

## What's new

Added the ability to specify a test metadata in tests:

- `qase.title` - set the test title
- `qase.fields` - set the test fields
- `qase.suite` - set the test suite
- `qase.comment` - set the test comment
- `qase.parameters` - set the test parameters
- `qase.groupParameters` - set the test group parameters
- `qase.ignore` - ignore the test in Qase
- `qase.attach` - attach a file to the test
- `qase.steps` - add the test steps

```ts
const { qase } = require('jest-qase-reporter/jest');

test('test', () => {
  qase.title('Title');
  qase.fields({ custom_field: 'value' });
  qase.suite('Suite');
  qase.comment('Comment');
  qase.parameters({ param01: 'value' });
  qase.groupParameters({ param02: 'value' });
  qase.ignore();
  qase.attach({ name: 'attachment.txt', content: 'Hello, world!', type: 'text/plain' });

  qase.step('Step 1', () => {
    expect(true).toBe(true);
  });

  expect(true).toBe(true);
});
```

# jest-qase-reporter@2.0.1

## What's new

Fixed a bug when a test was marked as skipped.
This reporter has uploaded this test as blocked.
Right now the reporter will upload this test as skipped.

# jest-qase-reporter@2.0.0

## What's new

This is the first release in the 2.x series of the Jest reporter.
It brings new and more flexible configs, uploading results in parallel with running tests,
and other powerful features.

This changelog entry will be updated soon.
For more information about the new features and a guide for migration from v1, refer to the
[reporter documentation](https://github.com/qase-tms/qase-javascript/tree/main/qase-jest#readme)

# jest-qase-reporter@2.0.0-beta.2

## What's new

* This release brings support for multiple changes made in the Qase API client
  and the qase-javascript-commons library.

# jest-qase-reporter@2.0.0-beta.2

The v2 series of the Jest reporter has significant interface changes:

* New import path.
* New configuration data scheme.

See the README for reference and instructions on upgrading from v1.
