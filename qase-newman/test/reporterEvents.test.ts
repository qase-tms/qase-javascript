/* eslint-disable */
import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { EventEmitter } from 'events';
import { Collection, Item } from 'postman-collection';

// Real commons status and signature helpers; only the Qase upstream is replaced.
const upstream = {
  startTestRun: jest.fn(),
  addTestResult: jest.fn(async (_result: any) => undefined),
  publish: jest.fn(async () => undefined),
  isCaptureLogs: jest.fn(() => false),
};

jest.mock('qase-javascript-commons', () => {
  const actual = jest.requireActual<typeof import('qase-javascript-commons')>('qase-javascript-commons');
  return {
    ...actual,
    QaseReporter: { getInstance: jest.fn(() => upstream) },
    ConfigLoader: jest.fn().mockImplementation(() => ({ load: () => ({}) })),
  };
});

import { NewmanQaseReporter } from '../src/reporter';

const collectionWith = (...items: any[]) => new Collection({ info: { name: 'C' }, item: items });

const itemDef = (name: string, test: string[] = [], prerequest: string[] = []) => ({
  name,
  request: { method: 'GET', url: 'http://localhost/x' },
  event: [
    { listen: 'test', script: { exec: test } },
    { listen: 'prerequest', script: { exec: prerequest } },
  ],
});

// Replays the events newman emits for one item.
const runItem = (
  emitter: EventEmitter,
  item: Item,
  opts: {
    iteration?: number;
    skipRequest?: boolean;
    requestError?: Error;
    scriptError?: Error;
    assertionError?: Error;
    assertions?: { name: string; error?: Error; skipped?: boolean }[];
    console?: { level: string; messages: unknown[] }[];
  } = {},
) => {
  const cursor = { iteration: opts.iteration ?? 0 };
  emitter.emit('beforeItem', null, { item, cursor });
  for (const c of opts.console ?? []) emitter.emit('console', null, { cursor, ...c });
  if (opts.scriptError) emitter.emit('script', opts.scriptError, { item, cursor });
  if (!opts.skipRequest) {
    emitter.emit('request', opts.requestError ?? null, { item, cursor });
    if (opts.assertionError) emitter.emit('assertion', opts.assertionError, { item, cursor, assertion: 'check' });
    for (const a of opts.assertions ?? []) {
      emitter.emit('assertion', a.error ?? null, { item, cursor, assertion: a.name, skipped: a.skipped ?? false });
    }
  }
  emitter.emit('item', null, { item, cursor });
};

const lastResult = () => {
  const calls = upstream.addTestResult.mock.calls;
  return calls[calls.length - 1]![0];
};

describe('NewmanQaseReporter result status and identity', () => {
  let emitter: EventEmitter;

  const start = (iterationData: any[] = []) => {
    emitter = new EventEmitter();
    new NewmanQaseReporter(emitter, {} as any, { iterationData } as any);
  };

  beforeEach(() => {
    jest.clearAllMocks();
    start();
  });

  it('reports a passing request as passed', () => {
    const item = collectionWith(itemDef('ok')).items.idx(0) as Item;
    runItem(emitter, item);
    expect(lastResult().execution.status).toBe('passed');
  });

  it('reports a request skipped with pm.execution.skipRequest() as skipped', () => {
    const item = collectionWith(itemDef('skipped')).items.idx(0) as Item;
    runItem(emitter, item, { skipRequest: true });
    expect(lastResult().execution.status).toBe('skipped');
  });

  it('reports a script error as invalid, with its message', () => {
    const item = collectionWith(itemDef('script error')).items.idx(0) as Item;
    runItem(emitter, item, { scriptError: new ReferenceError('undefinedFn is not defined') });
    expect(lastResult().execution.status).toBe('invalid');
    expect(lastResult().message).toContain('undefinedFn is not defined');
  });

  it('reports a request error as invalid, with its message', () => {
    const item = collectionWith(itemDef('request error')).items.idx(0) as Item;
    runItem(emitter, item, { requestError: new Error('connect ECONNREFUSED 127.0.0.1:1') });
    expect(lastResult().execution.status).toBe('invalid');
    expect(lastResult().message).toContain('ECONNREFUSED');
  });

  it('keeps a failed assertion as failed', () => {
    const item = collectionWith(itemDef('assertion')).items.idx(0) as Item;
    const err: any = { name: 'AssertionError', message: 'expected 200 to be 404', stack: 'AssertionError: expected 200 to be 404' };
    runItem(emitter, item, { assertionError: err });
    expect(lastResult().execution.status).toBe('failed');
  });

  it('reports each pm.test() of a request as a step of its one result', () => {
    const item = collectionWith(itemDef('steps')).items.idx(0) as Item;
    const err: any = { name: 'AssertionError', message: 'expected 200 to be 404', stack: 'AssertionError' };
    runItem(emitter, item, {
      assertions: [
        { name: 'Status code is 200' },
        { name: 'Body has id', error: err },
        { name: 'Not ready yet', skipped: true },
      ],
    });
    expect(upstream.addTestResult).toHaveBeenCalledTimes(1);
    const steps = lastResult().steps;
    expect(steps.map((st: any) => [st.data.action, st.execution.status])).toEqual([
      ['Status code is 200', 'passed'],
      ['Body has id', 'failed'],
      ['Not ready yet', 'skipped'],
    ]);
    expect(lastResult().execution.status).toBe('failed');
  });

  it('sends a request without pm.test() with no steps', () => {
    const item = collectionWith(itemDef('no tests')).items.idx(0) as Item;
    runItem(emitter, item);
    expect(lastResult().steps).toEqual([]);
  });

  it('accepts space separated ids in `// qase: 4 5 6`', () => {
    const item = collectionWith(itemDef('ids', ['// qase: 4 5 6'])).items.idx(0) as Item;
    runItem(emitter, item);
    expect(lastResult().testops_id).toEqual([4, 5, 6]);
  });

  it('keeps the original case of parameter names and values', () => {
    start([{ UserName: 'Alice' }]);
    const item = collectionWith(itemDef('params', ['// qase.parameters: UserName'])).items.idx(0) as Item;
    runItem(emitter, item);
    expect(lastResult().params).toEqual({ UserName: 'Alice' });
  });

  it('gives each data-driven iteration its own signature', () => {
    start([{ user: 'alice' }, { user: 'bob' }]);
    const item = collectionWith(itemDef('params', ['// qase.parameters: user'])).items.idx(0) as Item;
    runItem(emitter, item, { iteration: 0 });
    const first = lastResult().signature;
    runItem(emitter, item, { iteration: 1 });
    const second = lastResult().signature;
    expect(first).not.toBe(second);
    expect(second).toContain('bob');
  });
});

describe('NewmanQaseReporter captureLogs', () => {
  let emitter: EventEmitter;

  beforeEach(() => {
    jest.clearAllMocks();
    emitter = new EventEmitter();
    new NewmanQaseReporter(emitter, {} as any, { iterationData: [] } as any);
  });

  const logOf = (result: any) => result.attachments.find((a: any) => a.file_name === 'console.log');

  it('attaches the console output of a request to its result', () => {
    upstream.isCaptureLogs.mockReturnValue(true);
    const items = collectionWith(itemDef('first'), itemDef('second')).items;
    runItem(emitter, items.idx(0) as Item, {
      console: [
        { level: 'log', messages: ['user', { id: 1 }] },
        { level: 'warn', messages: ['slow'] },
      ],
    });
    const first = lastResult();
    runItem(emitter, items.idx(1) as Item);
    const second = lastResult();

    const log = logOf(first);
    expect(log.mime_type).toBe('text/plain');
    expect(log.content).toBe("[log] user { id: 1 }\n[warn] slow\n");
    expect(log.size).toBe(Buffer.byteLength(log.content));
    expect(logOf(second)).toBeUndefined();
  });

  it('attaches nothing when captureLogs is off', () => {
    upstream.isCaptureLogs.mockReturnValue(false);
    const item = collectionWith(itemDef('first')).items.idx(0) as Item;
    runItem(emitter, item, { console: [{ level: 'log', messages: ['hidden'] }] });
    expect(logOf(lastResult())).toBeUndefined();
  });
});
