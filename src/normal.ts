function unescaped(bytes: Buffer): Buffer {
  const out: number[] = [];
  for (let at = 0; at < bytes.length; at++) {
    const hex = bytes.subarray(at + 1, at + 3).toString('latin1');
    if (bytes[at] === 0x25 && /^[0-9a-f]{2}$/iu.test(hex)) { out.push(Number.parseInt(hex, 16)); at += 2; }
    else out.push(bytes[at] ?? 0);
  }
  return Buffer.from(out);
}

export function decodings(bytes: Buffer): Buffer[] {
  const out = [bytes];
  for (let next = unescaped(bytes); out.length < 5 && !next.equals(out.at(-1) ?? bytes); next = unescaped(next)) out.push(next);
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

function lowered(bytes: Buffer): Buffer {
  const out: Buffer[] = [];
  for (let at = 0; at < bytes.length;) {
    const sequence = sequenceAt(bytes, at);
    out.push(sequence === undefined ? bytes.subarray(at, at + 1) : Buffer.from(sequence[0].toLowerCase(), 'utf8'));
    at += sequence?.[1] ?? 1;
  }
  return Buffer.concat(out);
}

const latinLowered = (bytes: Buffer) => Buffer.from(bytes.map(byte => ((byte >= 0x41 && byte <= 0x5a) || (byte >= 0xc0 && byte <= 0xde && byte !== 0xd7) ? byte + 0x20 : byte)));

export const normal = (text: string): Buffer[] => [[Buffer.from(text, 'utf8'), lowered] as const,
  ...(/^[\0-\xff]*$/u.test(text) ? [lowered, latinLowered].map(fold => [Buffer.from(text, 'latin1'), fold] as const) : [])].map(([bytes, fold]) => {
  const folded = Buffer.from(fold(decodings(bytes).at(-1) ?? bytes).map(byte => (byte === 0x2b ? 0x20 : byte)));
  let [start, end] = [0, folded.length];
  while (start < end && asciiSpace(folded[start])) start++;
  while (end > start && asciiSpace(folded[end - 1])) end--;
  while (end > start && folded[end - 1] === 0x3d) end--;
  return folded.subarray(start, end);
});
