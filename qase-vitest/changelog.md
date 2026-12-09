# vitest-qase-reporter@1.12.0

## Added

- Run only the tests of a Qase test plan: with `testops.plan.filter` (`QASE_TESTOPS_PLAN_FILTER=true`) and `testops.plan.id`, tests whose names carry no Qase ID of the plan do not run, and nothing is sent for them. Combines with `-t`. See `docs/TEST_PLAN.md`.
- Requires `qase-javascript-commons` 2.13.0.

# vitest-qase-reporter@1.11.0

## Added

- `qase.attach({ content })` accepts a `Buffer` for binary data.

## Fixed

- `qase.attach({ paths })` attached the file name instead of the file, and attachments lost their MIME type. Attachments are now passed to Vitest's `annotate` as Vitest attachments.
- A string `content` is attached as the text it is; it used to be read as base64 when it looked like base64.
- Requires `qase-javascript-commons` 2.12.0.

# vitest-qase-reporter@1.10.0

## Added

- `qase.ignore()`: the test runs but its result is not sent to Qase.
- An attachment made with `qase.attach()` inside `qase.step()` is added to that step. It was added to the test.
- With `markAsFlaky` (`QASE_MARK_AS_FLAKY=true`), a test that passes after a failed attempt is marked flaky in Qase (Vitest `retry`). Requires `qase-javascript-commons` 2.11.0.

# vitest-qase-reporter@1.9.0

## Added

- With `captureLogs`, a test's `console.*` output is attached to its result as `stdout.log` and `stderr.log`. Vitest may report a test's output after its result, so with `captureLogs` results are sent when the run ends rather than as tests finish. Requires `qase-javascript-commons` 2.10.1.

# vitest-qase-reporter@1.8.0

## Added

- Native Vitest tags (`test('…', { tags: ['smoke'] }, …)`, Vitest 4.1+) are sent as Qase tags, together with tags from `qase.tags()`. Repeated tags are sent once. Requires `qase-javascript-commons` 2.10.0.

# vitest-qase-reporter@1.7.0

## Fixed

- A test's suite is now the chain of `describe` blocks it is nested in. It came from the suite Vitest started last, so with files running in parallel a test could get a suite from another file, and a test inside nested `describe` blocks got only the innermost one.
- `qase.step()` called inside another step is now reported as a child of that step. The outer step was lost and its children were reported at the top level.
- `qase.comment()` on a failed or skipped test no longer replaces the error message or skip note; the result message is the comment followed by the error.
- `vitest-qase-reporter/setup` failed to load with "Vitest cannot be imported in a CommonJS module using require()", so the network profiler never ran in the test workers. It is now an ES module.
- The network profiler in the test workers now uses `profilers` and `networkProfiler` from the reporter options in `vitest.config`, not only from `qase.config.json` and environment variables.
- `qase.suite('A\tB')` with a tab (or the two characters `\t`, as the docs write it) creates nested suites. Only ` - ` did before; it still does.

## Changed

- The result signature is built the same way as in the other Qase reporters: Qase IDs, test file path, `describe` blocks, test title and parameters (for example `7::test::login.test.ts::auth::log_in::{'browser':'chrome'}`) instead of Vitest's full test name. Results that had the same full name but different parameters no longer share a signature.

  **Upgrading:** Qase matches results to test cases by signature when a test has no Qase ID. After upgrading, such tests get new test cases in Qase on their first run, and the old cases receive no more results. Link the tests with `addQaseId()` / a Qase ID in the title to keep using the existing cases.

## Documentation

- Fixed `mode: 'TestOps'` in the upgrade guide (the value is `testops`), documented the inline network profiler options and that the default suite comes from `describe` blocks.

# vitest-qase-reporter@1.6.1

## Fixed

- A test that failed and then passed on a `retry` was reported as `failed` or `invalid` with the first attempt's error, because Vitest keeps the errors of every attempt. It is now reported as `passed`. A test failing on every attempt takes its message from the last attempt.
- Steps, tags, comments and attachments set through `withQase` piled up over retries and `repeats`, so a result showed every attempt's steps and attachments. The result now holds those of the last attempt only.

# vitest-qase-reporter@1.6.0

## Added

- `qase.mute()` inside `withQase` now marks the result as muted in Qase, the same as `qase.fields({ muted: 'true' })`. The "Muting Tests" example in `docs/usage.md` used a non-existent `qase` export and now uses the `withQase(async ({ qase }) => { await qase.mute(); })` form. Bumped `qase-javascript-commons` pin to `~2.9.7`.

## Fixed

- `vitest-qase-reporter/setup`, which the README tells you to add to `setupFiles`, is now exported from the package. It was built but missing from `exports`, so the import failed to resolve.
- The docs, README and examples now use the real API: `addQaseId()` / `addQaseProjects()` for IDs and `withQase(async ({ qase }) => { await qase.x(); })` for metadata. They imported a `qase` export that does not exist and documented a `qase.ignore()` the reporter does not have; the reporter path in `reporters` is `'vitest-qase-reporter'`, not `'vitest-qase-reporter/vitest'`.

# vitest-qase-reporter@1.5.1

## Fixed

- Type declarations now resolve with Vitest 5. The reporter imported `Reporter` from `vitest/reporters` and `TestAnnotation` from `@vitest/runner`; Vitest 5 removed the `vitest/reporters` subpath and no longer installs `@vitest/runner` as a separate package, so TypeScript projects with `skipLibCheck: false` failed with `TS2307` when importing `vitest-qase-reporter`. Both types are now imported from `vitest/node` and `vitest`, which export them in Vitest 3, 4 and 5. Runtime behaviour is unchanged — these were type-only imports.

## Changed

- Bumped `vitest` devDependency to `^5.0.2`. The `peerDependency` is unchanged (`>=3.0.0`).

# vitest-qase-reporter@1.5.0

## Added

- Attachment uploads are now parallelised and paced adaptively. `testops.attachments.concurrency` (`QASE_TESTOPS_ATTACHMENTS_CONCURRENCY`, default `4`, clamped to `1`..`16`) sets how many attachment batches are uploaded at once, and `testops.attachments.timeout` (`QASE_TESTOPS_ATTACHMENTS_TIMEOUT`, default `120` seconds) caps a single upload request. The fixed pause between batches now applies only while the API is rate limiting, so runs that never see a `429` no longer pay for it. Retries of file-backed attachments also open fresh read streams and, after a connection error, use a new connection. Bumped `qase-javascript-commons` pin to `~2.9.0`.

# vitest-qase-reporter@1.4.3

## Fixed

- Added `repository.directory: "qase-vitest"` so npmjs.com correctly resolves relative links in the README. Bumped `qase-javascript-commons` pin to `~2.7.3`.

# vitest-qase-reporter@1.4.2

## Security

- Bumped `vitest` devDependency to `^4.1.0`, closing the critical advisory on Vitest UI server arbitrary file read/execute (GHSA-9crc-q9x8-hgqq). The runtime `peerDependency` is unchanged (`>=3.0.0`) — users can keep running on vitest 3.x; the bump only affects this package's own dev setup.

## Changed

- `engines.node` raised from `>=14` to `>=18`; Node 14/16 are EOL and vitest 4+ requires Node ≥18.
- Bumped `qase-javascript-commons` pin from `~2.7.0` to `~2.7.2`.

# vitest-qase-reporter@1.4.1

## Fixed

- `execution.start_time` and `execution.end_time` are now populated for every test result, sourced from `testCase.diagnostic().startTime` (Vitest's absolute test-start timestamp in ms) plus `duration`. Previously both fields were emitted as `null`. Units: `start_time` / `end_time` in Unix seconds (with fractional ms), `duration` in milliseconds.
- HTTP/fetch profiler steps (via `qase-javascript-commons@2.7.1`) now emit `start_time` / `end_time` in Unix seconds instead of milliseconds.

# vitest-qase-reporter@1.4.0

## Changed

- Decomposed `index.ts` (451 LOC) into a thin orchestrator plus 3 focused modules under `src/modules/` (`MetadataAccumulator`, `ProfilerTracker`, `ResultBuilder`). Public contract preserved: default + named `VitestQaseReporter` export, all 6 lifecycle hooks (`onTestRunStart`, `onTestRunEnd`, `onTestCaseResult`, `onTestCaseAnnotate`, `onTestSuiteReady`, `onTestSuiteResult`), constructor signature, and `VitestQaseOptionsType` re-export.

## Removed

- `static qaseIdRegExp` — deprecated since Phase 1; replaced by `parseProjectMappingFromTitle` from `qase-javascript-commons` (matches mocha 1.5.0, cypress 3.6.0, jest 2.5.0 precedent).

## Internal

- Added per-module unit tests for the three new modules (~50 new tests, 76 total).

# vitest-qase-reporter@1.3.0

## Changed

- Bumped `qase-javascript-commons` to `~2.7.0`.
- Internal: replaced the local copy of `extractAndCleanStep` with the import from `qase-javascript-commons/internal`.

# vitest-qase-reporter@1.2.0

## What's new

- Added `qase.tags()` method to assign tag titles to test cases.
- Updated `qase-javascript-commons` dependency to `~2.6.0`.

# vitest-qase-reporter@1.1.3

## Bug fixes

- Moved profiler import to separate sub-path (`qase-javascript-commons/profilers`) to avoid pulling `node:` modules into bundlers.
- Updated `qase-javascript-commons` dependency to `~2.5.7`.

# qase-vitest@1.1.2

## What's new

- Added Network Profiler integration for automatic HTTP request capture during test execution.
- Updated `qase-javascript-commons` dependency to `~2.5.6`.

# qase-vitest@1.1.1

## What's new

- Fixed an issue where `qase.config.json` configuration file was ignored by the reporter. The reporter now loads configuration using `ConfigLoader`, matching the behavior of Jest, Playwright, and other reporters.
- Fixed an issue where non-string parameter values (e.g. numbers passed via `qase.parameters()`) caused API validation errors. Parameter values are now converted to strings before sending.
- Updated `qase-javascript-commons` dependency to `~2.5.4`.

# qase-vitest@1.1.0

## What's new

- Added support for multi-project support.

# qase-vitest@1.0.4

## What's new

- Fixed an issue with multi-threaded test runs.

# qase-vitest@1.0.3

## What's new

- Added support for expected results and data for steps.

# qase-vitest@1.0.2

## What's new

- Fixed an issue with attachments.

# qase-vitest@1.0.1

## What's new

- Added support for status filter in the test run.
- Improved error handling.
