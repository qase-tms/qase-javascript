/* eslint-disable */
import { describe, expect, it, jest } from '@jest/globals';

describe('qase.id (wdio runtime API)', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  it('drops zero and does not emit an event', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const emit = jest.spyOn(process, 'emit').mockImplementation(() => true);
    const { qase } = require('../src/wdio');
    qase.id(0);
    // events.addQaseID = 'qase:id'
    expect(emit).not.toHaveBeenCalledWith('qase:id', expect.anything());
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('0'));
    warn.mockRestore();
    emit.mockRestore();
  });

  it('emits only the positive IDs from a mixed list', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const emit = jest.spyOn(process, 'emit').mockImplementation(() => true);
    const { qase } = require('../src/wdio');
    qase.id([1, 0, 2]);
    expect(emit).toHaveBeenCalledWith('qase:id', { ids: [1, 2] });
    warn.mockRestore();
    emit.mockRestore();
  });

  it('does not emit when all IDs are non-positive', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const emit = jest.spyOn(process, 'emit').mockImplementation(() => true);
    const { qase } = require('../src/wdio');
    qase.id([-1, 0]);
    expect(emit).not.toHaveBeenCalledWith('qase:id', expect.anything());
    warn.mockRestore();
    emit.mockRestore();
  });

  it('emits positive ID without filtering', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const emit = jest.spyOn(process, 'emit').mockImplementation(() => true);
    const { qase } = require('../src/wdio');
    qase.id(42);
    expect(emit).toHaveBeenCalledWith('qase:id', { ids: [42] });
    warn.mockRestore();
    emit.mockRestore();
  });
});

describe('qase.mute (wdio runtime API)', () => {
  it('emits the mute event', () => {
    const emit = jest.spyOn(process, 'emit').mockImplementation(() => true);
    const { qase } = require('../src/wdio');
    qase.mute();
    expect(emit).toHaveBeenCalledWith('qase:mute', {});
    emit.mockRestore();
  });
});

describe('qase.step (wdio runtime API)', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  it('sends the expected result and data with the step', async () => {
    const emit = jest.spyOn(process, 'emit').mockImplementation(() => true);
    const { qase } = require('../src/wdio');
    await qase.step('Open page', () => undefined, 'Page opens', 'url=/login');
    const step = emit.mock.calls.find(([event]) => event === 'qase:addStep')?.[1] as any;
    expect(step.data).toEqual({ action: 'Open page', expected_result: 'Page opens', data: 'url=/login' });
    emit.mockRestore();
  });

  it('leaves them empty when they are not given', async () => {
    const emit = jest.spyOn(process, 'emit').mockImplementation(() => true);
    const { qase } = require('../src/wdio');
    await qase.step('Open page', () => undefined);
    const step = emit.mock.calls.find(([event]) => event === 'qase:addStep')?.[1] as any;
    expect(step.data).toEqual({ action: 'Open page', expected_result: null, data: null });
    emit.mockRestore();
  });
});
