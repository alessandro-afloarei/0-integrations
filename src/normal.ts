const hexDigit = (byte: number | undefined): number => byte === undefined ? -1
  : byte >= 0x30 && byte <= 0x39 ? byte - 0x30
  : byte >= 0x41 && byte <= 0x46 ? byte - 0x37
  : byte >= 0x61 && byte <= 0x66 ? byte - 0x57 : -1;

function unescaped(bytes: Buffer): Buffer {
  const first = bytes.indexOf(0x25);
  if (first === -1) return bytes;
  const len = bytes.length;
  const out = Buffer.allocUnsafe(len);
  bytes.copy(out, 0, 0, first);
  let write = first;
  let changed = false;
  for (let at = first; at < len; at++) {
    const byte = bytes[at] as number;
    if (byte === 0x25 && at + 2 < len) {
      const hi = hexDigit(bytes[at + 1]);
      const lo = hi === -1 ? -1 : hexDigit(bytes[at + 2]);
      if (lo !== -1) {
        out[write++] = (hi << 4) | lo;
        at += 2;
        changed = true;
        continue;
      }
    }
    out[write++] = byte;
  }
  return changed ? out.subarray(0, write) : bytes;
}

export function decodings(bytes: Buffer): Buffer[] {
  const out = [bytes];
  for (let prev = bytes, next = unescaped(bytes); out.length < 5 && next !== prev && !next.equals(prev); prev = next, next = unescaped(next)) {
    out.push(next);
  }
  return out;
}

const asciiSpace = (byte: number | undefined) => byte === 0x20 || (byte !== undefined && byte >= 0x09 && byte <= 0x0d);
const UTF8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

function sequenceAt(bytes: Buffer, at: number): [text: string, length: number] | undefined {
  const lead = bytes[at] ?? 0;
  const length = lead < 0x80 ? 1 : lead >= 0xc2 && lead <= 0xdf ? 2 : lead >= 0xe0 && lead <= 0xef ? 3 : lead >= 0xf0 && lead <= 0xf4 ? 4 : 0;
  try { return length === 0 ? undefined : [UTF8.decode(bytes.subarray(at, at + length)), length]; }
  catch { return undefined; }
}

function isAllAscii(bytes: Buffer): boolean {
  for (let i = 0; i < bytes.length; i++) if ((bytes[i] as number) >= 0x80) return false;
  return true;
}

function trimAndSpace(folded: Buffer): Buffer {
  for (let i = 0; i < folded.length; i++) if (folded[i] === 0x2b) folded[i] = 0x20;
  let [start, end] = [0, folded.length];
  while (start < end && asciiSpace(folded[start])) start++;
  while (end > start && asciiSpace(folded[end - 1])) end--;
  while (end > start && folded[end - 1] === 0x3d) end--;
  return folded.subarray(start, end);
}

function asciiLowered(bytes: Buffer): Buffer {
  const len = bytes.length;
  const out = Buffer.allocUnsafe(len);
  for (let i = 0; i < len; i++) {
    const byte = bytes[i] as number;
    out[i] = byte >= 0x41 && byte <= 0x5a ? byte + 0x20 : byte;
  }
  return out;
}

function lowered(bytes: Buffer): Buffer {
  if (isAllAscii(bytes)) return asciiLowered(bytes);
  const out: Buffer[] = [];
  const len = bytes.length;
  let at = 0;
  while (at < len) {
    const start = at;
    while (at < len && (bytes[at] as number) < 0x80) at++;
    if (at > start) out.push(asciiLowered(bytes.subarray(start, at)));
    if (at >= len) break;
    const sequence = sequenceAt(bytes, at);
    out.push(sequence === undefined ? bytes.subarray(at, at + 1) : Buffer.from(sequence[0].toLowerCase(), 'utf8'));
    at += sequence?.[1] ?? 1;
  }
  return Buffer.concat(out);
}

function latinLowered(bytes: Buffer): Buffer {
  const len = bytes.length;
  const out = Buffer.allocUnsafe(len);
  for (let i = 0; i < len; i++) {
    const byte = bytes[i] as number;
    out[i] = (byte >= 0x41 && byte <= 0x5a) || (byte >= 0xc0 && byte <= 0xde && byte !== 0xd7) ? byte + 0x20 : byte;
  }
  return out;
}

const ALL_ASCII = /^[\0-\x7f]*$/u;
const ALL_LATIN1 = /^[\0-\xff]*$/u;

export function normal(text: string): Buffer[] {
  if (ALL_ASCII.test(text)) {
    const raw = Buffer.from(text, 'latin1');
    const decoded = decodings(raw).at(-1) ?? raw;
    if (isAllAscii(decoded)) return [trimAndSpace(asciiLowered(decoded))];
    return [trimAndSpace(lowered(decoded)), trimAndSpace(latinLowered(decoded))];
  }
  const utf8Raw = Buffer.from(text, 'utf8');
  const utf8Decoded = decodings(utf8Raw).at(-1) ?? utf8Raw;
  const out = [trimAndSpace(lowered(utf8Decoded))];
  if (ALL_LATIN1.test(text)) {
    const latinRaw = Buffer.from(text, 'latin1');
    const latinDecoded = decodings(latinRaw).at(-1) ?? latinRaw;
    out.push(trimAndSpace(lowered(latinDecoded)), trimAndSpace(latinLowered(latinDecoded)));
  }
  return out;
}
