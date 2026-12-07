import { randomUUID } from 'crypto';
import { Attachment } from 'qase-javascript-commons';

type Write = typeof process.stdout.write;

// Other reporters (spec, list, …) write through TestCafe's plugin host; that is not test output.
const REPORTER_WRITE = /[\\/]testcafe[\\/]lib[\\/]reporter[\\/]plugin-host/;

/**
 * Records what a test writes to stdout and stderr for the `captureLogs` attachments. Test code
 * runs in this process, but with `concurrency` above 1 tests overlap and their output cannot
 * be told apart; once they overlap, capture stops for the rest of the run.
 */
export class OutputCapture {
  private active = false;
  private disabled = false;
  private buffer = { stdout: '', stderr: '' };
  private readonly restores: (() => void)[] = [];

  constructor(private readonly warn: (message: string) => void) {
    this.tee(process.stdout, 'stdout');
    this.tee(process.stderr, 'stderr');
  }

  start(): void {
    if (this.disabled) return;
    if (this.active) {
      this.disabled = true;
      this.active = false;
      this.warn('captureLogs: tests run concurrently, so their console output is not attached to results.');
      return;
    }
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
