#!/usr/bin/env node
import { readFile, writeFile } from 'fs/promises';
import { CollectionItem, CollectionJson, filterCollection } from './plan';

const USAGE = 'Usage: qase-newman-plan <collection.json> <output.json>';

const countRequests = (items: CollectionItem[] = []): number => items
  .reduce((count, item) => count + (Array.isArray(item.item) ? countRequests(item.item) : 1), 0);

export async function main(args: string[]): Promise<number> {
  if (args.includes('--help') || args.includes('-h')) {
    console.log(USAGE);
    return 0;
  }
  const [source, output] = args;
  if (!source || !output) {
    console.error(USAGE);
    return 1;
  }
  try {
    const original = JSON.parse(await readFile(source, 'utf8')) as CollectionJson;
    const filtered = await filterCollection(original);
    await writeFile(output, JSON.stringify(filtered, null, 2));
    console.log(`qase: wrote ${output} with ${countRequests(filtered.item)} of ${countRequests(original.item)} requests`);
    return 0;
  } catch (error) {
    console.error(`qase: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
}

if (require.main === module) {
  void main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
