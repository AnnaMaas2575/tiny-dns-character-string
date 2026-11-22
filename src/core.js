const MAX_LENGTH = 255;

export class CharStringError extends Error {
  constructor(message) {
    super(message);
    this.name = 'CharStringError';
  }
}

function isUint8Array(value) {
  return value instanceof Uint8Array;
}

function toUint8Array(value) {
  if (isUint8Array(value)) {
    return value;
  }
  if (typeof value === 'string') {
    return new TextEncoder().encode(value);
  }
  if (Array.isArray(value)) {
    return Uint8Array.from(value);
  }
  throw new CharStringError('expected string, Uint8Array, or array of bytes');
}

export function encodeCharString(value) {
  const bytes = toUint8Array(value);
  if (bytes.length > MAX_LENGTH) {
    throw new CharStringError(`character-string length ${bytes.length} exceeds maximum ${MAX_LENGTH}`);
  }
  const out = new Uint8Array(1 + bytes.length);
  out[0] = bytes.length;
  out.set(bytes, 1);
  return out;
}

export function decodeCharString(input, offset = 0) {
  const bytes = toUint8Array(input);
  if (!Number.isInteger(offset) || offset < 0) {
    throw new CharStringError('offset must be a non-negative integer');
  }
  if (offset >= bytes.length) {
    throw new CharStringError('offset is beyond the end of the input');
  }
  const length = bytes[offset];
  const start = offset + 1;
  const end = start + length;
  if (end > bytes.length) {
    throw new CharStringError(`truncated character-string: declared length ${length} but only ${bytes.length - start} bytes remain`);
  }
  const value = bytes.slice(start, end);
  return { value, next: end };
}

export function encodeCharStrings(values) {
  if (!Array.isArray(values)) {
    throw new CharStringError('expected an array of character-string values');
  }
  const chunks = values.map(encodeCharString);
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const out = new Uint8Array(total);
  let position = 0;
  for (const chunk of chunks) {
    out.set(chunk, position);
    position += chunk.length;
  }
  return out;
}

export function decodeCharStrings(input, offset = 0, count = null) {
  const bytes = toUint8Array(input);
  if (!Number.isInteger(offset) || offset < 0) {
    throw new CharStringError('offset must be a non-negative integer');
  }
  if (count !== null && (!Number.isInteger(count) || count < 0)) {
    throw new CharStringError('count must be a non-negative integer or null');
  }
  const values = [];
  let position = offset;
  while (position < bytes.length && (count === null || values.length < count)) {
    const decoded = decodeCharString(bytes, position);
    values.push(decoded.value);
    position = decoded.next;
  }
  if (count !== null && values.length < count) {
    throw new CharStringError(`expected ${count} character-strings but found only ${values.length}`);
  }
  return { values, next: position };
}
