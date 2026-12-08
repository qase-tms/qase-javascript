import { appendFileSync } from 'fs';

export interface CiInfo {
  name: string;
  buildUrl?: string | undefined;
  branch?: string | undefined;
  commit?: string | undefined;
}

type Env = Record<string, string | undefined>;

const value = (env: Env, ...names: string[]): string | undefined => {
  for (const name of names) {
    const found = env[name]?.trim();
    if (found) return found;
  }
  return undefined;
};

/**
 * Reads the CI system, build link, branch and commit from the environment. Only variables are
 * read (no `git` calls), so it works in containers without a checkout and returns undefined
 * outside a known CI.
 */
export function detectCi(env: Env = process.env): CiInfo | undefined {
  if (env['GITHUB_ACTIONS'] === 'true') {
    const server = value(env, 'GITHUB_SERVER_URL') ?? 'https://github.com';
    const repo = value(env, 'GITHUB_REPOSITORY');
    const runId = value(env, 'GITHUB_RUN_ID');
    const attempt = Number(value(env, 'GITHUB_RUN_ATTEMPT') ?? '1');
    let buildUrl = repo && runId ? `${server}/${repo}/actions/runs/${runId}` : undefined;
    if (buildUrl && attempt > 1) buildUrl += `/attempts/${attempt}`;
    return {
      name: 'GitHub Actions',
      buildUrl,
      // GITHUB_REF_NAME is "<n>/merge" on pull requests; the head branch is what people know.
      branch: value(env, 'GITHUB_HEAD_REF', 'GITHUB_REF_NAME'),
      commit: value(env, 'GITHUB_SHA'),
    };
  }

  if (env['GITLAB_CI'] === 'true') {
    return {
      name: 'GitLab CI',
      buildUrl: value(env, 'CI_JOB_URL', 'CI_PIPELINE_URL'),
      branch: value(env, 'CI_MERGE_REQUEST_SOURCE_BRANCH_NAME', 'CI_COMMIT_REF_NAME'),
      commit: value(env, 'CI_COMMIT_SHA'),
    };
  }

  if (env['TF_BUILD']?.toLowerCase() === 'true') {
    const collection = value(env, 'SYSTEM_COLLECTIONURI');
    const project = value(env, 'SYSTEM_TEAMPROJECT');
    const buildId = value(env, 'BUILD_BUILDID');
    return {
      name: 'Azure Pipelines',
      buildUrl: collection && project && buildId
        ? `${collection.replace(/\/?$/, '/')}${encodeURIComponent(project)}/_build/results?buildId=${buildId}`
        : undefined,
      branch: value(env, 'SYSTEM_PULLREQUEST_SOURCEBRANCH', 'BUILD_SOURCEBRANCH')?.replace(/^refs\/heads\//, ''),
      commit: value(env, 'BUILD_SOURCEVERSION'),
    };
  }

  if (env['CIRCLECI'] === 'true') {
    return {
      name: 'CircleCI',
      buildUrl: value(env, 'CIRCLE_BUILD_URL'),
      branch: value(env, 'CIRCLE_BRANCH'),
      commit: value(env, 'CIRCLE_SHA1'),
    };
  }

  if (value(env, 'JENKINS_URL')) {
    return {
      name: 'Jenkins',
      buildUrl: value(env, 'BUILD_URL'),
      branch: value(env, 'CHANGE_BRANCH', 'BRANCH_NAME', 'GIT_BRANCH'),
      commit: value(env, 'GIT_COMMIT'),
    };
  }

  return undefined;
}

export function formatCiInfo(ci: CiInfo): string {
  const lines = [ci.buildUrl ? `${ci.name}: ${ci.buildUrl}` : `${ci.name}`];
  if (ci.branch) lines.push(`Branch: ${ci.branch}`);
  if (ci.commit) lines.push(`Commit: ${ci.commit}`);
  return lines.join('\n');
}

/** The run description: the configured one, then the CI block, when there is one. */
export function describeRun(description: string | undefined, ci: CiInfo | undefined): string {
  const parts = [description?.trim(), ci ? formatCiInfo(ci) : undefined].filter(Boolean);
  return parts.join('\n\n');
}

/**
 * Adds a link to the Qase run to the GitHub Actions job summary. Does nothing outside GitHub
 * Actions; a failed write is reported to the caller, which only logs it.
 */
export function writeGitHubJobSummary(projectCode: string, runId: number, runUrl: string, env: Env = process.env): boolean {
  const file = env['GITHUB_STEP_SUMMARY'];
  if (env['GITHUB_ACTIONS'] !== 'true' || !file) {
    return false;
  }
  appendFileSync(file, `### Qase\n\nTest run [${projectCode} #${runId}](${runUrl})\n\n`);
  return true;
}
