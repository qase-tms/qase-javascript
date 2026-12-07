import { randomUUID } from 'crypto';
import { Attachment } from 'qase-javascript-commons';

type Write = typeof process.stdout.write;

// Reporters (spec, dot, …) write through the @wdio/reporter base class; that is not test output.
const REPORTER_WRITE = /[\\/]@wdio[\\/]reporter[\\/]/;

/**
 * Records what a test writes to stdout and stderr for the `captureLogs` attachments. The
 * reporter runs in the worker next to the tests, which run one at a time there.
 */
export class OutputCapture {
  private active = false;
  private buffer = { stdout: '', stderr: '' };
  private readonly restores: (() => void)[] = [];

  constructor() {
    this.tee(process.stdout, 'stdout');
    this.tee(process.stderr, 'stderr');
  }

  start(): void {
    this.active = true;
    this.buffer = { stdout: '', stderr: '' };
  }

  finish(): Attachment[] {
    if (!this.active) return [];
    this.active = false;
    return (['stdout', 'stderr'] as const)
      .filter((stream) => this.buffer[stream] !== '')
      .map((stream) => ({
        id: randomUUID(),
        file_name: `${stream}.log`,
        mime_type: 'text/plain',
        file_path: null,
        content: this.buffer[stream],
        size: Buffer.byteLength(this.buffer[stream]),
      }));
  }

  /** Puts back the original `write`. */
  dispose(): void {
    this.restores.splice(0).reverse().forEach((restore) => restore());
  }

  private tee(stream: NodeJS.WriteStream, name: 'stdout' | 'stderr'): void {
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const original: Write = stream.write;
    stream.write = ((chunk: unknown, ...rest: unknown[]) => {
      if (this.active && !REPORTER_WRITE.test(new Error().stack ?? '')) {
        this.buffer[name] += typeof chunk === 'string' ? chunk : Buffer.from(chunk as Uint8Array).toString();
      }
      return (original as (...args: unknown[]) => boolean).call(stream, chunk, ...rest);
    }) as Write;
    this.restores.push(() => {
      stream.write = original;
    });
  }
}
