/* eslint-disable */
import { describe, it, expect, beforeEach } from '@jest/globals';
import { MetadataAccumulator } from '../src/modules/metadataAccumulator';

const mkAnnotation = (message: string, attachment?: any) => ({
  message,
  attachment,
}) as any;

describe('MetadataAccumulator.parseAnnotation', () => {
  let acc: MetadataAccumulator;

  beforeEach(() => {
    acc = new MetadataAccumulator();
  });

  it('lazily initializes metadata entry on first annotation', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Title: My Title'));
    const m = acc.getMetadata('t1');
    expect(m).toBeDefined();
    expect(m!.title).toBe('My Title');
    expect(m!.steps).toEqual([]);
    expect(m!.attachments).toEqual([]);
  });

  it('drops what earlier attempts recorded when a new attempt starts', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Tags: ["try1"]'));
    acc.parseAnnotation('t1', mkAnnotation('Qase Comment: first'));
    acc.parseAnnotation('t1', mkAnnotation('Qase Step Start: s1'));
    acc.parseAnnotation('t1', mkAnnotation('Qase Step End: s1'));
    acc.parseAnnotation('t2', mkAnnotation('Qase Title: other test'));

    acc.parseAnnotation('t1', mkAnnotation('Qase Attempt: 2'));
    acc.parseAnnotation('t1', mkAnnotation('Qase Tags: ["try2"]'));

    expect(acc.getMetadata('t1')).toEqual({ steps: [], attachments: [], tags: ['try2'] });
    expect(acc.getMetadata('t2')!.title).toBe('other test');
  });

  it('parses Qase Title annotation', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Title: New Title'));
    expect(acc.getMetadata('t1')!.title).toBe('New Title');
  });

  it('parses Qase Comment annotation', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Comment: A note'));
    expect(acc.getMetadata('t1')!.comment).toBe('A note');
  });

  it('parses Qase Suite annotation', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Suite: My Suite'));
    expect(acc.getMetadata('t1')!.suite).toBe('My Suite');
  });

  it('parses Qase Fields annotation as JSON', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Fields: {"severity":"critical"}'));
    expect(acc.getMetadata('t1')!.fields).toEqual({ severity: 'critical' });
  });

  it('parses Qase Parameters annotation', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Parameters: {"env":"prod","port":8080}'));
    expect(acc.getMetadata('t1')!.parameters).toEqual({ env: 'prod', port: '8080' });
  });

  it('parses Qase Group Parameters annotation', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Group Parameters: {"region":"eu"}'));
    expect(acc.getMetadata('t1')!.groupParameters).toEqual({ region: 'eu' });
  });

  it('parses Qase Tags annotation as JSON array', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Tags: ["smoke","p0"]'));
    expect(acc.getMetadata('t1')!.tags).toEqual(['smoke', 'p0']);
  });

  it('falls back on Qase Tags when JSON parse fails', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Tags: smoke, p0,p1'));
    expect(acc.getMetadata('t1')!.tags).toEqual(['smoke', 'p0', 'p1']);
  });

  it('parses Qase Mute annotation', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Mute: true'));
    expect(acc.getMetadata('t1')!.muted).toBe(true);
  });

  it('leaves muted undefined without Qase Mute annotation', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Title: T'));
    expect(acc.getMetadata('t1')!.muted).toBeUndefined();
  });

  it('appends tags across multiple annotations', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Tags: ["a"]'));
    acc.parseAnnotation('t1', mkAnnotation('Qase Tags: ["b","c"]'));
    expect(acc.getMetadata('t1')!.tags).toEqual(['a', 'b', 'c']);
  });

  it('Qase Step Start records an open step', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Step Start: do thing'));
    const m = acc.getMetadata('t1')!;
    expect(m.steps).toEqual([{ name: 'do thing', status: 'start', steps: [] }]);
  });

  it('Qase Step End closes the step as passed', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Step Start: do thing'));
    acc.parseAnnotation('t1', mkAnnotation('Qase Step End: do thing'));
    const m = acc.getMetadata('t1')!;
    expect(m.steps).toEqual([{ name: 'do thing', status: 'end', steps: [] }]);
  });

  it('Qase Step Failed closes the step as failed', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Step Start: risky - part'));
    acc.parseAnnotation('t1', mkAnnotation('Qase Step Failed: risky - part - boom'));
    const m = acc.getMetadata('t1')!;
    expect(m.steps).toEqual([{ name: 'risky - part', status: 'failed', steps: [] }]);
  });

  it('nests steps started inside another step under it', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Step Start: parent'));
    acc.parseAnnotation('t1', mkAnnotation('Qase Step Start: child 1'));
    acc.parseAnnotation('t1', mkAnnotation('Qase Step End: child 1'));
    acc.parseAnnotation('t1', mkAnnotation('Qase Step Start: child 2'));
    acc.parseAnnotation('t1', mkAnnotation('Qase Step Start: grandchild'));
    acc.parseAnnotation('t1', mkAnnotation('Qase Step Failed: grandchild - boom'));
    acc.parseAnnotation('t1', mkAnnotation('Qase Step Failed: child 2 - boom'));
    acc.parseAnnotation('t1', mkAnnotation('Qase Step Failed: parent - boom'));
    acc.parseAnnotation('t1', mkAnnotation('Qase Step Start: sibling'));
    acc.parseAnnotation('t1', mkAnnotation('Qase Step End: sibling'));
    expect(acc.getMetadata('t1')!.steps).toEqual([
      {
        name: 'parent',
        status: 'failed',
        steps: [
          { name: 'child 1', status: 'end', steps: [] },
          {
            name: 'child 2',
            status: 'failed',
            steps: [{ name: 'grandchild', status: 'failed', steps: [] }],
          },
        ],
      },
      { name: 'sibling', status: 'end', steps: [] },
    ]);
  });

  it('Qase Step End without prior Step Start is a no-op', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Step End: nothing'));
    expect(acc.getMetadata('t1')!.steps).toEqual([]);
  });

  it('parses Qase Ignore annotation', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Ignore: true'));
    expect(acc.getMetadata('t1')!.ignore).toBe(true);
  });

  it('puts an attachment made inside a step on that step', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Step Start: outer'));
    acc.parseAnnotation('t1', mkAnnotation('Qase Attachment: in-step.txt', { body: 'x', bodyEncoding: 'utf-8', contentType: 'text/plain' }));
    acc.parseAnnotation('t1', mkAnnotation('Qase Step End: outer'));
    acc.parseAnnotation('t1', mkAnnotation('Qase Attachment: after.txt', { body: 'y', bodyEncoding: 'utf-8', contentType: 'text/plain' }));
    const m = acc.getMetadata('t1')!;
    expect(m.steps[0]!.attachments).toEqual([{ name: 'in-step.txt', content: Buffer.from('x'), contentType: 'text/plain' }]);
    expect(m.attachments).toEqual([{ name: 'after.txt', content: Buffer.from('y'), contentType: 'text/plain' }]);
  });

  it('Qase Attachment with path stores path metadata', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Attachment: file.txt', {
      path: '/tmp/file.txt',
      contentType: 'text/plain',
    }));
    const m = acc.getMetadata('t1')!;
    expect(m.attachments).toEqual([
      { name: 'file.txt', path: '/tmp/file.txt', contentType: 'text/plain' },
    ]);
  });

  it('decodes a string body as base64, the Vitest default', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Attachment: hello.txt', {
      body: Buffer.from('hello').toString('base64'),
      bodyEncoding: 'base64',
      contentType: 'text/plain',
    }));
    acc.parseAnnotation('t1', mkAnnotation('Qase Attachment: plain.txt', { body: 'aGk=' }));
    const m = acc.getMetadata('t1')!;
    expect(m.attachments[0]).toEqual({ name: 'hello.txt', content: Buffer.from('hello'), contentType: 'text/plain' });
    expect(m.attachments[1]!.content!.toString()).toBe('hi');
  });

  it('keeps a utf-8 string body and a binary body as they are', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Attachment: data.json', {
      body: '{"a":1}',
      bodyEncoding: 'utf-8',
      contentType: 'application/json',
    }));
    acc.parseAnnotation('t1', mkAnnotation('Qase Attachment: img.png', { body: new Uint8Array([137, 80]) }));
    const m = acc.getMetadata('t1')!;
    expect(m.attachments[0]!.content!.toString()).toBe('{"a":1}');
    expect(m.attachments[1]!.content).toEqual(Buffer.from([137, 80]));
  });

  it('Qase Profiler Steps annotation stores parsed steps on _profilerSteps', () => {
    const steps = [{ id: 'step-1', data: { action: 'fetch' } }];
    acc.parseAnnotation('t1', mkAnnotation(`Qase Profiler Steps: ${JSON.stringify(steps)}`));
    const m = acc.getMetadata('t1')! as any;
    expect(m._profilerSteps).toEqual(steps);
  });

  it('Qase Profiler Steps with malformed JSON is silently swallowed', () => {
    expect(() =>
      acc.parseAnnotation('t1', mkAnnotation('Qase Profiler Steps: not-json')),
    ).not.toThrow();
    const m = acc.getMetadata('t1')! as any;
    expect(m._profilerSteps).toBeUndefined();
  });

  it('non-Qase annotation is ignored', () => {
    acc.parseAnnotation('t1', mkAnnotation('Some other annotation'));
    expect(acc.getMetadata('t1')).toBeUndefined();
  });

  it('Qase Fields with malformed JSON does not throw', () => {
    expect(() =>
      acc.parseAnnotation('t1', mkAnnotation('Qase Fields: not-json')),
    ).not.toThrow();
    expect(acc.getMetadata('t1')!.fields).toBeUndefined();
  });
});

describe('MetadataAccumulator state lifecycle', () => {
  let acc: MetadataAccumulator;

  beforeEach(() => {
    acc = new MetadataAccumulator();
  });

  it('getMetadata returns undefined before any annotation', () => {
    expect(acc.getMetadata('t1')).toBeUndefined();
  });

  it('clearMetadata removes the entry for a test', () => {
    acc.parseAnnotation('t1', mkAnnotation('Qase Title: x'));
    expect(acc.getMetadata('t1')).toBeDefined();
    acc.clearMetadata('t1');
    expect(acc.getMetadata('t1')).toBeUndefined();
  });

  it('clearMetadata of an unknown test is a no-op', () => {
    expect(() => acc.clearMetadata('unknown')).not.toThrow();
  });
});
