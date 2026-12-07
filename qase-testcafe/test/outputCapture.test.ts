/* eslint-disable */
import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { OutputCapture } from '../src/modules/outputCapture';

describe('OutputCapture', () => {
  let capture: OutputCapture | undefined;

  afterEach(() => {
    capture?.dispose();
    capture = undefined;
    jest.restoreAllMocks();
  });

  const silence = () => {
    jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
    jest.spyOn(process.stderr, 'write').mockImplementation(() => true);
  };

  it('records what a test writes between its start and its end', () => {
    silence();
    capture = new OutputCapture(() => undefined);
    process.stdout.write('before the test\n');
    capture.start();
    process.stdout.write('test output\n');
    process.stderr.write(Buffer.from('test error\n'));
    const attachments = capture.finish();
    process.stdout.write('after the test\n');

    expect(attachments.map((a) => [a.file_name, a.content])).toEqual([
      ['stdout.log', 'test output\n'],
      ['stderr.log', 'test error\n'],
    ]);
  });

  it('returns nothing for a test without output', () => {
    silence();
    capture = new OutputCapture(() => undefined);
    capture.start();
    expect(capture.finish()).toEqual([]);
  });

  it('stops capturing with a warning once tests overlap', () => {
    silence();
    const warn = jest.fn();
    capture = new OutputCapture(warn);
    capture.start();
    capture.start();
    process.stdout.write('ambiguous\n');
    expect(capture.finish()).toEqual([]);
    capture.start();
    process.stdout.write('later\n');
    expect(capture.finish()).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
