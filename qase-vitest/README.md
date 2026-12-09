# [Qase TestOps](https://qase.io) Vitest Reporter

[![License](https://lxgaming.github.io/badges/License-Apache%202.0-blue.svg)](https://www.apache.org/licenses/LICENSE-2.0)
[![npm downloads](https://img.shields.io/npm/dm/vitest-qase-reporter.svg)](https://www.npmjs.com/package/vitest-qase-reporter)

Qase Vitest Reporter enables seamless integration between your Vitest tests and [Qase TestOps](https://qase.io), providing automatic test result reporting, test case management, and comprehensive test analytics.

## Features

- Link automated tests to Qase test cases by ID
- Auto-create test cases from your test code
- Report test results with rich metadata (fields, attachments, steps)
- Support for parameterized tests
- Multi-project reporting support
- Flexible configuration (file, environment variables, Vitest config)
- Network Profiler for automatic HTTP request capture

## Installation

```sh
npm install --save-dev vitest-qase-reporter
```

## Quick Start

**1. Create `qase.config.json` in your project root:**

```json
{
  "mode": "testops",
  "testops": {
    "project": "YOUR_PROJECT_CODE",
    "api": {
      "token": "YOUR_API_TOKEN",
      "host": "qase.io"
    }
  }
}
```

If your workspace is on the EU cluster (you open Qase at `app-eu.qase.io`), set `host` to `eu.qase.io`. The default, `qase.io`, is the US cluster.

**2. Add Qase ID to your test:**

```typescript
import { addQaseId } from 'vitest-qase-reporter/vitest';
import { test, expect } from 'vitest';

test(addQaseId('Test name', [1]), () => {
  expect(true).toBe(true);
});
```

**3. Run your tests:**

```sh
npx vitest run
```

## Configuration

The reporter is configured via (in order of priority):

1. **vitest.config.ts** (Vitest-specific, highest priority)
2. **Environment variables** (`QASE_*`)
3. **Config file** (`qase.config.json`)

### Vitest Configuration

Add the reporter to your `vitest.config.ts`:

```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    reporters: [
      'default',
      [
        'vitest-qase-reporter',
        {
          mode: 'testops',
          testops: {
            api: {
              token: 'api_token',
              host: 'qase.io', // 'eu.qase.io' for the EU cluster
            },
            project: 'project_code',
          },
        },
      ],
    ],
  },
});
```

### Minimal Configuration

| Option | Environment Variable | Description |
|--------|---------------------|-------------|
| `mode` | `QASE_MODE` | Set to `testops` to enable reporting |
| `testops.project` | `QASE_TESTOPS_PROJECT` | Your Qase project code |
| `testops.api.token` | `QASE_TESTOPS_API_TOKEN` | Your Qase API token |
| `testops.api.host` | `QASE_TESTOPS_API_HOST` | `qase.io` (US cluster, the default) or `eu.qase.io` (EU cluster). Required if your workspace is on the EU cluster |

### Example `qase.config.json`

```json
{
  "mode": "testops",
  "fallback": "report",
  "testops": {
    "project": "YOUR_PROJECT_CODE",
    "api": {
      "token": "YOUR_API_TOKEN",
      "host": "qase.io"
    },
    "run": {
      "title": "Vitest Automated Run"
    },
    "batch": {
      "size": 100
    }
  },
  "report": {
    "driver": "local",
    "connection": {
      "local": {
        "path": "./build/qase-report",
        "format": "json"
      }
    }
  }
}
```

> **Full configuration reference:** See [qase-javascript-commons](../qase-javascript-commons/README.md) for all available options including logging, status mapping, execution plans, and more.

## Usage

### Link Tests with Test Cases

Associate your tests with Qase test cases using test case IDs:

**Single ID:**
```typescript
import { addQaseId } from 'vitest-qase-reporter/vitest';
import { test, expect } from 'vitest';

test(addQaseId('Test name', [1]), () => {
  expect(true).toBe(true);
});
```

**Multiple IDs:**
```typescript
test(addQaseId('Test covering multiple cases', [1, 2]), () => {
  expect(true).toBe(true);
});
```

### Add Metadata

Enhance your tests with additional information. Wrap the test function in `withQase()` and await the methods of the `qase` object it passes:

```typescript
import { withQase } from 'vitest-qase-reporter/vitest';
import { test, expect } from 'vitest';

test('Test with metadata', withQase(async ({ qase }) => {
  await qase.title('Custom test title');

  await qase.fields({
    severity: 'critical',
    priority: 'high',
    layer: 'api',
    description: 'Tests core authentication flow',
  });

  await qase.suite('Authentication\tLogin');

  expect(true).toBe(true);
}));
```

### Ignore Tests

The Vitest reporter has no `ignore()` method: every test that runs is reported. Use `test.skip` (reported as skipped) or exclude the file from the Vitest run to keep a test out of Qase.

### Test Result Statuses

| Vitest Result | Qase Status |
|---------------|-------------|
| Passed | Passed |
| Failed | Failed |
| Skipped | Skipped |

A test retried with `retry` or run again with `repeats` is reported once, with the status of its last attempt. Steps and metadata set through `withQase` come from that attempt only.

> For more usage examples, see the [Usage Guide](docs/usage.md).

## Running Tests

**Basic test execution:**
```sh
npx vitest run
```

**With environment variables:**
```sh
QASE_MODE=testops npx vitest run
```

**With reporter enabled via config:**
```sh
npx vitest run --reporter=vitest-qase-reporter
```

**Watch mode (note: reporting happens on full run completion):**
```sh
npx vitest
```

**Only the tests of a Qase test plan** (see [Running a Qase Test Plan](docs/TEST_PLAN.md)):
```sh
QASE_TESTOPS_PLAN_ID=12 QASE_TESTOPS_PLAN_FILTER=true npx vitest run
```

> **Note:** Vitest is ESM-first and uses a Jest-compatible test API, but the Qase helpers differ from the Jest reporter: use `addQaseId()` for IDs and `withQase()` for metadata.

## Network Profiler

The Network Profiler automatically captures outgoing HTTP requests made during test execution and reports them as REQUEST-type steps in Qase TestOps.

**Additional setup:** Add the profiler setup file to your Vitest configuration:

```typescript
// vitest.config.ts
export default defineConfig({
  test: {
    setupFiles: ['vitest-qase-reporter/setup'],
  },
});
```

**Enable in `qase.config.json`:**

```json
{
  "profilers": ["network"],
  "networkProfiler": {
    "skip_domains": ["analytics.example.com"],
    "track_on_fail": true
  }
}
```

or in the reporter options in `vitest.config.ts`:

```typescript
reporters: [
  'default',
  ['vitest-qase-reporter', {
    profilers: ['network'],
    networkProfiler: { skip_domains: ['analytics.example.com'] },
  }],
],
```

| Option | Description | Default |
|--------|-------------|---------|
| `profilers` | Array of profilers to enable. Use `["network"]` for HTTP capture | `[]` |
| `networkProfiler.skip_domains` | Domains to exclude from profiling | `[]` |
| `networkProfiler.track_on_fail` | Capture response body for failed requests (status >= 400) | `true` |

> Requests to `qase.io` are always excluded automatically.

## Requirements

- Node.js >= 18
- Vitest >= 3.0.0 (tested with 3.x, 4.x and 5.x)

## Documentation

| Guide | Description |
|-------|-------------|
| [Usage Guide](docs/usage.md) | Complete usage reference with all methods and options |
| [Attachments](docs/ATTACHMENTS.md) | Adding screenshots, logs, and files to test results |
| [Steps](docs/STEPS.md) | Defining test steps for detailed reporting |
| [Multi-Project Support](docs/MULTI_PROJECT.md) | Reporting to multiple Qase projects |
| [Running a Test Plan](docs/TEST_PLAN.md) | Running only the tests of a Qase test plan |
| [Upgrade Guide](docs/UPGRADE.md) | Migration guide for breaking changes |

## Examples

See the [examples directory](../examples/) for complete working examples.

## License

Apache License 2.0. See [LICENSE](LICENSE) for details.
