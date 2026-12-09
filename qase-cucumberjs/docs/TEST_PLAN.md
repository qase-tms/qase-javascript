# Running a Qase Test Plan

A Qase test plan lists the test cases to run. With the plan filter on, Cucumber runs only the scenarios linked to the cases of the plan. The other scenarios are not executed, and nothing is sent to Qase for them.

The filter is a Cucumber plugin shipped with the reporter. Before Cucumber runs the scenarios, the plugin loads the plan from Qase and drops every scenario whose Qase ID tags do not match it.

## Setup

**1. Add the plugin to your Cucumber config** (requires `@cucumber/cucumber` 12.5 or later):

```javascript
// cucumber.mjs
export default {
  paths: ['features/**/*.feature'],
  import: ['features/support/**/*.js'],
  format: ['cucumberjs-qase-reporter'],
  plugin: ['cucumberjs-qase-reporter/plan'],
};
```

```javascript
// cucumber.js (CommonJS)
module.exports = {
  default: {
    require: ['features/support/**/*.js'],
    format: ['cucumberjs-qase-reporter'],
    plugin: ['cucumberjs-qase-reporter/plan'],
  },
};
```

or on the command line:

```sh
npx cucumber-js --plugin cucumberjs-qase-reporter/plan -f cucumberjs-qase-reporter
```

The plugin does nothing while the plan filter is off, so it can stay in the config for every run.

**2. Turn the filter on** in `qase.config.json`:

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

```sh
QASE_TESTOPS_PLAN_ID=12 QASE_TESTOPS_PLAN_FILTER=true npx cucumber-js
```

| Option | Environment variable | Description |
|--------|----------------------|-------------|
| `testops.plan.id` | `QASE_TESTOPS_PLAN_ID` | ID of the test plan |
| `testops.plan.filter` | `QASE_TESTOPS_PLAN_FILTER` | Run only the scenarios of the plan. Default: `false` |
| `testops.plan.includeTestsWithoutId` | `QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID` | Also run scenarios without a Qase ID. Default: `false` |

Loading the plan needs `testops.project` and `testops.api.token` in any `mode`. The plugin reads its settings from `qase.config.json` and `QASE_*` variables only; settings passed in `formatOptions` reach the reporter but not the plugin.

## How scenarios are matched

A scenario runs when one of its Qase IDs is a case of the plan. The IDs come from the Gherkin tags the reporter already reads:

```gherkin
Feature: Checkout

  @QaseID=1
  Scenario: Pay by card
    Given a cart with one item
    When I pay by card
    Then the order is placed

  @QaseID=2,3
  Scenario: Pay with a gift card
    Given a cart with one item
    When I pay with a gift card
    Then the order is placed

  @Q-4
  Scenario: Pay by invoice
    Given a cart with one item
    When I pay by invoice
    Then the order is placed
```

With a plan of cases 1 and 3:

- `Pay by card` runs.
- `Pay with a gift card` runs, because case 3 is in the plan. Its result is sent to case 3 only.
- `Pay by invoice` does not run.

Tags work wherever Gherkin allows them: a tag on a `Feature` or `Rule` applies to all of its scenarios, and a tag on an `Examples` block applies to the rows of that block only.

### Scenarios without a Qase ID

Scenarios without a Qase ID tag do not run. To run them as well, for example a scenario that sets up data, turn on `includeTestsWithoutId`:

```json
{
  "testops": {
    "plan": { "id": 12, "filter": true, "includeTestsWithoutId": true }
  }
}
```

or `QASE_TESTOPS_PLAN_INCLUDE_TESTS_WITHOUT_ID=true`. Their results are reported as usual.

## Combining with Cucumber's own filtering

The plan filter is applied after Cucumber's own selection, so a scenario runs only when both select it:

- `--tags`, `--name`, feature paths and `file:line` narrow the run further.
- `--parallel`: the plan is loaded once, in the main process, and workers receive only the planned scenarios.
- `--retry`: a retried scenario is reported once, with its final status.
- `--shard`: shards are cut before the plan filter, so the shards together run exactly the planned scenarios, but they can be uneven in size.

Excluded scenarios do not appear in the run at all: Cucumber's summary does not count them, and the reporter sends nothing for them.

## Limitations

- **Cucumber 12.5 or later.** Older versions ignore the `plugin` option. The reporter then logs a warning that the scenarios were not filtered, and all scenarios run; results of scenarios outside the plan are still not sent to Qase.
- **Only tags count.** The plan is matched against the tags in the feature files. An ID that is known only while a scenario runs cannot be used to select it.
- **Plan load failure stops the run.** If the plan cannot be loaded (wrong plan ID, no access, network error), Cucumber stops before running any scenario with `Plugin "cucumberjs-qase-reporter/plan" errored when trying to init` followed by the reason, and exits with code 1.
- **Empty selection.** When no scenario matches the plan, Cucumber runs 0 scenarios and exits with code 0.
- **Not supported in `testops_multi` mode.**

## Troubleshooting

**All scenarios run, and the reporter logs "testops.plan.filter is on, but the scenarios were not filtered by the test plan".**
Check that the plugin is in the `plugin` list of the config profile you run (or passed with `--plugin`), that `npx cucumber-js --version` prints 12.5 or later, and that the plan settings are in `qase.config.json` or `QASE_*` variables rather than in `formatOptions`.

**`Plugin "cucumberjs-qase-reporter/plan" errored when trying to init`.**
The plan could not be loaded; the reason follows the message. Check `testops.plan.id`, `testops.project`, the API token and, on the EU cluster, `testops.api.host`.

**A scenario of the plan does not run.**
Check that its Qase ID tag is spelled as the reporter expects (`@QaseID=12`, `@QaseID=12,13`, `@Q-12`) and that no `--tags` or `--name` filter excludes it.

**`Failed to import plugin cucumberjs-qase-reporter/plan`.**
Cucumber imports the plugin from its own location, so `cucumberjs-qase-reporter` must be installed in the same project as `@cucumber/cucumber`.
