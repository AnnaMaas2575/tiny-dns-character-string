import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  encodeCharString,
  decodeCharString,
  encodeCharStrings,
  decodeCharStrings,
  CharStringError,
} from '../src/index.js';

test('encodes an ASCII string with a length prefix', () => {
  const encoded = encodeCharString('hello');
  assert.deepEqual(Array.from(encoded), [5, 104, 101, 108, 108, 111]);
});

test('encodes the empty string as a single zero byte', () => {
  const encoded = encodeCharString('');
  assert.deepEqual(Array.from(encoded), [0]);
});

test('encodes the maximum 255-byte string', () => {
  const bytes = new Uint8Array(255).fill(0x41);
  const encoded = encodeCharString(bytes);
  assert.equal(encoded.length, 256);
  assert.equal(encoded[0], 255);
  assert.equal(encoded[1], 0x41);
  assert.equal(encoded[255], 0x41);
});

test('rejects a 256-byte string', () => {
  const bytes = new Uint8Array(256);
  assert.throws(() => encodeCharString(bytes), CharStringError);
});

test('decodes a character-string and reports the next offset', () => {
  const input = Uint8Array.from([3, 97, 98, 99, 9, 9]);
  const { value, next } = decodeCharString(input, 0);
  assert.deepEqual(Array.from(value), [97, 98, 99]);
  assert.equal(next, 4);
});

test('decodes a character-string starting at a non-zero offset', () => {
  const input = Uint8Array.from([0xff, 0xff, 2, 104, 105]);
  const { value, next } = decodeCharString(input, 2);
  assert.deepEqual(Array.from(value), [104, 105]);
  assert.equal(next, 5);
});

test('decodes an empty character-string', () => {
  const input = Uint8Array.from([0, 7]);
  const { value, next } = decodeCharString(input, 0);
  assert.equal(value.length, 0);
  assert.equal(next, 1);
});

test('rejects truncated input', () => {
  const input = Uint8Array.from([5, 1, 2]);
  assert.throws(() => decodeCharString(input, 0), CharStringError);
});

test('rejects an offset at the end of the input', () => {
  const input = Uint8Array.from([1, 2]);
  assert.throws(() => decodeCharString(input, 2), CharStringError);
});

test('rejects a negative offset', () => {
  assert.throws(() => decodeCharString(Uint8Array.from([0]), -1), CharStringError);
});

test('round-trips a single value', () => {
  const original = 'a\u0000b\u00ff';
  const encoded = encodeCharString(original);
  const { value } = decodeCharString(encoded, 0);
  assert.equal(new TextDecoder().decode(value), original);
});

test('encodes and decodes multiple character-strings', () => {
  const encoded = encodeCharStrings(['one', 'two', '']);
  assert.deepEqual(Array.from(encoded), [3, 111, 110, 101, 3, 116, 119, 111, 0]);
  const { values, next } = decodeCharStrings(encoded, 0);
  assert.equal(values.length, 3);
  assert.equal(new TextDecoder().decode(values[0]), 'one');
  assert.equal(new TextDecoder().decode(values[1]), 'two');
  assert.equal(values[2].length, 0);
  assert.equal(next, encoded.length);
});

test('decodeCharStrings honours an explicit count', () => {
  const encoded = encodeCharStrings(['one', 'two', 'three']);
  const { values, next } = decodeCharStrings(encoded, 0, 2);
  assert.equal(values.length, 2);
  assert.equal(new TextDecoder().decode(values[0]), 'one');
  assert.equal(new TextDecoder().decode(values[1]), 'two');
  assert.equal(next, 8);
});

test('decodeCharStrings rejects a count larger than the data', () => {
  const encoded = encodeCharStrings(['one']);
  assert.throws(() => decodeCharStrings(encoded, 0, 2), CharStringError);
});

test('decodeCharStrings rejects a negative count', () => {
  assert.throws(() => decodeCharStrings(Uint8Array.from([0]), 0, -1), CharStringError);
});

test('decodeCharStrings with no count stops at the end of the input', () => {
  const encoded = encodeCharStrings(['a', 'bb']);
  const { values, next } = decodeCharStrings(encoded, 0);
  assert.equal(values.length, 2);
  assert.equal(next, encoded.length);
});

test('encodeCharStrings rejects non-array input', () => {
  assert.throws(() => encodeCharStrings('not an array'), CharStringError);
});

test('encodeCharString rejects unsupported input types', () => {
  assert.throws(() => encodeCharString(42), CharStringError);
  assert.throws(() => encodeCharString(null), CharStringError);
});

test('encodeCharString accepts an array of byte values', () => {
  const encoded = encodeCharString([1, 2, 3]);
  assert.deepEqual(Array.from(encoded), [3, 1, 2, 3]);
});

test('encodes and decodes bytes that are not valid UTF-8', () => {
  const bytes = Uint8Array.from([0xff, 0xfe, 0x00]);
  const encoded = encodeCharString(bytes);
  const { value } = decodeCharString(encoded, 0);
  assert.deepEqual(Array.from(value), [0xff, 0xfe, 0x00]);
});
