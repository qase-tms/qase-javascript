# testcafe-reporter-qase@2.11.0

## Added

- Run only the tests of a Qase test plan: `filter: require('testcafe-reporter-qase/plan').filter` in `.testcaferc.js` (or `runner.filter(...)`), with `testops.plan.filter` (`QASE_TESTOPS_PLAN_FILTER=true`) and `testops.plan.id`, runs only the tests whose `QaseID` meta is in the plan. See `docs/TEST_PLAN.md`.
- Requires `qase-javascript-commons` 2.13.0.

# testcafe-reporter-qase@2.10.1

## Changed

- Requires `qase-javascript-commons` 2.12.0, in step with the other reporters: text attachments that looked like base64 are no longer decoded, and runs created on CI carry the build link, branch and commit.

# testcafe-reporter-qase@2.10.0

## Added

- `qase.comment(text)`, called inside the test: the comment goes to the result message, before the error if the test fails.
- `qase.step(name, body, expectedResult, data)`: a step can carry an expected result and input data, as in the other reporters.
- With `markAsFlaky` (`QASE_MARK_AS_FLAKY=true`), a test that passes after a failed attempt is marked flaky in Qase (quarantine mode, when TestCafe reports the test as unstable). Requires `qase-javascript-commons` 2.11.0.

# testcafe-reporter-qase@2.9.0

## Added

- With `captureLogs`, what a test writes to stdout and stderr is attached to its result as `stdout.log` and `stderr.log`. Output of other reporters (spec, list, …) is left out. With `concurrency` above 1 tests overlap, so nothing is captured and a warning is logged. Requires `qase-javascript-commons` 2.10.1.

# testcafe-reporter-qase@2.8.3

## Fixed

- Enabling `captureLogs` logs a warning that this reporter does not capture console output. The option was ignored without a message. Requires `qase-javascript-commons` 2.10.0.

# testcafe-reporter-qase@2.8.2

## Fixed

- `qase.attach({ paths: '/path/to/file' })` with a single path as a string attached every character of the path as a separate file. `paths` now takes a string or an array of strings.
- `qase.attach()` ignored the documented `contentType` option and sent content attachments as `application/octet-stream`. `contentType` is now used; `type` keeps working.
- TestCafe screenshots were uploaded with their absolute path as the file name and without a MIME type. They are now named by their file name (e.g. `1.png`) and sent as `image/png`.
- A non-numeric Qase ID (`qase.id('abc')`, `meta({ QaseID: 'x' })` or one bad entry in `'1,x'`) was reported as `NaN`. Invalid IDs are now ignored and the valid ones are kept.
- TypeScript projects with `moduleResolution: "node"` could not resolve the types of `testcafe-reporter-qase/qase`. The subpath is now listed in `typesVersions`.

## Documentation

- Screenshot examples passed the path returned by `t.takeScreenshot()` as `content`; they now attach it with `paths`.
- The upgrade guide described a non-existent API (`qase.step(t, ...)`, `qase.attach(t, ...)`, `qase.id(1, 2, 3)`) and called the real one incorrect; it now follows the actual API. Wrong package names (`testcafe-reporter-Qase`, `testcafe-qase-reporter`), `import { Qase }`, `"mode": "TestOps"`, invalid `severity` values and the Node.js requirement (now `>= 18`) were corrected.
- The multi-project example and the example README used `qase.comment()`, which the TestCafe reporter does not have; it was removed. The multi-project example README now names `QASE_TESTOPS_API_TOKEN`.

# testcafe-reporter-qase@2.8.1

## Fixed

- Steps and attachments added with `qase.step()` and `qase.attach()` went to whichever test reported next, so with `concurrency`, several browsers or quarantine mode tests got each other's steps, duplicated steps and steps of failed quarantine attempts. They are now kept by TestCafe test run and reported with their own test: steps from the first browser, attachments from all browsers, and only the final quarantine attempt. The start time of a result is the test's own start time.
- `qase.step()` and `qase.attach()` threw `Cannot read properties of undefined (reading 'step')` when the run did not use the qase reporter (e.g. `-r spec` only), failing every test that called them. Steps now still run and attachments are ignored.
- The `testcafe` peer dependency was pinned to exactly `3.7.6`, so npm refused to install the reporter next to any other TestCafe version. It is now `>=2.0.0`, as the README states.

# testcafe-reporter-qase@2.8.0

## Added

- `qase.mute()` builder method (`test.meta(qase.id(1).mute().create())`) now marks the result as muted in Qase, the same as `qase.fields({ muted: 'true' })`. Unlike `qase.ignore()`, a muted test is still reported. The "Muting Tests" example in `docs/usage.md` called `qase.mute()` inside the test body, which is not supported; it now uses the builder form. Bumped `qase-javascript-commons` pin to `~2.9.7`.

# testcafe-reporter-qase@2.7.0

## Added

- Attachment uploads are now parallelised and paced adaptively. `testops.attachments.concurrency` (`QASE_TESTOPS_ATTACHMENTS_CONCURRENCY`, default `4`, clamped to `1`..`16`) sets how many attachment batches are uploaded at once, and `testops.attachments.timeout` (`QASE_TESTOPS_ATTACHMENTS_TIMEOUT`, default `120` seconds) caps a single upload request. The fixed pause between batches now applies only while the API is rate limiting, so runs that never see a `429` no longer pay for it. Retries of file-backed attachments also open fresh read streams and, after a connection error, use a new connection. Bumped `qase-javascript-commons` pin to `~2.9.0`.

# testcafe-reporter-qase@2.6.2

## Fixed

- Added `repository.directory: "qase-testcafe"` so npmjs.com correctly resolves relative links in the README. Bumped `qase-javascript-commons` pin to `~2.7.3`.

# testcafe-reporter-qase@2.6.1

## Security

- Bumped `uuid` from `^9.0.1` to `^11.1.1`, closing the advisory on uuid `v3/v5/v6` missing buffer bounds check that downstream consumers (e.g. Dependabot on user repos) saw via this reporter. Only `v4` is used here, so the advisory was not exploitable through this code path, but the version pin matters for users running `npm audit` on their projects.

## Changed

- `engines.node` raised from `>=14` to `>=18` to match uuid 11+ requirements; Node 14/16 are EOL.
- Bumped `qase-javascript-commons` pin from `~2.7.0` to `~2.7.2`.

# testcafe-reporter-qase@2.6.0

## Changed

- Decomposed `reporter.ts` (444 LOC) into a thin orchestrator plus 4 focused modules under `src/modules/` (`MetadataParser`, `ProfilerTracker`, `BrowserNameResolver`, `ResultBuilder`) and `src/types.ts`. Public contract preserved: `TestcafeQaseReporter` named export, constructor signature, all 8 instance methods, `TestcafeQaseOptionsType` and `TestRunInfoType` re-exports.

## Internal

- Added 27 per-module unit tests on top of the existing 20 integration tests (47 total).

# testcafe-reporter-qase@2.5.0

## Changed

- Bumped `qase-javascript-commons` to `~2.7.0`.
- Internal: replaced inline suite-part normalization with `normalizeSuitePart` from `qase-javascript-commons/internal`.

# testcafe-reporter-qase@2.4.0

## What's new

- Added browser name as a test parameter. When enabled, the reporter automatically detects the browser from TestCafe's user agent and adds it as a parameter to each test result. Configure via `framework.testcafe.browser.addAsParameter` option.

# testcafe-reporter-qase@2.3.0

## What's new

- Added `qase.tags()` method to the builder API. You can now assign tags to test cases:

```ts
const q = qase.id(1).tags('smoke', 'regression').create();
test.meta(q)('Test case title', async t => { ... });
```

- Updated `qase-javascript-commons` dependency to `~2.6.0`.

# testcafe-reporter-qase@2.2.3

## Bug fixes

- Moved profiler import to separate sub-path (`qase-javascript-commons/profilers`) to avoid pulling `node:` modules into bundlers.
- Updated `qase-javascript-commons` dependency to `~2.5.7`.

# qase-testcafe@2.2.2

## What's new

- Added Network Profiler integration for automatic HTTP request capture during test execution.
- Updated `qase-javascript-commons` dependency to `~2.5.6`.

# qase-testcafe@2.2.1

## What's new

- Added `qase.suite()` method to the builder API. You can now set a custom suite hierarchy for test cases using tab-separated values for nested suites.

```ts
const q = qase.suite('Parent\tChild').create();
test.meta(q)('Test case title', async t => { ... });
```

# qase-testcafe@2.2.0

## What's new

- Added support for multi-project support.

# qase-testcafe@2.1.3

## What's new

- Added support for status filter in the test run.
- Improved error handling.

# qase-testcafe@2.1.0

## What's new

- Updated to the latest minor version of the common package for improved compatibility and features.
- Fixed all ESLint warnings across the project to ensure code quality and maintainability.

# qase-testcafe@2.0.6

## What's new

Enhanced handling of start and end times for tests and steps, ensuring greater accuracy in reporting.

# qase-testcafe@2.0.4

## What's new

Support `step` and `attach` methods for test cases. 

```javascript
import { qase } from 'testcafe-qase-reporter/qase';

test('test', async (t) => {
  qase.attach({ name: 'attachment.txt', content: 'Hello, world!', contentType: 'text/plain' });
  
  await qase.step('Step 1', async (s1) => {
    await s1.step('Step 1.1', async (s11) => {
      await s11.step('Step 1.1.1', async (s111) => {
        s11.attach({ name: 'attachment.txt', content: 'Hello, world!', contentType: 'text/plain' });
        await s111.expect(true).ok();
      });
    });
    await t.expect(true).ok();
  });
  await t.expect(true).ok();
});
```

# qase-testcafe@2.0.3

## What's new

Support `ignore` metadata for test cases. If the test case has the `ignore` tag, the reporter will not send the result to the Qase
TMS.

```ts
const q = qase.ignore().create();
test.meta({ ...q })(
  'test',
  async (t) => {
    await t;
  },
);
```

# qase-testcafe@2.0.2

## What's new

Improved error collection. The error stack trace contains more useful debugging information: browser, code, etc.

# qase-testcafe@2.0.1

## What's new

Support group parameters for test cases. You can specify the group parameters in the test case using the following
format:

```ts
const q = qase.groupParameters({ 'param01': 'value01', 'param02': 'value02' }).create();
test.meta({ ...q })(
  'test',
  async (t) => {
    await t;
  },
);
```

# qase-testcafe@2.0.0

## What's new

This is the first release in the 2.x series of the TestCafe reporter.
It brings a new annotation syntax with test parametrization and field values,
new and more flexible configs, uploading results in parallel with running tests,
and other powerful features.

This changelog entry will be updated soon.
For more information about the new features and a guide for migration from v1, refer to the
[reporter documentation](https://github.com/qase-tms/qase-javascript/tree/main/qase-testcafe#readme)

# qase-testcafe@2.0.0-beta.2

## What's new

Add new syntax to annotate the following fields: `QaseID`, `QaseTitle`, `QaseFields`, `QaseParameters`:

```diff
+ import { qase } from 'testcafe-reporter-qase/qase';
- test.meta('CID', '2')('Test name', async t => {...});
+ const q = qase.id(2).title('Test name').fields('field1', 'field2').parameters('param1', 'param2').create();
+ test.meta(q)('Test name', async t => {...});
```

# qase-testcafe@2.0.0-beta.1

## What's new

First major beta release for the version 2 series of the Qase TestCafe reporter.
