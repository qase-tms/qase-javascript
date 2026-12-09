import fs from 'fs';
import { fileURLToPath } from 'url';
import { TestPlanFilter } from 'qase-javascript-commons';
import { qaseIdsFromTag } from './cucumber-tags';

interface MochaOpts {
  grep?: string | RegExp;
  fgrep?: string;
  invert?: boolean;
}

interface JasmineOpts {
  grep?: string | RegExp;
  invertGrep?: boolean;
}

interface CucumberOpts {
  tags?: string | string[];
}

export interface PlanFrameworkConfig {
  framework?: string;
  mochaOpts?: MochaOpts;
  jasmineOpts?: JasmineOpts;
  cucumberOpts?: CucumberOpts;
}

/** A tag no scenario has, for a worker whose feature files hold no test of the plan. */
export const NO_PLANNED_SCENARIO_TAG = '@qase_plan_has_no_scenario_here';

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// The same parsing as Mocha#grep: "/re/flags" or a plain pattern.
function mochaGrepToRegExp(grep: string | RegExp | undefined): RegExp | undefined {
  if (grep === undefined || grep === '') return undefined;
  if (grep instanceof RegExp) return grep;
  const match = /^\/(.*)\/([gimy]{0,4})$/.exec(grep);
  return match ? new RegExp(match[1] ?? '', match[2]) : new RegExp(grep);
}

/**
 * A pattern matching the titles of the plan's tests, and, when the user also selects tests by
 * title, only those of them the user's pattern selects (or does not, with `invert`).
 */
export function planTitleGrep(filter: TestPlanFilter, user?: RegExp, invertUser = false): RegExp {
  const plan = filter.titlePattern();
  if (!user) return plan;
  // The plan pattern is case-insensitive and the user's may not be. Both have to share one set
  // of flags, so the marker is spelled case-insensitively instead.
  const planSource = plan.source.replace(/Qase ID/g, '[Qq][Aa][Ss][Ee] [Ii][Dd]');
  const userPart = invertUser
    ? `(?![\\s\\S]*?(?:${user.source}))`
    : `(?=[\\s\\S]*?(?:${user.source}))`;
  return new RegExp(`^${userPart}(?=[\\s\\S]*?(?:${planSource}))`, user.flags.replace(/[gy]/g, ''));
}

function featureFileTags(spec: string): string[] {
  const file = spec.startsWith('file://') ? fileURLToPath(spec) : spec;
  const tags: string[] = [];
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('@')) continue;
    for (const token of trimmed.split(/\s+/)) {
      if (token.startsWith('#')) break;
      if (token.startsWith('@')) tags.push(token);
    }
  }
  return tags;
}

// Tag expressions treat whitespace, parentheses and backslashes as syntax.
function escapeTag(tag: string): string {
  return tag.replace(/[\\()\s]/g, '\\$&');
}

/**
 * A Cucumber tag expression selecting the scenarios of these feature files that belong to the
 * plan, or undefined when every scenario does.
 *
 * Tag expressions compare tags exactly, while Qase IDs can be written in several ways
 * (`@QaseID=1,2`, `@qaseid=2,1`, `@Q-1`), so the expression lists the tags the files really use.
 */
export function planTagExpression(filter: TestPlanFilter, specs: readonly string[]): string | undefined {
  const planned = new Set<string>();
  const linked = new Set<string>();
  for (const spec of specs) {
    for (const tag of featureFileTags(spec)) {
      const ids = qaseIdsFromTag(tag);
      if (ids.length === 0) continue;
      linked.add(tag);
      if (filter.includes(ids)) planned.add(tag);
    }
  }

  const branches = [...planned].map(escapeTag);
  if (filter.includeTestsWithoutId) {
    if (linked.size === 0) return undefined;
    branches.push(`not (${[...linked].map(escapeTag).join(' or ')})`);
  }
  return branches.length > 0 ? branches.join(' or ') : NO_PLANNED_SCENARIO_TAG;
}

function userTagExpression(tags: string | string[] | undefined): string | undefined {
  const list = (Array.isArray(tags) ? tags : [tags]).filter((tag): tag is string => !!tag?.trim());
  if (list.length === 0) return undefined;
  return list.map((tag) => `(${tag})`).join(' and ');
}

/**
 * Narrows the framework options of a worker to the tests of the plan, keeping the user's own
 * test selection. Returns false for a framework it cannot narrow.
 */
export function applyTestPlan(
  config: PlanFrameworkConfig,
  specs: readonly string[],
  filter: TestPlanFilter,
): boolean {
  switch (config.framework) {
    case 'mocha': {
      const opts = { ...config.mochaOpts };
      // Mocha applies fgrep instead of grep when both are set.
      const user = opts.fgrep ? new RegExp(escapeRegExp(opts.fgrep)) : mochaGrepToRegExp(opts.grep);
      opts.grep = planTitleGrep(filter, user, user ? opts.invert === true : false);
      delete opts.fgrep;
      opts.invert = false;
      config.mochaOpts = opts;
      return true;
    }
    case 'jasmine': {
      const opts = { ...config.jasmineOpts };
      const user = opts.grep ? new RegExp(opts.grep) : undefined;
      opts.grep = planTitleGrep(filter, user, user ? opts.invertGrep === true : false);
      opts.invertGrep = false;
      config.jasmineOpts = opts;
      return true;
    }
    case 'cucumber': {
      const opts = { ...config.cucumberOpts };
      const plan = planTagExpression(filter, specs);
      const user = userTagExpression(opts.tags);
      if (plan) opts.tags = user ? `${user} and (${plan})` : plan;
      config.cucumberOpts = opts;
      return true;
    }
    default:
      return false;
  }
}
