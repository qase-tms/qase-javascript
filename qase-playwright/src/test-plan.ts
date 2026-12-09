import { FullConfig, Suite, TestCase } from '@playwright/test/reporter';
import { parseProjectMappingFromTitle, TestPlanFilter } from 'qase-javascript-commons';
import { AnnotationExtractor } from './annotation-extractor';

/**
 * The part of Playwright's TestRun (1.62+) the plan filter uses. Declared here so the reporter
 * types still compile against older @playwright/test versions.
 */
export interface PlanTestRun {
  exclude(test: TestCase): void;
}

export interface PlanPreprocessParams {
  config: FullConfig;
  suite: Suite;
  testRun: PlanTestRun;
}

const annotationExtractor = new AnnotationExtractor();

/**
 * The Qase IDs known before the test runs, with the same precedence the result builder uses:
 * QaseID annotations win over the "(Qase ID: …)" title marker.
 */
export function staticQaseIds(test: TestCase): number[] {
  const fromAnnotations = annotationExtractor.extractQaseIds(test.annotations);
  if (fromAnnotations.length > 0) return fromAnnotations;
  return parseProjectMappingFromTitle(test.title).legacyIds;
}

// Playwright treats setup (dependency) and teardown projects as read-only: exclude() throws on them.
function readonlyProjects(config: FullConfig): Set<string> {
  const names = new Set<string>();
  for (const project of config.projects) {
    for (const dependency of project.dependencies) names.add(dependency);
    if (project.teardown) names.add(project.teardown);
  }
  return names;
}

/** Excludes the tests that are not in the plan; returns how many tests were excluded. */
export function excludeTestsOutsidePlan(
  plan: TestPlanFilter,
  { config, suite, testRun }: PlanPreprocessParams,
): number {
  const readonly = readonlyProjects(config);
  let excluded = 0;
  for (const test of suite.allTests()) {
    const project = test.parent.project()?.name;
    if (project !== undefined && readonly.has(project)) continue;
    if (plan.includes(staticQaseIds(test))) continue;
    testRun.exclude(test);
    excluded++;
  }
  return excluded;
}

