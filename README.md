# tiny-dns-character-string

Encode and decode the length-prefixed character-string format used in DNS TXT and HINFO records.

```js
import { encodeCharString, decodeCharString } from 'tiny-dns-character-string';

const encoded = encodeCharString('hello');
// Uint8Array(6) [ 5, 104, 101, 108, 108, 111 ]

const { value, next } = decodeCharString(encoded, 0);
// value is Uint8Array(5) [ 104, 101, 108, 108, 111 ]
// next is 6, the offset just past this character-string
```

## Why this exists

A DNS character-string is not just a string with a length in front of it: the length is a single byte, so a character-string can never be longer than 255 bytes, and a decoder has to cope with a declared length that runs past the end of the buffer. The format also appears in sequences (TXT records carry one or more character-strings), so callers need a way to walk a buffer and know where the next field starts.

This library makes the byte boundary explicit. `encodeCharString` accepts a string, a `Uint8Array`, or an array of byte values, and always returns a fresh `Uint8Array` containing the length byte followed by the payload. `decodeCharString` takes a buffer and an offset, returns the payload as a `Uint8Array`, and reports the offset immediately after the character-string. Nothing is copied beyond what is necessary, and no text decoding happens implicitly, because DNS payloads are arbitrary octets and are frequently not valid UTF-8.

## The awkward edge

A character-string is limited to 255 bytes. `encodeCharString` throws a `CharStringError` if the input is longer than that. If you are encoding a larger blob you must split it into multiple character-strings yourself and call `encodeCharStrings` with the pieces; the library will not silently truncate or chunk for you. On the decode side, a declared length that exceeds the remaining bytes is an error, not a short read.

## API

- `encodeCharString(value)` — value is a `string`, `Uint8Array`, or array of byte values. Returns a `Uint8Array` of length `1 + value.length`. Throws `CharStringError` if the encoded payload would exceed 255 bytes.
- `decodeCharString(input, offset = 0)` — returns `{ value, next }`, where `value` is a `Uint8Array` and `next` is the offset after the character-string. Throws `CharStringError` if `offset` is invalid or the declared length is truncated.
- `encodeCharStrings(values)` — encodes an array of values into one `Uint8Array` by concatenating their character-string encodings. Throws `CharStringError` if `values` is not an array or any element exceeds 255 bytes.
- `decodeCharStrings(input, offset = 0, count = null)` — returns `{ values, next }`. If `count` is `null`, it decodes until the end of `input`; otherwise it decodes exactly `count` character-strings and throws `CharStringError` if fewer are available.
- `CharStringError` — the error class thrown for all invalid input.

## Performance

The window keeps a bounded buffer, so `push` is constant time and memory does not
grow with the length of the stream. `peak` and `trough` are linear in the window
size, which is the trade that keeps `push` cheap.

## Design notes

The window stores values eagerly rather than keeping running aggregates. Running
sums drift with floating point over long streams, and recomputing from a small
buffer is cheap enough that the drift is not worth the speed.

