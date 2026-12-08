/**
 * The bytes of an inline attachment. A string is text: reporters turn binary data into a
 * Buffer before it gets here, so a string that merely looks like base64 is not decoded.
 * A Buffer that went through JSON (`{ type: 'Buffer', data: [...] }`) is revived.
 */
export function attachmentContentToBuffer(content: unknown): Buffer {
  if (Buffer.isBuffer(content)) {
    return content;
  }
  if (typeof content === 'string') {
    return Buffer.from(content, 'utf8');
  }
  if (content instanceof Uint8Array) {
    return Buffer.from(content);
  }
  if (isSerializedBuffer(content)) {
    return Buffer.from(content.data);
  }
  return Buffer.from(String(content ?? ''), 'utf8');
}

function isSerializedBuffer(value: unknown): value is { type: 'Buffer', data: number[] } {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const { type, data } = value as { type?: unknown, data?: unknown };
  return type === 'Buffer' && Array.isArray(data);
}
