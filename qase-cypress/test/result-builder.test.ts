/* eslint-disable */
import { describe, expect, it, beforeEach } from '@jest/globals';
import type { Suite, Test } from 'mocha';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
  StepStatusEnum,
  TestStatusEnum,
} from 'qase-javascript-commons';
import { ResultBuilder, BuildArgs, BuildSkippedArgs } from '../src/result-builder';
import { StepConverter } from '../src/step-converter';
import type { Metadata } from '../src/metadata/models';
import type { ReporterOptionsType } from '../src/options';

function makeTest(opts: { title: string; state?: string; err?: { message: string; stack?: string }; suiteTitlePath?: string[]; file?: string }): Test {
  const parent = opts.suiteTitlePath
    ? ({
        titlePath: () => opts.suiteTitlePath!,
        file: opts.file,
        parent: undefined,
      } as unknown as Suite)
    : undefined;
  return {
    title: opts.title,
    state: opts.state,
    err: opts.err,
    parent,
  } as unknown as Test;
}

function emptyMetadata(): Metadata {
  return {
    title: undefined,
    fields: {},
    parameters: {},
    groupParams: {},
    ignore: false,
    suite: undefined,
    comment: undefined,
    steps: [],
    cucumberSteps: [],
    currentStepId: undefined,
    attachments: [],
    stepAttachments: {},
  } as unknown as Metadata;
}

function defaultArgs(over: Partial<BuildArgs> = {}): BuildArgs {
  return {
    test: makeTest({ title: 'login', state: 'passed', suiteTitlePath: ['Auth', 'login'], file: '/tests/auth.spec.ts' }),
    metadata: emptyMetadata(),
    screenshotsFolder: undefined,
    testBeginTime: 1000,
    isCucumber: false,
    options: {} as ReporterOptionsType,
    ...over,
  };
}

describe('ResultBuilder.build', () => {
  let builder: ResultBuilder;

  beforeEach(() => {
    builder = new ResultBuilder(new StepConverter());
  });

  it('returns null when metadata.ignore is true', () => {
    const args = defaultArgs({ metadata: { ...emptyMetadata(), ignore: true } });
    expect(builder.build(args)).toBeNull();
  });

  it('sets muted to true when metadata.mute is true', () => {
    const args = defaultArgs({ metadata: { ...emptyMetadata(), mute: true } });
    expect(builder.build(args)?.muted).toBe(true);
  });

  it('sets muted to false when mute was not called', () => {
    expect(builder.build(defaultArgs())?.muted).toBe(false);
  });

  it('uses metadata.title when present, otherwise removes Qase IDs from test.title', () => {
    const args1 = defaultArgs({ metadata: { ...emptyMetadata(), title: 'override' } });
    expect(builder.build(args1)?.title).toBe('override');

    const args2 = defaultArgs({ test: makeTest({ title: 'login (Qase ID: 1)' }) });
    expect(builder.build(args2)?.title).toBe('login');
  });

  it('extracts testops_id from a (Qase ID: 1,2) title when no metadata or annotations', () => {
    const args = defaultArgs({ test: makeTest({ title: 'login (Qase ID: 1,2)' }) });
    const r = builder.build(args)!;
    expect(r.testops_id).toEqual([1, 2]);
  });

  it('combines metadata.comment with test.err.message into the message field', () => {
    const args = defaultArgs({
      test: makeTest({ title: 't', state: 'failed', err: { message: 'boom' } }),
      metadata: { ...emptyMetadata(), comment: 'note' },
    });
    const r = builder.build(args)!;
    expect(r.message).toContain('note');
    expect(r.message).toContain('boom');
  });

  it('uses metadata.suite as a single-element relations.suite when present', () => {
    const args = defaultArgs({ metadata: { ...emptyMetadata(), suite: 'Custom' } });
    const r = builder.build(args)!;
    expect((r.relations as any).suite.data).toEqual([{ title: 'Custom', public_id: null }]);
  });

  it('falls back to test.parent.titlePath() for relations.suite when metadata.suite is empty', () => {
    const args = defaultArgs({ test: makeTest({ title: 't', suiteTitlePath: ['A', 'B'] }) });
    const r = builder.build(args)!;
    expect((r.relations as any).suite.data).toEqual([
      { title: 'A', public_id: null },
      { title: 'B', public_id: null },
    ]);
  });

  it('produces steps from metadata.steps via StepConverter.getSteps', () => {
    const args = defaultArgs({
      metadata: {
        ...emptyMetadata(),
        steps: [{ id: 's1', name: 'click', timestamp: 100 } as any],
        stepAttachments: {},
      },
    });
    const r = builder.build(args)!;
    expect(r.steps).toHaveLength(1);
    expect(r.steps[0]?.id).toBe('s1');
  });

  it('appends cucumber steps when isCucumber is true and metadata.cucumberSteps is non-empty', () => {
    const args = defaultArgs({
      test: makeTest({ title: 'login', state: 'passed', suiteTitlePath: ['Auth', 'login'] }),
      isCucumber: true,
      metadata: {
        ...emptyMetadata(),
        cucumberSteps: [{ id: 'c1', name: 'Given x', timestamp: 50 } as any],
      },
    });
    const r = builder.build(args)!;
    expect(r.steps.find((s: any) => s.id === 'c1')).toBeDefined();
  });

  it('sends the scenario\'s plain Gherkin tags as Qase tags', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qase-cypress-'));
    const feature = path.join(dir, 'login.feature');
    fs.writeFileSync(feature, 'Feature: Login\n\n  @smoke @QaseID=5\n  @wip\n  Scenario: login\n    Given x\n');
    const args = defaultArgs({
      test: makeTest({ title: 'login', state: 'passed', suiteTitlePath: ['Login', 'login'], file: feature }),
      isCucumber: true,
      metadata: {
        ...emptyMetadata(),
        tags: ['api', 'smoke'],
        cucumberSteps: [{ id: 'c1', name: 'Given x', timestamp: 50 } as any],
      },
    });
    const r = builder.build(args)!;
    fs.rmSync(dir, { recursive: true, force: true });
    expect(r.tags).toEqual(['api', 'smoke', 'wip']);
  });

  it('attaches the browser logs of the test as stdout.log and stderr.log', () => {
    const args = defaultArgs({
      metadata: { ...emptyMetadata(), logs: { stdout: 'cy.log text\n', stderr: '' } },
    });
    const r = builder.build(args)!;
    const logs = r.attachments.filter((a: any) => a.file_name.endsWith('.log'));
    expect(logs.map((a: any) => [a.file_name, a.content, a.size])).toEqual([['stdout.log', 'cy.log text\n', 12]]);
  });

  it('marks a test that passed on a retry as flaky when markAsFlaky is on', () => {
    const retried = (state: string) => Object.assign(makeTest({ title: 't', state }), { _currentRetry: 1 });
    expect(builder.build(defaultArgs({ test: retried('passed'), markAsFlaky: true }))!.fields).toEqual({ is_flaky: 'true' });
    expect(builder.build(defaultArgs({ test: retried('passed') }))!.fields).toEqual({});
    expect(builder.build(defaultArgs({ test: retried('failed'), markAsFlaky: true }))!.fields).toEqual({});
    expect(builder.build(defaultArgs({ test: makeTest({ title: 't', state: 'passed' }), markAsFlaky: true }))!.fields).toEqual({});
  });

  it('maps test.state via determineTestStatus', () => {
    const passedArgs = defaultArgs({ test: makeTest({ title: 't', state: 'passed' }) });
    expect(builder.build(passedArgs)?.execution.status).toBe(TestStatusEnum.passed);
    const failedArgs = defaultArgs({ test: makeTest({ title: 't', state: 'failed', err: { message: 'expected x to equal y' } }) });
    expect(builder.build(failedArgs)?.execution.status).toBe(TestStatusEnum.failed);
  });

  it('computes signature with normalized suites and parameters', () => {
    const args = defaultArgs({
      test: makeTest({ title: 'login', suiteTitlePath: ['Auth Suite'], file: '/x/y.spec.ts' }),
      metadata: { ...emptyMetadata(), parameters: { user: 'admin' } },
    });
    const r = builder.build(args)!;
    expect(typeof r.signature).toBe('string');
    expect(r.signature.length).toBeGreaterThan(0);
  });
});

describe('ResultBuilder.buildSkipped', () => {
  let builder: ResultBuilder;

  beforeEach(() => {
    builder = new ResultBuilder(new StepConverter());
  });

  it('returns a skipped status result', () => {
    const test = makeTest({ title: 't', suiteTitlePath: ['Auth', 't'] });
    const opts: BuildSkippedArgs = { test, screenshotsFolder: undefined, testBeginTime: 1000 };
    const r = builder.buildSkipped(opts);
    expect(r.execution.status).toBe(TestStatusEnum.skipped);
    expect(r.execution.duration).toBe(0);
  });

  it('extracts ids from a (Qase ID: 5) title even without metadata', () => {
    const test = makeTest({ title: 'foo (Qase ID: 5)' });
    const r = builder.buildSkipped({ test, screenshotsFolder: undefined, testBeginTime: 1000 });
    expect(r.testops_id).toBe(5);
  });

  it('builds relations.suite from test.parent.titlePath() when present', () => {
    const test = makeTest({ title: 't', suiteTitlePath: ['Outer', 'Inner', 't'] });
    const r = builder.buildSkipped({ test, screenshotsFolder: undefined, testBeginTime: 1000 });
    expect((r.relations as any).suite.data).toEqual([
      { title: 'Outer', public_id: null },
      { title: 'Inner', public_id: null },
      { title: 't', public_id: null },
    ]);
  });

  it('produces no steps and no attachments when screenshotsFolder is undefined', () => {
    const test = makeTest({ title: 't' });
    const r = builder.buildSkipped({ test, screenshotsFolder: undefined, testBeginTime: 1000 });
    expect(r.steps).toEqual([]);
    expect(r.attachments).toEqual([]);
  });
});
