/* eslint-disable */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { Collection } from 'postman-collection';

const loadTestPlanFilter = jest.fn<(...args: unknown[]) => Promise<unknown>>();

jest.mock('qase-javascript-commons', () => ({
  ...jest.requireActual<object>('qase-javascript-commons'),
  loadTestPlanFilter: (...args: unknown[]) => loadTestPlanFilter(...args),
}));

import { TestPlanFilter } from 'qase-javascript-commons';
import { filterCollection, pruneCollection } from '../src/plan';
import { main } from '../src/plan-cli';

const request = (name: string, ...exec: string[]) => ({
  name,
  request: { method: 'GET', url: 'http://localhost/' },
  event: [
    { listen: 'prerequest', script: { exec: ['// qase: 1'] } },
    { listen: 'test', script: { exec } },
  ],
});

const collection = () => ({
  info: { name: 'API', schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json' },
  item: [
    request('planned', '// qase: 1', 'pm.test("ok", () => {});'),
    request('unplanned', '// qase: 2'),
    request('multi', '// Qase: 4, 3'),
    request('eleven', '// qase: 11'),
    request('login'),
    {
      name: 'Users',
      event: [{ listen: 'test', script: { exec: ['// qase: 1'] } }],
      item: [request('nested planned', '// qase: 3'), request('nested out', '// qase: 5')],
    },
    { name: 'Empty after filter', item: [request('deep out', '// qase: 6')] },
  ],
});

const names = (items: any[] = []): string[] => items.flatMap((i) => (i.item ? [`${i.name}/`, ...names(i.item).map((n) => `${i.name}/${n}`)] : [i.name]));

describe('pruneCollection', () => {
  it('keeps the requests of the plan and drops the folders left empty', () => {
    const pruned = pruneCollection(collection(), new TestPlanFilter(5, [1, 3]));
    expect(names(pruned.item)).toEqual(['planned', 'multi', 'Users/', 'Users/nested planned']);
    expect(pruned['info']).toEqual(collection().info);
  });

  it('reads IDs only from the test script of the request itself', () => {
    const pruned = pruneCollection(collection(), new TestPlanFilter(5, [1]));
    expect(names(pruned.item)).toEqual(['planned']);
  });

  it('keeps requests without an ID when the plan includes them', () => {
    const pruned = pruneCollection(collection(), new TestPlanFilter(5, [3], true));
    expect(names(pruned.item)).toEqual(['multi', 'login', 'Users/', 'Users/nested planned']);
  });

  it('reads a test script stored as one string', () => {
    const json = { item: [{ name: 'one', event: [{ listen: 'test', script: { exec: 'const a = 1;\n// qase: 7' } }] }] };
    expect(names(pruneCollection(json, new TestPlanFilter(5, [7])).item)).toEqual(['one']);
  });
});

describe('filterCollection', () => {
  beforeEach(() => {
    loadTestPlanFilter.mockReset();
  });

  it('returns the collection unchanged when the plan filter is off', async () => {
    loadTestPlanFilter.mockResolvedValue(undefined);
    const json = collection();
    expect(await filterCollection(json)).toBe(json);
  });

  it('accepts a file path and a postman-collection object', async () => {
    loadTestPlanFilter.mockResolvedValue(new TestPlanFilter(5, [1]));
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'qase-plan-')), 'c.json');
    fs.writeFileSync(file, JSON.stringify(collection()));

    expect(names((await filterCollection(file)).item)).toEqual(['planned']);
    expect(names((await filterCollection(new Collection(collection() as any))).item)).toEqual(['planned']);
  });

  it('passes the options to the plan loader', async () => {
    loadTestPlanFilter.mockResolvedValue(undefined);
    const options = { testops: { plan: { id: 5, filter: true } } };
    await filterCollection(collection(), options);
    expect(loadTestPlanFilter).toHaveBeenCalledWith(options);
  });

  it('rejects a URL', async () => {
    await expect(filterCollection('https://example.com/c.json')).rejects.toThrow('not a URL');
  });

  it('fails when the plan cannot be loaded', async () => {
    loadTestPlanFilter.mockRejectedValue(new Error('Cannot load Qase test plan 5'));
    await expect(filterCollection(collection())).rejects.toThrow('Cannot load Qase test plan 5');
  });
});

describe('qase-newman-plan', () => {
  beforeEach(() => {
    loadTestPlanFilter.mockReset();
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  const files = () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qase-plan-'));
    const source = path.join(dir, 'collection.json');
    fs.writeFileSync(source, JSON.stringify(collection()));
    return { source, output: path.join(dir, 'planned.json') };
  };

  it('writes the filtered collection', async () => {
    loadTestPlanFilter.mockResolvedValue(new TestPlanFilter(5, [1, 3]));
    const { source, output } = files();
    expect(await main([source, output])).toBe(0);
    expect(names(JSON.parse(fs.readFileSync(output, 'utf8')).item)).toEqual(['planned', 'multi', 'Users/', 'Users/nested planned']);
    expect(console.log).toHaveBeenCalledWith(`qase: wrote ${output} with 3 of 8 requests`);
  });

  it('exits with 1 when the plan cannot be loaded', async () => {
    loadTestPlanFilter.mockRejectedValue(new Error('Cannot load Qase test plan 5'));
    const { source, output } = files();
    expect(await main([source, output])).toBe(1);
    expect(console.error).toHaveBeenCalledWith('qase: Cannot load Qase test plan 5');
    expect(fs.existsSync(output)).toBe(false);
  });

  it('prints the usage without both paths', async () => {
    expect(await main(['only-one.json'])).toBe(1);
    expect(await main(['--help'])).toBe(0);
  });
});
