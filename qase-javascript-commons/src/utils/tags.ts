/**
 * Turns tags as frameworks write them (`@smoke`, ` regression `) into Qase tags:
 * one leading `@` removed, whitespace trimmed, empty and repeated tags dropped.
 */
export function normalizeTags(tags: readonly string[]): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  for (const tag of tags) {
    const value = tag.trim().replace(/^@/, '').trim();
    if (value === '' || seen.has(value)) continue;
    seen.add(value);
    result.push(value);
  }
  return result;
}

// `@QaseID=1`, `@QaseIgnore`, `@qaseid.PROJ(1)` and the short `@Q-1` / `@Q1` ids.
const QASE_CONTROL_TAG = /^@(qase|q-?\d+$)/i;

/**
 * Keeps the Gherkin tags a user wrote for their own purposes (`@smoke`, `@wip`) and drops
 * the reporter's own control tags, which are not meant to show up as Qase tags.
 */
export function gherkinTagsToQaseTags(tagNames: readonly string[]): string[] {
  return normalizeTags(tagNames.filter((name) => !QASE_CONTROL_TAG.test(name.trim())));
}
