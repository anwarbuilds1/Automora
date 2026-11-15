/**
 * Lightweight iconv-lite shim for Cloudflare Workers isolate execution
 * Specifically scopes supported encodings (UTF-8, ASCII, Latin-1) for HTTP body parsing
 * Throws explicit errors for unsupported encodings to prevent silent data corruption
 */

function normalizeEncoding(enc: string): string | null {
  if (!enc) return 'utf-8';
  const clean = ('' + enc).toLowerCase().replace(/:\d{4}$|[^0-9a-z]/g, '');
  if (clean === 'utf8') return 'utf-8';
  if (clean === 'ascii' || clean === 'usascii') return 'ascii';
  if (clean === 'latin1' || clean === 'iso88591') return 'iso-8859-1';
  return null;
}

function notRecognizedError(enc: string): Error {
  const clean = ('' + enc).toLowerCase().replace(/:\d{4}$|[^0-9a-z]/g, '');
  return new Error(`Encoding not recognized: '${enc}' (searched as: '${clean}')`);
}

class SimpleDecoder {
  private decoder: TextDecoder;

  constructor(normEncoding: string) {
    this.decoder = new TextDecoder(normEncoding);
  }

  write(buf: Buffer | Uint8Array): string {
    return this.decoder.decode(buf, { stream: true });
  }

  end(): string {
    return this.decoder.decode();
  }
}

export function encodingExists(enc: string): boolean {
  return normalizeEncoding(enc) !== null;
}

export function toEncoding(enc: string): string {
  const norm = normalizeEncoding(enc);
  if (!norm) throw notRecognizedError(enc);
  return norm;
}

export function getDecoder(enc = 'utf-8'): SimpleDecoder {
  const norm = normalizeEncoding(enc);
  if (!norm) throw notRecognizedError(enc);
  return new SimpleDecoder(norm);
}

export function getEncoder(enc = 'utf-8') {
  const norm = normalizeEncoding(enc);
  if (!norm) throw notRecognizedError(enc);
  return {
    write(str: string): Buffer {
      return Buffer.from(str, norm === 'iso-8859-1' ? 'latin1' : (norm as BufferEncoding));
    },
    end(): Buffer {
      return Buffer.alloc(0);
    },
  };
}

export function decode(buf: Buffer | Uint8Array, enc = 'utf-8'): string {
  const norm = normalizeEncoding(enc);
  if (!norm) throw notRecognizedError(enc);
  return new TextDecoder(norm).decode(buf);
}

export function encode(str: string, enc = 'utf-8'): Buffer {
  const norm = normalizeEncoding(enc);
  if (!norm) throw notRecognizedError(enc);
  return Buffer.from(str, norm === 'iso-8859-1' ? 'latin1' : (norm as BufferEncoding));
}

export const supportsStreams = false;

export default {
  decode,
  encode,
  encodingExists,
  toEncoding,
  getDecoder,
  getEncoder,
  supportsStreams,
};
