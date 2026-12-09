# cucumberjs-qase-reporter@2.10.0

## Added

- Run only the tests of a Qase test plan: with `plugin: ['cucumberjs-qase-reporter/plan']`, `testops.plan.filter` (`QASE_TESTOPS_PLAN_FILTER=true`) and `testops.plan.id`, scenarios whose Qase ID tags are not in the plan do not run, and nothing is sent for them. Requires Cucumber 12.5+; without the plugin a warning is logged. See `docs/TEST_PLAN.md`.
- Requires `qase-javascript-commons` 2.13.0.

# cucumberjs-qase-reporter@2.9.1

## Fixed

- Attachments are decoded by the encoding Cucumber gives them: a text attachment (`this.attach('hello')`) is sent as text, and a binary one as its bytes. Text that looked like base64 used to be decoded and arrive corrupted. Requires `qase-javascript-commons` 2.12.0.

# cucumberjs-qase-reporter@2.9.0

## Added

- With `markAsFlaky` (`QASE_MARK_AS_FLAKY=true`), a test that passes after a failed attempt is marked flaky in Qase (`--retry`). Requires `qase-javascript-commons` 2.11.0.

# cucumberjs-qase-reporter@2.8.0

## Added

- With `captureLogs`, what a scenario writes to stdout and stderr is attached to its result as `stdout.log` and `stderr.log`. Output of other formatters (progress, pretty) is left out. With `--parallel` scenarios run in other processes, so nothing is captured and a warning is logged. Requires `qase-javascript-commons` 2.10.1.

# cucumberjs-qase-reporter@2.7.0

## Added

- Plain Gherkin tags such as `@smoke` are sent as Qase tags without the leading `@`, along with tags from `@QaseTags=`. The reporter's own tags (`@QaseID=`, `@Q-1`, `@QaseTitle=`, `@QaseIgnore` and the other `@Qase…` tags) are not sent.

## Fixed

- A step's DataTable or DocString is sent as the step's input data, as the documentation says. It was dropped. Requires `qase-javascript-commons` 2.10.0.

# cucumberjs-qase-reporter@2.6.1

## Fixed

- Scenarios inside a Gherkin `Rule:` block now keep their Examples parameters and their feature suite. Previously they were reported without parameters and without a suite.
- Test duration now includes the sub-second part of Cucumber timestamps. Previously it was rounded to whole seconds, so a 150 ms scenario was reported as 0 or 1000 ms.
- With `--retry`, only the final attempt of a scenario is reported. Previously every attempt was sent as a separate result.
- An attachment added with `this.attach()` in a step is now reported once, on that step. Previously it was also added to the test. Attachments from hooks are still reported on the test, and attachments no longer leak between retry attempts.
- A step is sent with its Gherkin keyword and text, e.g. `Given a user`. The step text was put in the keyword field, so Qase TestOps showed the text without its keyword and the local report repeated the text (`a user a user`). Requires `qase-javascript-commons` 2.9.11 or later; the pin is raised to `~2.9.11`.
- `@QaseSuite=A\tB` written with a literal backslash-`t` (as in the docs) now creates nested suites `A` > `B`. Previously only a real tab character was split.

## Documentation

- Removed tag examples with spaces (Gherkin cannot parse whitespace inside a tag) and added a note about it.
- Fixed `--tags "@QaseID"` filtering examples: tag expressions match whole tags, so they now use `@QaseID=1`.
- Corrected the claim that Qase tag names are case-sensitive, invalid `severity: high` values, `mode: TestOps` (must be `testops`), and the multi-project tag syntax in usage examples.

# cucumberjs-qase-reporter@2.6.0

## Added

- The `@QaseMuted` tag now marks the result as muted in Qase, like `@QaseFields={"muted":"true"}`. Previously the tag was ignored and the result was sent unmuted. Bumped `qase-javascript-commons` pin to `~2.9.7`.

# cucumberjs-qase-reporter@2.5.0

## Added

- Attachment uploads are now parallelised and paced adaptively. `testops.attachments.concurrency` (`QASE_TESTOPS_ATTACHMENTS_CONCURRENCY`, default `4`, clamped to `1`..`16`) sets how many attachment batches are uploaded at once, and `testops.attachments.timeout` (`QASE_TESTOPS_ATTACHMENTS_TIMEOUT`, default `120` seconds) caps a single upload request. The fixed pause between batches now applies only while the API is rate limiting, so runs that never see a `429` no longer pay for it. Retries of file-backed attachments also open fresh read streams and, after a connection error, use a new connection. Bumped `qase-javascript-commons` pin to `~2.9.0`.

# cucumberjs-qase-reporter@2.4.4

## Fixed

- Qase test case IDs that are `<= 0` (e.g. `@Q0` or `@QaseID=0`) are now dropped with a warning instead of being sent to the API, which previously rejected the whole batch with HTTP 400. Bumped `qase-javascript-commons` pin to `~2.7.4`.

# cucumberjs-qase-reporter@2.4.3

## Fixed

- Added `repository.directory: "qase-cucumberjs"` so npmjs.com correctly resolves relative links in the README. Bumped `qase-javascript-commons` pin to `~2.7.3`.

# cucumberjs-qase-reporter@2.4.2

## Security

- Bumped `uuid` from `^9.0.1` to `^11.1.1`, closing the advisory on uuid `v3/v5/v6` missing buffer bounds check that downstream consumers (e.g. Dependabot on user repos) saw via this reporter. Only `v4` is used here, so the advisory was not exploitable through this code path, but the version pin matters for users running `npm audit` on their projects.

## Changed

- `engines.node` raised from `>=14` to `>=18` to match uuid 11+ requirements; Node 14/16 are EOL.
- Bumped `qase-javascript-commons` pin from `~2.6.0` to `~2.7.2` so users no longer pull the older registry copy of `commons` that depended on uuid 9.

# cucumberjs-qase-reporter@2.4.1

## Fixed

- Gherkin step `execution.start_time` and `execution.end_time` are now populated from the Cucumber `testStepStarted` / `testStepFinished` envelope timestamps (Unix seconds with fractional ms). Previously both fields were hardcoded to `null`, breaking timeline rendering on the Qase side.
- Step `execution.duration` now includes the `nanos` part of the Cucumber duration. Previously only `seconds * 1000` was emitted, so any sub-second step was reported as 0 ms.

# cucumberjs-qase-reporter@2.4.0

## Changed

- Decomposed `storage.ts` (595 LOC) into a thin facade plus 6 focused modules under `src/modules/`: `TagParser`, `EventStorage`, `StatusTracker`, `StepConverter`, `ProfilerTracker`, `ResultBuilder`, plus `STATUS_MAP` / `STEP_STATUS_MAP` constants. Public contract preserved: `Storage` named export, constructor signature, all 7 instance methods, static `statusMap` and `stepStatusMap`, all 9 user-facing tag patterns.

## Bug fixes

- Cross-reporter consistency: `testops_id` is now `null` when project mapping (`@qaseid.PROJ(ids)` tag) is set, matching the behavior of mocha / cypress / jest reporters. Previously cucumberjs emitted both `testops_id: ids` and `testops_project_mapping: mapping`, which could lead to ambiguous results in multi-project runs.

## Internal

- Added 38 per-module unit tests on top of the existing 44 facade integration tests (82 total).

# cucumberjs-qase-reporter@2.3.0

## What's new

- Added `@QaseTags=tag1,tag2` Gherkin tag to assign tags from feature files.
- Updated `qase-javascript-commons` dependency to `~2.6.0`.

# cucumberjs-qase-reporter@2.2.2

## Bug fixes

- Moved profiler import to separate sub-path (`qase-javascript-commons/profilers`) to avoid pulling `node:` modules into bundlers.
- Updated `qase-javascript-commons` dependency to `~2.5.7`.

# qase-cucumberjs@2.2.1

## What's new

- Added Network Profiler integration for automatic HTTP request capture during test execution.
- Updated `qase-javascript-commons` dependency to `~2.5.6`.

# qase-cucumberjs@2.2.0

## What's new

- Added support for multi-project support.

# qase-cucumberjs@2.1.9

## What's new

- Added support for QaseSuite tag.

# qase-cucumberjs@2.1.8

## What's new

- Improved support for QaseParameters and QaseGroupParameters tags.

# qase-cucumberjs@2.1.7

## What's new

- Added support for QaseParameters and QaseGroupParameters tags.

# qase-cucumberjs@2.1.6

## Bug fixes

Fixed issue where cucumber-specific statuses like `AMBIGUOUS` were incorrectly mapped using generic status mapping instead of cucumber-specific mapping. Now cucumber-specific statuses are properly mapped according to cucumberjs conventions.

# qase-cucumberjs@2.1.5

## What's new

- Added support for status filter in the test run.
- Improved error handling.

# qase-cucumberjs@2.1.3

## What's new

- Added support for table parameters in the test results.

# qase-cucumberjs@2.1.1

## What's new

- Improved attachment handling with proper base64 content detection and decoding
- Fixed issues with corrupted image uploads
- Enhanced MIME type handling for attachments

# qase-cucumberjs@2.1.0

## What's new

- Updated to the latest minor version of the common package for improved compatibility and features.
- Fixed all ESLint warnings across the project to ensure code quality and maintainability.

# qase-cucumberjs@2.0.7

## What's new

Enhanced handling of start and end times for tests and steps, ensuring greater accuracy in reporting.

# qase-cucumberjs@2.0.5

## What's new

Enabled support for multiple IDs in the `QaseID` tag, allowing tests to be linked to multiple cases.

```gherkin
@QaseID=1,2,3
Scenario: Scenario with new Qase ID tag
Given I have a step
```

# qase-cucumberjs@2.0.4

## What's new

Fixed the issue with the `QaseFields` tag.

# qase-cucumberjs@2.0.3

## What's new

Support attachments in the test results.

```js
const { Given, Then } = require('cucumber');

Given('I have a step with attachment', async function() {
  await this.attach('Hello, world!', 'text/plain');
});

Then('I have a step with attachment', async function() {
  await this.attach('Hello, world!', 'text/plain');
});
```

# qase-cucumberjs@2.0.2

## What's new

- Support `QaseIgnore` tag. If the test case has the `QaseIgnore` tag, the reporter will not send the result to the Qase
  TMS.

    ```cucumber
    @QaseIgnore
    Scenario: simple test
    ```

- Improved error handling.

# qase-cucumberjs@2.0.0

## What's new

This is the first release in the 2.x series of the Cucumber JS reporter.
It brings a new annotation syntax with field values,
new and more flexible configs, uploading results in parallel with running tests,
and other powerful features.

This changelog entry will be updated soon.
For more information about the new features and a guide for migration from v1, refer to the
[reporter documentation](https://github.com/qase-tms/qase-javascript/tree/main/qase-cucumberjs#readme)

# qase-cucumberjs@2.0.0-beta.3

## What's new

Added support new Qase tags.

```diff
-  @Q-1
+  @QaseID=2
+  @QaseTitle=Scenario_with_Qase_title_tag
+  @QaseFields={"description":"Description","severity":"high"}
  Scenario: simple test
```

QaseID - is a unique identifier of the test case in the Qase TMS.
QaseTitle - is a title of the test case in the Qase TMS.
QaseFields - is a JSON object with additional fields for the test case in the Qase TMS.

# qase-cucumberjs@2.0.0-beta.2

## What's new

Added support gherkin steps.
Before this version, the reporter was not able to parse the steps from the feature files.
Now, the reporter can parse the steps and send them to the Qase TMS.

# qase-cucumberjs@2.0.0-beta.1

## What's new

First major beta release for the version 2 series of the Qase Cypress reporter.
