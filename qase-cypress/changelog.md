# cypress-qase-reporter@3.13.0

## Added

- Run only the tests of a Qase test plan: with `testops.plan.filter` (`QASE_TESTOPS_PLAN_FILTER=true`) and `testops.plan.id`, tests whose Qase IDs are not in the plan are removed before the spec runs, and nothing is sent for them. `setupNodeEvents` must return the plugin's result. See `docs/TEST_PLAN.md`.
- Requires `qase-javascript-commons` 2.13.0.

# cypress-qase-reporter@3.12.1

## Changed

- Requires `qase-javascript-commons` 2.12.0, in step with the other reporters: text attachments that looked like base64 are no longer decoded, and runs created on CI carry the build link, branch and commit.

# cypress-qase-reporter@3.12.0

## Added

- `qase.tags(...tags)`, the same as `cy.task('qaseTags', [...])`.
- With `markAsFlaky` (`QASE_MARK_AS_FLAKY=true`), a test that passes after a failed attempt is marked flaky in Qase (Cypress `retries`). Requires `qase-javascript-commons` 2.11.0.

# cypress-qase-reporter@3.11.0

## Added

- With `captureLogs`, `cy.log` messages and the `console.*` output of the spec and of the application under test are attached to the test's result as `stdout.log` and `stderr.log`. They are collected in the browser by `cypress-qase-reporter/support`. Requires `qase-javascript-commons` 2.10.1.

# cypress-qase-reporter@3.10.0

## Added

- With Cucumber, plain tags above `Scenario:` such as `@smoke` are sent as Qase tags without the leading `@`, together with tags from `cy.task('qaseTags')`. The reporter's own tags (`@QaseID(…)`, `@qaseid.PROJ(…)` and the other `@Qase…` tags) are not sent. Requires `qase-javascript-commons` 2.10.0.

# cypress-qase-reporter@3.9.0

## Changed

- Supported versions are now Cypress `>=13.0.0 <17.0.0` and Node.js `^22 || ^24 || >=26`, the Node.js versions Cypress 16 supports. The reporter is tested against Cypress 16. Stay on 3.8.x for Cypress 10–12 or Node.js 18/20.
- `mocha` is now an optional peer dependency. The reporter no longer loads mocha at runtime and uses only its types, so installing the reporter does not add a second copy of mocha next to the one bundled with Cypress.
- The `log` task registered by `cypress-qase-reporter/metadata` is renamed to `qaseLog`. A generic `log` collided with user tasks of the same name.

## Documentation

- README: `framework.cypress.uploadDelay`, the wait before each spec's video upload (10 seconds by default), is now documented, along with the trade-off of lowering it.

# cypress-qase-reporter@3.8.2

## Fixed

- `qase.step(name, body, expectedResult, data)` dropped the expected result and the data; they are now reported with the step.
- A step with the same name as the first step of the test was dropped, e.g. the second `Open page` in `Open page`, `Search`, `Open page`. Steps with repeated names are now all reported, for `qase.step` and for Cucumber steps.
- Attachments added while a Cucumber step was running were lost; they are now reported on that step.
- `@QaseID(...)` and other tags written on several lines above `Scenario:` were lost except for the line right above it. The whole tag block is now read, comment lines included.
- Videos were matched to specs by name prefix, so `login.cy.js` also got the videos of `login2.cy.js` or `login-admin.cy.js`. A spec now gets only its own video, `<spec file name>.mp4`.
- `qase.attach({ content: Buffer })` broke reporting of the whole spec with `The "data" argument must be of type string or an instance of Buffer ... Received an instance of Object`, because the Buffer arrived from the browser as a plain object. Buffer content is now restored and uploaded as is.
- With `reporter: 'cypress-qase-reporter'` (without `cypress-multi-reporters`) the plugin ignored `reporterOptions`, so `profilers: ['network']` set there did not turn the network profiler on. Both forms of `reporterOptions` are now read.
- Nested `qase.step` calls could appear at the top level instead of under their parent when both started in the same millisecond.
- The root `types` entry in `package.json` pointed to the declarations of a different module than the one `require('cypress-qase-reporter')` loads; it now points to `dist/index.d.ts`.

## Documentation

- README: the configuration priority was listed backwards. Environment variables override `qase.config.json`, which overrides `reporterOptions` in `cypress.config.js`. The Node.js requirement is `>= 18`.
- UPGRADE: `afterSpecHook` is called as `on('after:spec', async (spec) => afterSpecHook(spec, config))`; the video options are `framework.cypress.videosFolder` and `framework.cypress.uploadDelay` (in seconds), not `testops.uploadDelay` in milliseconds; `severity: 'high'` replaced with a valid value; Node.js requirements per version corrected.
- Cucumber: `@QaseID` tags go above `Scenario:` in the `@QaseID(12)` form, `mode` is `testops` in lowercase, and the example path is `examples/single/cypressBadeballCucumber`.

# cypress-qase-reporter@3.8.1

## Fixed

- The network profiler did not work. `import 'cypress-qase-reporter/support'`, as the README says, failed to build with `Package path ./support is not exported`; the package now exports `./support`, with its types, and marks it as having side effects so bundlers keep the import.
- With the import resolved, the profiler was still off: the plugin passed its settings through `config.env`, which Cypress drops unless `setupNodeEvents` returns the config, and the documented setup does not. The support file now reads them from the plugin through a `qaseProfilerConfig` task.
- When the profiler was on, every test failed with `Cypress detected that you returned a promise from a command while also invoking one or more cy commands`, because each request was sent with `cy.task` from inside the `cy.intercept` handler. Requests are now collected during the test and sent after it, and each test gets its own requests as REQUEST steps.

# cypress-qase-reporter@3.8.0

## Added

- `qase.mute()` from `cypress-qase-reporter/mocha` now exists and marks the test result as muted in Qase, the same as `qase.fields({ muted: 'true' })`. Previously it was documented but threw `qase.mute is not a function`. Bumped `qase-javascript-commons` pin to `~2.9.7`.

# cypress-qase-reporter@3.7.1

## Fixed

- The network profiler in `cypress-qase-reporter/support` now matches `qase.io` and `QASE_PROFILER_SKIP_DOMAINS` against the request host instead of searching the whole URL, so requests that only mention a skipped domain in their path or query are profiled again.

# cypress-qase-reporter@3.7.0

## Added

- Attachment uploads are now parallelised and paced adaptively. `testops.attachments.concurrency` (`QASE_TESTOPS_ATTACHMENTS_CONCURRENCY`, default `4`, clamped to `1`..`16`) sets how many attachment batches are uploaded at once, and `testops.attachments.timeout` (`QASE_TESTOPS_ATTACHMENTS_TIMEOUT`, default `120` seconds) caps a single upload request. The fixed pause between batches now applies only while the API is rate limiting, so runs that never see a `429` no longer pay for it. Retries of file-backed attachments also open fresh read streams and, after a connection error, use a new connection. Bumped `qase-javascript-commons` pin to `~2.9.0`.

# cypress-qase-reporter@3.6.4

## Fixed

- Added `repository.directory: "qase-cypress"` so npmjs.com correctly resolves relative links in the README (links to `../examples/`, `docs/*.md`, etc. previously rendered as broken `github.com/.../blob/<path>` URLs without a branch). Bumped `qase-javascript-commons` pin to `~2.7.3`.

# cypress-qase-reporter@3.6.3

## Security

- Bumped `uuid` from `^9.0.1` to `^11.1.1`, closing the advisory on uuid `v3/v5/v6` missing buffer bounds check that downstream consumers (e.g. Dependabot on user repos) saw via this reporter. Only `v4` is used here, so the advisory was not exploitable through this code path, but the version pin matters for users running `npm audit` on their projects.

## Changed

- `engines.node` raised from `>=14` to `>=18` to match uuid 11+ requirements; Node 14/16 are EOL.
- Bumped `qase-javascript-commons` pin from `~2.7.0` to `~2.7.2`.

# cypress-qase-reporter@3.6.2

## Bug fixes

- `qase.step()` steps no longer pre-fill `execution.end_time` with `Date.now()` at the moment the START event arrives; `end_time` now stays `null` until the matching END event is received. Previously a step that timed out or crashed before its END event was emitted ended up with a bogus `end_time` equal to the test start, schrinking the visible step on the Qase timeline to zero.
- `qase.step()` steps now populate `execution.duration` (ms) on completion (previously left `null`).
- Cypress and Cucumber step `execution.start_time` / `end_time` are now emitted in Unix seconds (with fractional ms) instead of raw `Date.now()` milliseconds. Previously these values were ~55 years in the future on Qase timelines.
- Network-request steps captured via `cy.intercept` now set `execution.end_time` (derived from `start_time + duration`); previously only `start_time` and `duration` were populated.
- HTTP/fetch profiler steps (via `qase-javascript-commons@2.7.1`) now emit `start_time` / `end_time` in Unix seconds instead of milliseconds.

# cypress-qase-reporter@3.6.1

## Bug fixes

- The plugin now auto-registers an `after:spec` handler in `setupNodeEvents`. Previously users had to manually wire `on('after:spec', async (spec) => await afterSpecHook(spec, config))` — forgetting it produced runs that were created and "completed" on the Node side but contained `cases: []`, because the results buffered by the browser-side Mocha reporter (via the `ResultsManager` file bridge) were never read. Existing manual registrations remain safe: the second call is a no-op since the results buffer file is cleared after the first flush.
- `beforeRunHook`, `afterRunHook`, and `afterSpecHook` no longer crash with `Cannot read properties of null (reading 'cypressQaseReporterReporterOptions')` when Cypress passes a `null`/`undefined` `reporterOptions`. Hooks now resolve user-provided reporter options defensively through a single helper that accepts the `cypressQaseReporterReporterOptions` wrapper (produced by `cypress-multi-reporters`), a raw options object, or a missing value.

## Other

- Declared `mocha` (`>=10`) as a peer dependency. It was previously a `devDependency` only and relied on `cypress` hoisting `mocha` into the host `node_modules`. Cypress 15 no longer hoists `mocha`, so the reporter must declare it explicitly for installs to resolve it.

# cypress-qase-reporter@3.6.0

## Changed

- Internal: decomposed `CypressQaseReporter` into focused modules — `TestTracker`, `StepConverter`, `ResultBuilder`, `SkippedTestHandler`. The reporter class now acts as a composition root with thin Mocha runner-event delegations. Public contract preserved: the named-exported `CypressQaseReporter` class extending `reporters.Base`, the constructor signature `(runner, options, configLoader?)`, the static `statusMap`, and the `CypressQaseOptionsType` type export are unchanged. Cross-process state (`MetadataManager`, `ResultsManager`) is untouched.
- Added 34 new unit tests covering each extracted module.

## Removed

- `CypressQaseReporter.qaseIdRegExp` (static). The field was JSDoc-marked `@deprecated` since Phase 1 in favor of `parseProjectMappingFromTitle` from `qase-javascript-commons`. The same removal in `MochaQaseReporter` shipped in PR #946 without incident.

# cypress-qase-reporter@3.5.0

## Changed

- Bumped `qase-javascript-commons` to `~2.7.0`.
- Internal: replaced local copies of `removeQaseIdsFromTitle`, `getFile`, and the suite-part normalizer with imports from `qase-javascript-commons/internal`.

# cypress-qase-reporter@3.4.0

## What's new

- Added browser name as a test parameter. When enabled, the reporter automatically captures the browser used for the test run and adds it as a parameter to each test result. Configure via `framework.cypress.browser.addAsParameter` option.

# cypress-qase-reporter@3.3.0

## What's new

- Added `qaseTags` task to assign tag titles to test cases via `cy.task('qaseTags', ['smoke', 'regression'])`.
- Updated `qase-javascript-commons` dependency to `~2.6.0`.

# cypress-qase-reporter@3.2.3

## Bug fixes

- Fixed `qase()` function not handling string arguments. Previously, `it(qase(1, 'Test title'), ...)` would lose the Qase ID, causing the reporter to create new test cases instead of linking to existing ones.

# cypress-qase-reporter@3.2.2

## Bug fixes

- Fixed Webpack `UnhandledSchemeError: Reading from "node:async_hooks"` when using `cypress-qase-reporter/mocha`. Profiler modules are no longer loaded from the main entry point.
- Updated `qase-javascript-commons` dependency to `~2.5.7`.

# cypress-qase-reporter@3.2.1

## What's new

- Added Network Profiler integration for automatic HTTP request capture during test execution.
- Updated `qase-javascript-commons` dependency to `~2.5.6`.

# cypress-qase-reporter@3.2.0

## What's new

- Added support for multi-project support.

# cypress-qase-reporter@3.1.2

## What's new

- Improved handling of skipped tests due to failing beforeEach hooks.

# cypress-qase-reporter@3.1.1

## What's new

- Fixed an issue where the reporter was not reporting skipped tests due to failing beforeEach hooks.

# cypress-qase-reporter@3.1.0

## What's new

- Added support for Cucumber steps reporting for `@badeball/cypress-cucumber-preprocessor`.
- Added `addCucumberStep` function to manually add a Cucumber step to Qase report.

# cypress-qase-reporter@3.0.3

## What's new

- Added support for status filter in the test run.
- Improved error handling.

# cypress-qase-reporter@3.0.2

## What's new

- Fixed an issue where video attachments were not uploaded for tests located in subdirectories.

# cypress-qase-reporter@3.0.0-beta.1

## What's new

- Added support for video attachments.
- Changed reporter configuration in `cypress.config.js` file.

# cypress-qase-reporter@2.3.0

## What's new

- Updated to the latest minor version of the common package for improved compatibility and features.
- Fixed all ESLint warnings across the project to ensure code quality and maintainability.

# cypress-qase-reporter@2.2.10

## What's new

Enhanced handling of start and end times for tests and steps, ensuring greater accuracy in reporting.

# cypress-qase-reporter@2.2.8

## What's new

Fixed an issue where attachments were not properly linked to failed tests on Windows.

# cypress-qase-reporter@2.2.7

## What's new

Fixed an issue where the reporter got error if screenshot folder was not exist.

# cypress-qase-reporter@2.2.6

## What's new

Fixed an issue where screenshots for failed tests were not attached if the tests were located in subdirectories.

# cypress-qase-reporter@2.2.5

## What's new

Support Cucumber tests in Cypress with the `cypress-cucumber-preprocessor` plugin.

# cypress-qase-reporter@2.2.4

## What's new

Fixed an issue with screenshots not being uploaded to Qase for failed tests.

# cypress-qase-reporter@2.2.3

## What's new

Fixed an issue with the `@cypress/grep` plugin. When the `grepOmitFiltered` option is set to `true`, the reporter
encounters an error.

```log
Cannot set properties of undefined (setting 'title')
```

# cypress-qase-reporter@2.2.2

## What's new

Fixed an issue with metadata. When specifying the path to the Cypress config located outside the root directory,
metadata was not added to the test case.

# cypress-qase-reporter@2.2.1

## What's new

When specifying test names, QaseIDs are now excluded from the final test name.

```js
// The test name will be 'Example', not 'Example (Qase ID: 1)'
qase(1, it('Example', () => {
    expect(true).to.equal(true);
  })
);
```

# cypress-qase-reporter@2.2.0

## What's new

Minor release of the Cypress reporter package

# cypress-qase-reporter@2.2.0-beta.3

## What's new

Added the ability to add attachments to tests or steps:

- `qase.attach` - add an attachment to test or step

```ts
it('test', () => {
  qase.attach({ paths: '/path/to/file' });
  qase.step('Step 1', () => {
    cy.visit('https://example.com');
    qase.attach({ name: 'attachment.txt', content: 'Hello, world!', contentType: 'text/plain' });
  });
});
```

# cypress-qase-reporter@2.2.0-beta.2

## What's new

Added the ability to add steps in tests:

- `qase.step` - add a step to the test

```ts
it('test', () => {
  qase.step('Step 1', () => {
    cy.visit('https://example.com');
  });
});
```

# cypress-qase-reporter@2.2.0-beta.1

## What's new

Added the ability to specify a test metadata in tests:

- `qase.title` - set the test title
- `qase.fields` - set the test fields
- `qase.suite` - set the test suite
- `qase.comment` - set the test comment
- `qase.parameters` - set the test parameters
- `qase.groupParameters` - set the test group parameters
- `qase.ignore` - ignore the test in Qase

```ts
it('test', () => {
  qase.title('Title');
  qase.fields({ field: 'value' });
  qase.suite('Suite');
  qase.comment('Comment');
  qase.parameters({ param: 'value' });
  qase.groupParameters({ param: 'value' });
  qase.ignore();

  cy.visit('https://example.com');
});
```

# cypress-qase-reporter@2.1.0

## What's new

Minor release of the Cypress reporter package

# cypress-qase-reporter@2.1.0-beta.3

## What's new

Fixed an issue with the reporter completing the test run after each file with tests.

# cypress-qase-reporter@2.1.0-beta.1

## What's new

- fixed an issue with the reporter completing the test run before all results are sent to Qase
- fixed an issue with the reporter not sending all results to Qase

Need to add the following to the `cypress.config.js` file:

```diff
...
  e2e: {
    setupNodeEvents(on, config) {
+      require('cypress-qase-reporter/plugin')(on, config);
    }
  }
...
```

# cypress-qase-reporter@2.0.3

## What's new

Cypress doesn't finish the process after the last test.
The reporter will wait for all results to be sent to Qase and will not block the process after sending.

# cypress-qase-reporter@2.0.2

## What's new

1. Cypress kills the process after the last tests.
   The reporter will wait for all results to be sent to Qase and will not block the process after sending.

2. The reporter will collect suites and add them to results.

# cypress-qase-reporter@2.0.1

## What's new

The reporter would mark the test as blocked if the test was skipped in Cypress.
Now, the reporter will mark the test as skipped.

# cypress-qase-reporter@2.0.0

## What's new

This is the first release in the 2.x series of the Cypress reporter.
It brings new and more flexible configs, uploading results in parallel with running tests,
and other powerful features.

This changelog entry will be updated soon.
For more information about the new features and a guide for migration from v1, refer to the
[reporter documentation](https://github.com/qase-tms/qase-javascript/tree/main/qase-cypress#readme)

# cypress-qase-reporter@2.0.0-beta.3

Fixed an issue with multiple test runs created when Cypress is running
multiple tests in parallel.

# cypress-qase-reporter@2.0.0-beta.2

First major beta release for the version 2 series of the Qase Cypress reporter.
