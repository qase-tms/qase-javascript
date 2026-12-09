import { readFile } from 'fs/promises';
import { loadTestPlanFilter } from 'qase-javascript-commons';
import type { TestPlanFilter } from 'qase-javascript-commons';
import { MetadataExtractor } from './modules/metadataExtractor';

/** A request or folder of a Postman collection (v2.x JSON). */
export interface CollectionItem {
  name?: string;
  item?: CollectionItem[];
  event?: {
    listen?: string;
    script?: { exec?: string | string[] };
  }[];
  [key: string]: unknown;
}

/** A Postman collection (v2.x JSON). */
export interface CollectionJson {
  item?: CollectionItem[];
  [key: string]: unknown;
}

/** What newman accepts as a collection, except a URL: a file path, the JSON, or a Collection object. */
export type CollectionSource = string | CollectionJson | { toJSON(): CollectionJson };

function requestCaseIds(item: CollectionItem): number[] {
  const lines = (item.event ?? [])
    .filter((event) => event.listen === 'test')
    .flatMap((event) => {
      const exec = event.script?.exec ?? [];
      return Array.isArray(exec) ? exec : exec.split('\n');
    });
  return MetadataExtractor.getCaseIdsFromLines(lines);
}

function pruneItems(items: CollectionItem[], filter: TestPlanFilter): CollectionItem[] {
  return items.flatMap((item) => {
    if (Array.isArray(item.item)) {
      const kept = pruneItems(item.item, filter);
      return kept.length > 0 ? [{ ...item, item: kept }] : [];
    }
    return filter.includes(requestCaseIds(item)) ? [item] : [];
  });
}

/**
 * Keeps the requests whose test scripts have a Qase ID of the plan (`// qase: 1`), and drops the
 * folders left empty.
 */
export function pruneCollection(collection: CollectionJson, filter: TestPlanFilter): CollectionJson {
  return { ...collection, item: pruneItems(collection.item ?? [], filter) };
}

async function toJson(collection: CollectionSource): Promise<CollectionJson> {
  if (typeof collection === 'string') {
    if (/^https?:\/\//i.test(collection)) {
      throw new Error('filterCollection reads a collection from a file, not a URL. Download it first.');
    }
    return JSON.parse(await readFile(collection, 'utf8')) as CollectionJson;
  }
  if (typeof (collection as { toJSON?: unknown }).toJSON === 'function') {
    return (collection as { toJSON(): CollectionJson }).toJSON();
  }
  return collection as CollectionJson;
}

/**
 * Returns the collection with only the requests of the Qase test plan, ready for `newman.run`.
 *
 * The plan comes from qase.config.json and QASE_* variables unless options are given. With
 * `testops.plan.filter` off, the collection is returned unchanged. Throws when the plan cannot
 * be loaded.
 */
export async function filterCollection(
  collection: CollectionSource,
  options?: Parameters<typeof loadTestPlanFilter>[0],
): Promise<CollectionJson> {
  const json = await toJson(collection);
  const filter = await loadTestPlanFilter(options);
  return filter ? pruneCollection(json, filter) : json;
}
