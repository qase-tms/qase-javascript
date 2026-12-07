import { randomUUID } from 'crypto';
import { EventEmitter } from 'events';
import { Attachment } from 'qase-javascript-commons';

type Write = typeof process.stdout.write;

/**
 * Records what a scenario writes to stdout and stderr for the `captureLogs` attachments.
 *
 * Formatters (progress, pretty, this one) write while cucumber dispatches its envelopes,
 * and step code runs between dispatches, so writes made during a dispatch are not recorded.
 * With `--parallel` scenarios run in worker processes whose output this process never sees,
 * and scenarios overlap; once they overlap, capture stops for the rest of the run.
 */
export class OutputCapture {
  private dispatchDepth = 0;
  private current: string | undefined;
  private buffer = { stdout: '', stderr: '' };
  private disabled = false;
  private readonly restores: (() => void)[] = [];

  constructor(eventBroadcaster: EventEmitter, private readonly warn: (message: string) => void) {
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const emit = eventBroadcaster.emit;
    eventBroadcaster.emit = (...args: Parameters<EventEmitter['emit']>): boolean => {
      this.dispatchDepth++;
      try {
        return emit.apply(eventBroadcaster, args);
      } finally {
        this.dispatchDepth--;
      }
    };
    this.restores.push(() => {
      eventBroadcaster.emit = emit;
    });
    this.tee(process.stdout, 'stdout');
    this.tee(process.stderr, 'stderr');
  }

  start(testCaseStartedId: string): void {
    if (this.disabled) return;
    if (this.current !== undefined) {
      this.disabled = true;
      this.current = undefined;
      this.warn('captureLogs: scenarios run in parallel, so their console output is not attached to results.');
      return;
    }
    this.current = testCaseStartedId;
    this.buffer = { stdout: '', stderr: '' };
  }

  finish(testCaseStartedId: string): Attachment[] {
    if (this.current !== testCaseStartedId) return [];
    this.current = undefined;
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

  private tee(stream: NodeJS.WriteStream, name: 'stdout' | 'stderr'): void {
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const original: Write = stream.write;
    stream.write = ((chunk: unknown, ...rest: unknown[]) => {
      if (this.current !== undefined && this.dispatchDepth === 0) {
        this.buffer[name] += typeof chunk === 'string' ? chunk : Buffer.from(chunk as Uint8Array).toString();
      }
      return (original as (...args: unknown[]) => boolean).call(stream, chunk, ...rest);
    }) as Write;
    this.restores.push(() => {
      stream.write = original;
    });
  }

  /** Puts back the original `emit` and `write`. */
  dispose(): void {
    this.restores.splice(0).reverse().forEach((restore) => restore());
  }
}
