import { describe, expect, it } from '@jest/globals';
import { markResultAsFlaky } from '../../src/utils/flaky';
import { TestResultType } from '../../src/models';

describe('markResultAsFlaky', () => {
  it('sets the is_flaky field and keeps the other fields', () => {
    const result = new TestResultType('t');
    result.fields = { severity: 'major' };
    markResultAsFlaky(result);
    expect(result.fields).toEqual({ severity: 'major', is_flaky: 'true' });
  });
});
