import { randomUUID } from 'crypto';
import type { UserConsoleLog } from 'vitest';
import { Attachment } from 'qase-javascript-commons';

/**
 * Collects console output per test for the `captureLogs` attachments. Output written outside
 * a test (module scope, `beforeAll`) has no task id and is not attached to any result.
 */
export class ConsoleLogCollector {
  private readonly logs = new Map<string, { stdout: string; stderr: string }>();

  add(log: UserConsoleLog): void {
    if (!log.taskId) return;
    const entry = this.logs.get(log.taskId) ?? { stdout: '', stderr: '' };
    entry[log.type] += log.content;
    this.logs.set(log.taskId, entry);
  }

  attachmentsFor(taskId: string): Attachment[] {
    const entry = this.logs.get(taskId);
    this.logs.delete(taskId);
    if (!entry) return [];
    return (['stdout', 'stderr'] as const)
      .filter((stream) => entry[stream] !== '')
      .map((stream) => ({
        id: randomUUID(),
        file_name: `${stream}.log`,
        mime_type: 'text/plain',
        file_path: null,
        content: entry[stream],
        size: Buffer.byteLength(entry[stream]),
      }));
  }
}
