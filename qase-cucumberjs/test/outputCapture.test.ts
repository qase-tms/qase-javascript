/* eslint-disable */
import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { EventEmitter } from 'events';
import { OutputCapture } from '../src/modules/outputCapture';

describe('OutputCapture', () => {
  let capture: OutputCapture | undefined;
  const silence = () => {
    // Keep the captured writes out of the test runner's own output.
    jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
    jest.spyOn(process.stderr, 'write').mockImplementation(() => true);
  };

  afterEach(() => {
    capture?.dispose();
    capture = undefined;
    jest.restoreAllMocks();
  });

  it('records what a scenario writes, but not what formatters write during a dispatch', () => {
    silence();
    const broadcaster = new EventEmitter();
    capture = new OutputCapture(broadcaster, () => undefined);
    broadcaster.on('envelope', () => process.stdout.write('.'));

    capture.start('tcs-1');
    process.stdout.write('step output\n');
    broadcaster.emit('envelope', {});
    process.stderr.write('step error\n');
    const attachments = capture.finish('tcs-1');

    expect(attachments.map((a) => [a.file_name, a.content])).toEqual([
      ['stdout.log', 'step output\n'],
      ['stderr.log', 'step error\n'],
    ]);
    expect(attachments[0]!.size).toBe(Buffer.byteLength('step output\n'));
  });

  it('returns nothing for a scenario without output and records nothing between scenarios', () => {
    silence();
    capture = new OutputCapture(new EventEmitter(), () => undefined);
    process.stdout.write('between scenarios\n');
    capture.start('tcs-1');
    expect(capture.finish('tcs-1')).toEqual([]);
  });

  it('stops capturing with a warning once scenarios overlap', () => {
    silence();
    const warn = jest.fn();
    capture = new OutputCapture(new EventEmitter(), warn);
    capture.start('tcs-1');
    capture.start('tcs-2');
    process.stdout.write('ambiguous\n');
    expect(capture.finish('tcs-1')).toEqual([]);
    expect(capture.finish('tcs-2')).toEqual([]);
    capture.start('tcs-3');
    process.stdout.write('later\n');
    expect(capture.finish('tcs-3')).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
