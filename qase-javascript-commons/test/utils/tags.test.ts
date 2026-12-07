import { describe, expect, it } from '@jest/globals';
import { gherkinTagsToQaseTags, normalizeTags } from '../../src/utils/tags';

describe('normalizeTags', () => {
  it('strips one leading @ and surrounding whitespace', () => {
    expect(normalizeTags(['@smoke', ' regression ', '@ e2e'])).toEqual(['smoke', 'regression', 'e2e']);
  });

  it('drops empty and repeated tags, keeping the first occurrence order', () => {
    expect(normalizeTags(['smoke', '@', '', '@smoke', 'api', 'smoke'])).toEqual(['smoke', 'api']);
  });

  it('keeps an @ that is not leading', () => {
    expect(normalizeTags(['@team@qa'])).toEqual(['team@qa']);
  });
});

describe('gherkinTagsToQaseTags', () => {
  it('keeps user tags and drops Qase control tags', () => {
    expect(
      gherkinTagsToQaseTags([
        '@smoke',
        '@QaseID=1,2',
        '@Q-3',
        '@q4',
        '@qaseid.PROJ(5)',
        '@QaseTitle=Login',
        '@QaseIgnore',
        '@QaseMuted',
        '@QaseTags=a,b',
        '@wip',
      ]),
    ).toEqual(['smoke', 'wip']);
  });

  it('keeps tags that only start like a short id', () => {
    expect(gherkinTagsToQaseTags(['@quick', '@q-team', '@Q1a'])).toEqual(['quick', 'q-team', 'Q1a']);
  });
});
