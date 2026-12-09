import envSchema from 'env-schema';
import { PlansApi } from 'qase-api-client';

import { ConfigLoader, ConfigType } from '../config';
import { envToConfig, envValidationSchema } from '../env';
import { EnvPlanEnum } from '../env/env-enum';
import { composeOptions, ModeEnum, OptionsType } from '../options';
import { TestResultType } from '../models';
import { TestOpsOptionsType } from '../models/config/TestOpsOptionsType';
import { createApiConfigV1 } from '../client/transport/api-config-builder';
import { isAxiosError } from '../utils/is-axios-error';
import { QaseError } from '../utils/qase-error';

/**
 * Carries the loaded plan to the other processes of the run (workers, child processes), so the
 * plan is fetched once and every process selects the same tests.
 */
export const TEST_PLAN_ENV = 'QASE_TESTOPS_PLAN_CASE_IDS';

const TITLE_IDS_REGEXP = /\(Qase ID:?\s*(\d[\d,\s]*)\)/i;

/** The Qase IDs of a "(Qase ID: 1,2)" marker in a test title. */
export function extractQaseIdsFromTitle(title: string): number[] {
  const match = TITLE_IDS_REGEXP.exec(title);
  if (!match?.[1]) return [];
  return match[1]
    .split(',')
    .map((id) => Number(id.trim()))
    .filter((id) => Number.isInteger(id) && id > 0);
}

function toIds(ids: number | string | readonly (number | string)[] | null | undefined): number[] {
  if (ids === null || ids === undefined) return [];
  const list = Array.isArray(ids) ? ids : [ids];
  return list
    .map((id) => Number(id))
    .filter((id) => Number.isInteger(id) && id > 0);
}

/** The cases of a Qase test plan, and which tests of a run belong to it. */
export class TestPlanFilter {
  private readonly ids: ReadonlySet<number>;

  constructor(
    readonly planId: number,
    caseIds: Iterable<number>,
    readonly includeTestsWithoutId = false,
  ) {
    this.ids = new Set(caseIds);
  }

  get caseIds(): number[] {
    return [...this.ids];
  }

  /**
   * Whether a test with these Qase IDs runs: one of them is in the plan, or it has none and
   * tests without an ID are included.
   */
  includes(ids: number | string | readonly (number | string)[] | null | undefined): boolean {
    const list = toIds(ids);
    if (list.length === 0) return this.includeTestsWithoutId;
    return list.some((id) => this.ids.has(id));
  }

  /** Whether the test with this title runs, judged by its "(Qase ID: …)" marker. */
  includesTitle(title: string): boolean {
    return this.includes(extractQaseIdsFromTitle(title));
  }

  /** The IDs that are in the plan. */
  planned(ids: number | string | readonly (number | string)[] | null | undefined): number[] {
    return toIds(ids).filter((id) => this.ids.has(id));
  }

  /**
   * A pattern that matches the titles of the tests to run, for frameworks that select tests by
   * name (`grep`, `testNamePattern`).
   */
  titlePattern(): RegExp {
    const branches: string[] = [];
    if (this.ids.size > 0) {
      // Each ID must sit between the marker start or a comma and a comma or the closing
      // parenthesis, so ID 1 does not match 11 or 21.
      const ids = [...this.ids].join('|');
      branches.push(`\\(Qase ID:?\\s*(?:\\d+\\s*,\\s*)*(?:${ids})\\s*(?:,\\s*\\d+\\s*)*\\)`);
    }
    if (this.includeTestsWithoutId) {
      branches.push('^(?![\\s\\S]*\\(Qase ID)');
    }
    return new RegExp(branches.length ? branches.join('|') : '(?!)', 'i');
  }

  /**
   * Keeps the result when its test belongs to the plan. A result for several cases keeps only
   * the ones in the plan. Returns null for a result outside the plan.
   */
  apply(result: TestResultType): TestResultType | null {
    const ids = toIds(result.testops_id);
    if (ids.length === 0) {
      return this.includeTestsWithoutId ? result : null;
    }
    const planned = ids.filter((id) => this.ids.has(id));
    if (planned.length === 0) return null;
    if (planned.length !== ids.length) {
      result.testops_id = Array.isArray(result.testops_id) ? planned : (planned[0] ?? null);
    }
    return result;
  }

  toEnv(): string {
    return JSON.stringify({
      plan: this.planId,
      cases: this.caseIds,
      includeTestsWithoutId: this.includeTestsWithoutId,
    });
  }

  static fromEnv(env: Record<string, string | undefined> = process.env): TestPlanFilter | undefined {
    const raw = env[TEST_PLAN_ENV];
    if (!raw) return undefined;
    try {
      const data = JSON.parse(raw) as { plan?: unknown, cases?: unknown, includeTestsWithoutId?: unknown };
      if (typeof data.plan !== 'number' || !Array.isArray(data.cases)) return undefined;
      return new TestPlanFilter(data.plan, toIds(data.cases as number[]), data.includeTestsWithoutId === true);
    } catch {
      return undefined;
    }
  }
}

export interface LoadTestPlanOptions {
  /** Called with a one-line summary once the plan is loaded. Defaults to console.log. */
  log?: (message: string) => void;
}

type PlanConfig = Partial<ConfigType> & Partial<OptionsType>;

function resolveConfig(options?: PlanConfig): PlanConfig {
  const base = options ?? (new ConfigLoader().load() as PlanConfig | null) ?? {};
  const env = envToConfig(envSchema({ schema: envValidationSchema }));
  return composeOptions(base, env) as PlanConfig;
}

function describeError(error: unknown): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as { errorMessage?: string, error?: string } | undefined;
    const reason = data?.errorMessage ?? data?.error ?? error.message;
    return error.response?.status ? `${error.response.status} ${reason}` : reason;
  }
  return error instanceof Error ? error.message : String(error);
}

/**
 * Whether the run asks for a test plan, judged without loading anything, for reporters that must
 * decide synchronously. QASE_TESTOPS_PLAN_FILTER wins over the config, as when options are composed.
 */
export function isTestPlanFilterOn(
  options?: { testops?: { plan?: { filter?: boolean | undefined } | undefined } | undefined } | null,
  env: Record<string, string | undefined> = process.env,
): boolean {
  const fromEnv = env[EnvPlanEnum.filter]?.trim().toLowerCase();
  if (fromEnv) return fromEnv === 'true' || fromEnv === '1';
  return options?.testops?.plan?.filter === true;
}

const loading = new Map<string, Promise<TestPlanFilter>>();

async function fetchPlan(config: PlanConfig, planId: number, includeTestsWithoutId: boolean): Promise<TestPlanFilter> {
  const testops = config.testops;
  const project = testops?.project;
  if (!project || !testops.api?.token) {
    throw new QaseError(
      'Cannot run the tests of a Qase test plan: set testops.project and testops.api.token '
      + '(QASE_TESTOPS_PROJECT, QASE_TESTOPS_API_TOKEN).',
    );
  }

  const api = new PlansApi(createApiConfigV1(testops as TestOpsOptionsType));
  try {
    const { data } = await api.getPlan(project, planId);
    const cases = (data.result?.cases ?? [])
      .map((c) => c.case_id)
      .filter((id): id is number => typeof id === 'number');
    return new TestPlanFilter(planId, cases, includeTestsWithoutId);
  } catch (error) {
    // No `cause`: the axios error carries the request headers, API token included, and test
    // frameworks print an error's cause in full.
    throw new QaseError(
      `Cannot load Qase test plan ${planId} of project ${project}: ${describeError(error)}`,
    );
  }
}

/**
 * Loads the Qase test plan when `testops.plan.filter` is on, and undefined otherwise.
 *
 * Reads qase.config.json and QASE_* variables when no options are given, which is what the
 * helpers that users put into framework configs need. The plan is fetched once per run: other
 * processes reuse it through {@link TEST_PLAN_ENV}. Throws a QaseError when the plan cannot be
 * loaded, because running every test would hide that the plan was not applied.
 */
export async function loadTestPlanFilter(
  options?: PlanConfig,
  { log = (message) => console.log(`qase: ${message}`) }: LoadTestPlanOptions = {},
): Promise<TestPlanFilter | undefined> {
  const config = resolveConfig(options);
  const plan = config.testops?.plan;
  if (!plan?.filter) return undefined;

  if (config.mode === ModeEnum.testops_multi) {
    throw new QaseError('Running the tests of a Qase test plan is not supported in testops_multi mode.');
  }
  const planId = plan.id;
  if (!planId) {
    throw new QaseError(
      'testops.plan.filter is on, but no plan is set: set testops.plan.id (QASE_TESTOPS_PLAN_ID).',
    );
  }
  const includeTestsWithoutId = plan.includeTestsWithoutId ?? false;

  const inherited = TestPlanFilter.fromEnv();
  if (inherited?.planId === planId && inherited.includeTestsWithoutId === includeTestsWithoutId) {
    return inherited;
  }

  const key = `${config.testops?.project ?? ''}:${planId}:${String(includeTestsWithoutId)}`;
  let pending = loading.get(key);
  if (!pending) {
    pending = fetchPlan(config, planId, includeTestsWithoutId).then((filter) => {
      process.env[TEST_PLAN_ENV] = filter.toEnv();
      log(`running only the tests of test plan ${planId} (${filter.caseIds.length} cases)`);
      return filter;
    });
    loading.set(key, pending);
    pending.catch(() => loading.delete(key));
  }
  return pending;
}

/** Forgets loaded plans. For tests. */
export function resetTestPlanFilterCache(): void {
  loading.clear();
}
