import { format } from 'util';
import { sharedWriter } from './metadataChannel';

/**
 * Records what tests log through `console` for the `captureLogs` attachments. Runs in the
 * worker as a `setupFilesAfterEnv` entry; the reporter adds it when `captureLogs` is on.
 * The output still reaches Jest's own console.
 */

type Stream = 'stdout' | 'stderr';
type Recorder = (type: string, message: string) => void;

interface BufferedConsoleClass {
  write: (buffer: unknown, type: string, message: string, level?: number | null) => unknown;
  [RECORDER]?: Recorder;
  [WRAPPED]?: boolean;
}

const RECORDER = Symbol.for('qase.jest.consoleRecorder');
const WRAPPED = Symbol.for('qase.jest.consoleWrapped');

const streamOf = (type: string): Stream => (type === 'error' || type === 'warn' ? 'stderr' : 'stdout');

// A fresh closure for every test file: each file has its own module registry and `expect`,
// which is how the writer finds the running test.
const record: Recorder = (type, message) => {
  sharedWriter.output(streamOf(type), `${message}\n`);
};

interface CustomConsole extends Console {
  _log(type: string, message: string): void;
  _logError(type: string, message: string): void;
  _formatBuffer(type: string, message: string): string;
  _groupDepth: number;
  _stdout: NodeJS.WriteStream;
  _stderr: NodeJS.WriteStream;
}

const isCustomConsole = (value: Console): value is CustomConsole =>
  typeof (value as Partial<CustomConsole>)._log === 'function'
  && typeof (value as Partial<CustomConsole>)._formatBuffer === 'function';

const consoleClass = console.constructor as Partial<BufferedConsoleClass>;

if (typeof consoleClass.write === 'function') {
  // Jest's BufferedConsole shows where each message was logged, measured from
  // `BufferedConsole.write`. Wrapping that static method, rather than `console.log`, keeps the
  // location pointing at the test instead of at this file. The class outlives a test file in
  // the worker, so it is wrapped once and the recorder is swapped per file.
  const cls = consoleClass as BufferedConsoleClass;
  cls[RECORDER] = record;
  if (!cls[WRAPPED]) {
    const original = cls.write;
    cls.write = function (this: unknown, buffer, type, message, level) {
      cls[RECORDER]?.(type, message);
      return original.call(this, buffer, type, message, level);
    };
    cls[WRAPPED] = true;
  }
} else if (isCustomConsole(console) && console.constructor.name !== 'NullConsole') {
  // With `--verbose` Jest uses CustomConsole, which also prints where a message was logged,
  // counting a fixed number of frames from its `_log`. The methods are replaced with
  // equivalents rather than wrapped, so that count still lands on the test.
  const custom = console;
  const nodeConsole = Object.getPrototypeOf(Object.getPrototypeOf(custom)) as Console;
  const print = (stream: NodeJS.WriteStream, write: (text: string) => void) =>
    function (this: CustomConsole, type: string, message: string): void {
      const indented = '  '.repeat(this._groupDepth) + message;
      record(type, indented);
      // What jest-util's clearLine does before Jest prints a message.
      if (stream.isTTY) stream.write('\u001b[999D\u001b[K');
      write.call(this, this._formatBuffer(type, indented));
    };
  // eslint-disable-next-line @typescript-eslint/unbound-method
  custom._log = print(custom._stdout, nodeConsole.log);
  // eslint-disable-next-line @typescript-eslint/unbound-method
  custom._logError = print(custom._stderr, nodeConsole.error);
} else {
  // NullConsole (`--silent`) prints nothing, so a wrapper cannot shift a printed location.
  const methods = ['log', 'info', 'debug', 'warn', 'error'] as const;
  for (const method of methods) {
    // eslint-disable-next-line no-console
    const original = console[method].bind(console);
    // eslint-disable-next-line no-console
    console[method] = (...args: unknown[]): void => {
      record(method, format(...args));
      original(...args);
    };
  }
}
