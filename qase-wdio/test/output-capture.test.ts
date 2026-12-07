/* eslint-disable */
import { afterEach, describe, expect, it, jest } from '@jest/globals';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { OutputCapture } from '../src/output-capture';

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
    capture = new OutputCapture();
    process.stdout.write('before\n');
    capture.start();
    process.stdout.write('test output\n');
    process.stderr.write('test error\n');
    const attachments = capture.finish();
    process.stdout.write('after\n');
    expect(attachments.map((a) => [a.file_name, a.content])).toEqual([
      ['stdout.log', 'test output\n'],
      ['stderr.log', 'test error\n'],
    ]);
  });

  it('does not record what WebdriverIO reporters write', () => {
    silence();
    // A module under @wdio/reporter, as the base class other reporters write through.
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qase-wdio-'));
    const file = path.join(dir, 'node_modules', '@wdio', 'reporter', 'build', 'index.js');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, "module.exports = (text) => process.stdout.write(text);");
    const reporterWrite = require(file) as (text: string) => void;

    capture = new OutputCapture();
    capture.start();
    reporterWrite('.');
    process.stdout.write('test output\n');
    const attachments = capture.finish();
    fs.rmSync(dir, { recursive: true, force: true });

    expect(attachments.map((a) => a.content)).toEqual(['test output\n']);
  });

  it('returns nothing for a test without output, or when no test started', () => {
    silence();
    capture = new OutputCapture();
    expect(capture.finish()).toEqual([]);
    capture.start();
    expect(capture.finish()).toEqual([]);
  });
});
