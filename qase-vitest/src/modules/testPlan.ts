import { TestPlanFilter } from 'qase-javascript-commons';

/** The part of the Vitest instance the plan filter uses (Vitest 3.0+). */
export interface TestNamePatternHost {
  config: { testNamePattern?: RegExp | undefined };
  getGlobalTestNamePattern?: () => RegExp | undefined;
  setGlobalTestNamePattern(pattern: RegExp): void;
}

/**
 * A pattern matching the names that match both patterns. Vitest has a single test name
 * pattern, so the plan is ANDed with the user's `-t` through lookaheads. The user's flags are
 * kept, because changing them would change what `-t` selects.
 */
export function combineTestNamePatterns(plan: RegExp, user: RegExp | undefined): RegExp {
  if (!user) return plan;
  const flags = user.flags.replace(/[gy]/g, '');
  return new RegExp(`^(?=[\\s\\S]*?(?:${user.source}))(?=[\\s\\S]*?(?:${plan.source}))`, flags);
}

/** Restricts the run to the tests of the plan by the "(Qase ID: …)" marker in their names. */
export function applyTestPlan(vitest: TestNamePatternHost, plan: TestPlanFilter): RegExp {
  const current = vitest.getGlobalTestNamePattern?.() ?? vitest.config.testNamePattern;
  const pattern = combineTestNamePatterns(plan.titlePattern(), current);
  vitest.setGlobalTestNamePattern(pattern);
  return pattern;
}
