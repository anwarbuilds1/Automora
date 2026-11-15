/**
 * Automora Workers Express Spike - iconv-lite Shim Verification Suite
 * Verifies UTF-8 JSON, non-ASCII text, split multibyte chunks, unsupported encoding handling,
 * and confirms error compatibility with raw-body / body-parser.
 */

import { describe, it, expect } from 'vitest';
import iconv, {
  decode,
  encode,
  encodingExists,
  toEncoding,
  getDecoder,
  getEncoder,
  supportsStreams,
} from '../src/shims/iconv-lite';

describe('Spike 4.1: iconv-lite Shim Interface & Correctness', () => {
  it('1. verifies UTF-8 JSON encoding and decoding', () => {
    const original = JSON.stringify({ quotationNumber: 'Q-2026-001', amount: 15420.5 });
    const encoded = encode(original, 'utf-8');
    const decoded = decode(encoded, 'utf-8');
    expect(decoded).toBe(original);
    expect(JSON.parse(decoded)).toEqual({ quotationNumber: 'Q-2026-001', amount: 15420.5 });
  });

  it('2. verifies non-ASCII UTF-8 text (umlauts, CJK, currency symbols)', () => {
    const text = 'Automora: Mängelrüge, Prüfbericht, 日本語のテスト, €12.500';
    const encoded = encode(text, 'utf-8');
    const decoded = decode(encoded, 'utf-8');
    expect(decoded).toBe(text);
  });

  it('3. verifies multibyte characters split across chunk boundaries in streaming decoder', () => {
    const decoder = getDecoder('utf-8');
    // Euro symbol '€' is 3 bytes: 0xE2, 0x82, 0xAC
    const chunk1 = Buffer.from([0x41, 0xe2]); // 'A' + 1st byte of €
    const chunk2 = Buffer.from([0x82, 0xac, 0x42]); // 2nd & 3rd byte of € + 'B'

    const out1 = decoder.write(chunk1);
    const out2 = decoder.write(chunk2);
    const finalOut = decoder.end();

    expect(out1).toBe('A');
    expect(out2).toBe('€B');
    expect(finalOut).toBe('');
    expect(out1 + out2 + finalOut).toBe('A€B');
  });

  it('4. verifies malformed UTF-8 handling produces standard replacement character', () => {
    const malformedBytes = Buffer.from([0x41, 0xff, 0xfe, 0x42]);
    const decoded = decode(malformedBytes, 'utf-8');
    // 0xFF and 0xFE are invalid UTF-8 bytes and produce replacement character \uFFFD
    expect(decoded).toContain('A');
    expect(decoded).toContain('B');
    expect(decoded).toContain('\uFFFD');
  });

  it('5. verifies unsupported encoding handling throws matching raw-body expected pattern', () => {
    const unsupported = 'gb2312';
    expect(encodingExists(unsupported)).toBe(false);

    expect(() => getDecoder(unsupported)).toThrow(/^Encoding not recognized: 'gb2312'/);
    expect(() => getEncoder(unsupported)).toThrow(/^Encoding not recognized: 'gb2312'/);
    expect(() => decode(Buffer.from('hello'), unsupported)).toThrow(
      /^Encoding not recognized: 'gb2312'/,
    );
    expect(() => encode('hello', unsupported)).toThrow(/^Encoding not recognized: 'gb2312'/);
    expect(() => toEncoding(unsupported)).toThrow(/^Encoding not recognized: 'gb2312'/);
  });

  it('6. verifies supported encoding alias normalization (utf8, utf-8, latin1, ascii)', () => {
    expect(encodingExists('utf8')).toBe(true);
    expect(encodingExists('UTF-8')).toBe(true);
    expect(encodingExists('ascii')).toBe(true);
    expect(encodingExists('US-ASCII')).toBe(true);
    expect(encodingExists('latin1')).toBe(true);
    expect(encodingExists('ISO-8859-1')).toBe(true);

    expect(toEncoding('utf8')).toBe('utf-8');
    expect(toEncoding('US-ASCII')).toBe('ascii');
  });

  it('7. confirms all required export interfaces exist for body-parser dependency tree', () => {
    expect(typeof decode).toBe('function');
    expect(typeof encode).toBe('function');
    expect(typeof encodingExists).toBe('function');
    expect(typeof toEncoding).toBe('function');
    expect(typeof getDecoder).toBe('function');
    expect(typeof getEncoder).toBe('function');
    expect(supportsStreams).toBe(false);
    expect(iconv.decode).toBe(decode);
    expect(iconv.getDecoder).toBe(getDecoder);
  });
});
