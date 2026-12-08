import { expect } from '@jest/globals';
import { describeRun, detectCi, writeGitHubJobSummary } from '../../src/utils/ci-info';

describe('detectCi', () => {
  it('returns nothing outside a known CI', () => {
    expect(detectCi({})).toBeUndefined();
    expect(detectCi({ CI: 'true' })).toBeUndefined();
  });

  it('reads GitHub Actions, preferring the pull request head branch and naming a re-run attempt', () => {
    expect(detectCi({
      GITHUB_ACTIONS: 'true',
      GITHUB_SERVER_URL: 'https://github.example.com',
      GITHUB_REPOSITORY: 'acme/shop',
      GITHUB_RUN_ID: '42',
      GITHUB_RUN_ATTEMPT: '2',
      GITHUB_HEAD_REF: 'feature/login',
      GITHUB_REF_NAME: '12/merge',
      GITHUB_SHA: 'abc',
    })).toEqual({
      name: 'GitHub Actions',
      buildUrl: 'https://github.example.com/acme/shop/actions/runs/42/attempts/2',
      branch: 'feature/login',
      commit: 'abc',
    });

    expect(detectCi({ GITHUB_ACTIONS: 'true', GITHUB_HEAD_REF: '', GITHUB_REF_NAME: 'main' })).toEqual({
      name: 'GitHub Actions',
      buildUrl: undefined,
      branch: 'main',
      commit: undefined,
    });
  });

  it('reads GitLab CI', () => {
    expect(detectCi({
      GITLAB_CI: 'true',
      CI_JOB_URL: 'https://gitlab.com/acme/shop/-/jobs/1',
      CI_COMMIT_REF_NAME: 'main',
      CI_COMMIT_SHA: 'def',
    })).toEqual({ name: 'GitLab CI', buildUrl: 'https://gitlab.com/acme/shop/-/jobs/1', branch: 'main', commit: 'def' });
  });

  it('reads Azure Pipelines', () => {
    expect(detectCi({
      TF_BUILD: 'True',
      SYSTEM_COLLECTIONURI: 'https://dev.azure.com/acme/',
      SYSTEM_TEAMPROJECT: 'Web Shop',
      BUILD_BUILDID: '9',
      BUILD_SOURCEBRANCH: 'refs/heads/main',
      BUILD_SOURCEVERSION: 'fff',
    })).toEqual({
      name: 'Azure Pipelines',
      buildUrl: 'https://dev.azure.com/acme/Web%20Shop/_build/results?buildId=9',
      branch: 'main',
      commit: 'fff',
    });
  });

  it('reads CircleCI and Jenkins', () => {
    expect(detectCi({ CIRCLECI: 'true', CIRCLE_BUILD_URL: 'https://circleci.com/b/1', CIRCLE_BRANCH: 'dev', CIRCLE_SHA1: '111' }))
      .toEqual({ name: 'CircleCI', buildUrl: 'https://circleci.com/b/1', branch: 'dev', commit: '111' });
    expect(detectCi({ JENKINS_URL: 'https://ci/', BUILD_URL: 'https://ci/job/x/3/', BRANCH_NAME: 'PR-4', CHANGE_BRANCH: 'fix/x', GIT_COMMIT: '222' }))
      .toEqual({ name: 'Jenkins', buildUrl: 'https://ci/job/x/3/', branch: 'fix/x', commit: '222' });
  });
});

describe('describeRun', () => {
  it('joins the configured description and the CI block, skipping what is missing', () => {
    const ci = { name: 'CircleCI', buildUrl: 'https://c/1', branch: 'dev' };
    expect(describeRun('Nightly', ci)).toBe('Nightly\n\nCircleCI: https://c/1\nBranch: dev');
    expect(describeRun(undefined, ci)).toBe('CircleCI: https://c/1\nBranch: dev');
    expect(describeRun('Nightly', undefined)).toBe('Nightly');
    expect(describeRun(undefined, undefined)).toBe('');
  });
});

describe('writeGitHubJobSummary', () => {
  it('does nothing outside GitHub Actions or without a summary file', () => {
    expect(writeGitHubJobSummary('P', 1, 'u', { GITHUB_STEP_SUMMARY: '/nonexistent/x' })).toBe(false);
    expect(writeGitHubJobSummary('P', 1, 'u', { GITHUB_ACTIONS: 'true' })).toBe(false);
  });
});
