/** Bytes with each `%XX` the byte XX; an escape that is no `%` and two hex digits (`%zz`, a lone `%`) kept as its bytes. */
function unescaped(bytes: Buffer): Buffer {
  const out: number[] = [];
  for (let at = 0; at < bytes.length; at++) {
    const hex = bytes.subarray(at + 1, at + 3).toString('latin1');
    if (bytes[at] === 0x25 && /^[0-9a-f]{2}$/iu.test(hex)) {
      out.push(Number.parseInt(hex, 16));
      at += 2;
    } else out.push(bytes[at] ?? 0);
  }
  return Buffer.from(out);
}
/** Bytes and each of their percent-decodings (`unescaped`) until stable, four at most: `%252F`, `%2F`, `/`. */
export function decodings(bytes: Buffer): Buffer[] {
  const out = [bytes];
  for (let next = unescaped(bytes); out.length < 5 && !next.equals(out.at(-1) ?? bytes); next = unescaped(next)) out.push(next);
  return out;
}
const asciiSpace = (byte: number | undefined) => byte === 0x20 || (byte !== undefined && byte >= 0x09 && byte <= 0x0d);
const UTF8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
/** The UTF-8 sequence's text at a lead byte, or undefined where the bytes there are no well-formed sequence. */
function sequenceAt(bytes: Buffer, at: number): [text: string, length: number] | undefined {
  const lead = bytes[at] ?? 0;
  const length = lead < 0x80 ? 1 : lead >= 0xc2 && lead <= 0xdf ? 2 : lead >= 0xe0 && lead <= 0xef ? 3 : lead >= 0xf0 && lead <= 0xf4 ? 4 : 0;
  try {
    return length === 0 ? undefined : [UTF8.decode(bytes.subarray(at, at + length)), length];
  } catch {
    return undefined; // a short, overlong or surrogate sequence
  }
}
/** Bytes in one case, sequence by sequence: each well-formed UTF-8 sequence its text's lower case (`É` is `é`, `A` is
 * `a`), each other byte kept as it is, so no byte elsewhere turns the folding off. */
function lowered(bytes: Buffer): Buffer {
  const out: Buffer[] = [];
  for (let at = 0; at < bytes.length;) {
    const sequence = sequenceAt(bytes, at);
    out.push(sequence === undefined ? bytes.subarray(at, at + 1) : Buffer.from(sequence[0].toLowerCase(), 'utf8'));
    at += sequence?.[1] ?? 1;
  }
  return Buffer.concat(out);
}
/** Bytes in one case, one byte a character as Latin-1 reads them: `A`–`Z` and 0xC0–0xDE but 0xD7 (`×`) their lower-case
 * partners (`É` 0xC9 is `é` 0xE9). 0xDF (`ß`) and 0xFF (`ÿ`) are lower-case letters whose capitals no one byte holds
 * (`SS`, U+0178), kept as they are; a U+0178 can only come in UTF-8, where `lowered` makes it `ÿ`. */
const latinLowered = (bytes: Buffer) => Buffer.from(bytes.map(byte => ((byte >= 0x41 && byte <= 0x5a) || (byte >= 0xc0 && byte <= 0xde && byte !== 0xd7) ? byte + 0x20 : byte)));
/** The one normalisation a foreign `Location` and the credential's forms are compared in, as BYTES, never as text: each
 * byte sequence a string stands for (its UTF-8, as a URL encodes it, and, when every code unit is one byte, those bytes,
 * as a header carries it), percent-decoded byte by byte until stable (four passes at most: `%252F` is `/`), in one case,
 * each `+` a space (as a query is read), without surrounding ASCII whitespace or a base64 padding. Case is folded because
 * some providers compare a hex or base32 credential without regard to case, so an echo with its case changed is still
 * that credential; each reading in each encoding its bytes may be in: the UTF-8 one by Unicode case (`lowered`), the
 * one-byte one by Latin-1 case (`latinLowered`) and by Unicode case too, since the bytes a header carried may be a
 * provider's UTF-8 (`CLÃ\x89` is `CLÉ`). */
export const normal = (text: string): Buffer[] => [[Buffer.from(text, 'utf8'), lowered] as const,
  ...(/^[\0-\xff]*$/u.test(text) ? [lowered, latinLowered].map(fold => [Buffer.from(text, 'latin1'), fold] as const) : [])].map(([bytes, fold]) => {
  const folded = Buffer.from(fold(decodings(bytes).at(-1) ?? bytes).map(byte => (byte === 0x2b ? 0x20 : byte)));
  let [start, end] = [0, folded.length];
  while (start < end && asciiSpace(folded[start])) start++;
  while (end > start && asciiSpace(folded[end - 1])) end--;
  while (end > start && folded[end - 1] === 0x3d) end--;
  return folded.subarray(start, end);
});
