const MAX_BYTES = 10 * 1024 * 1024;
const MAX_DEPTH = 32;
const DECLARATION = /^<\?xml[ \t\r\n]+version[ \t\r\n]*=[ \t\r\n]*(["'])1\.\d+\1(?:[ \t\r\n]+encoding[ \t\r\n]*=[ \t\r\n]*(["'])utf-8\2)?(?:[ \t\r\n]+standalone[ \t\r\n]*=[ \t\r\n]*(["'])(?:yes|no)\3)?[ \t\r\n]*\?>/iu;
const ATTRIBUTE = /[A-Za-z_][A-Za-z0-9._-]*[ \t\r\n]*=[ \t\r\n]*(?:"([^"<]*)"|'([^'<]*)')/uy;
const REFUSED = new Error('xml_refused');
function refuse(): never { throw REFUSED; }
const sticky = (pattern: RegExp, text: string, at: number) => { pattern.lastIndex = at; return pattern.exec(text); };
const allowed = (point: number) => point === 0x9 || point === 0xa || point === 0xd || (point >= 0x20 && point <= 0xd7ff)
  || (point >= 0xe000 && point <= 0xfffd) || (point >= 0x10000 && point <= 0x10ffff);
const NO_CHARACTER = /[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u;
const digitOf = (code: number, radix: number) => code >= 0x30 && code <= 0x39 ? code - 0x30
  : radix === 16 && code >= 0x61 && code <= 0x66 ? code - 0x57 : radix === 16 && code >= 0x41 && code <= 0x46 ? code - 0x37 : -1;
const isSpace = (code: number) => code === 0x20 || code === 0x09 || code === 0x0a || code === 0x0d;
const isNameStart = (code: number) => (code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a) || code === 0x5f;
const isNameChar = (code: number) => isNameStart(code) || (code >= 0x30 && code <= 0x39) || code === 0x2e || code === 0x2d;

function hasNonSpace(text: string, start: number, end: number): boolean {
  for (let i = start; i < end; i++) if (!isSpace(text.charCodeAt(i))) return true;
  return false;
}

type Open = { name: string; children: Record<string, unknown> | undefined; text: string };

function attachChild(parent: Open, name: string, value: unknown): void {
  const children = parent.children ?? (parent.children = {});
  const kept = Object.hasOwn(children, name) ? children[name] : undefined;
  if (Array.isArray(kept)) kept.push(value);
  else children[name] = kept === undefined ? value : [kept, value];
}

function decoded(text: string): string {
  let amp = text.indexOf('&');
  if (amp === -1) return text;
  const parts: string[] = [];
  let at = 0;
  for (; amp !== -1; amp = text.indexOf('&', at)) {
    if (amp > at) parts.push(text.slice(at, amp));
    const next = text.charCodeAt(amp + 1);
    if (next === 0x6c && text.startsWith('lt;', amp + 1)) { parts.push('<'); at = amp + 4; continue; }
    if (next === 0x67 && text.startsWith('gt;', amp + 1)) { parts.push('>'); at = amp + 4; continue; }
    if (next === 0x61) {
      if (text.startsWith('amp;', amp + 1)) { parts.push('&'); at = amp + 5; continue; }
      if (text.startsWith('apos;', amp + 1)) { parts.push("'"); at = amp + 6; continue; }
    }
    if (next === 0x71 && text.startsWith('quot;', amp + 1)) { parts.push('"'); at = amp + 6; continue; }
    if (next !== 0x23) refuse();
    const radix = text.charCodeAt(amp + 2) === 0x78 ? 16 : 10;
    const first = amp + (radix === 16 ? 3 : 2);
    const maxDigits = radix === 16 ? 6 : 7;
    let end = first, point = 0;
    for (let digit; end - first < maxDigits && (digit = digitOf(text.charCodeAt(end), radix)) !== -1; end++) point = point * radix + digit;
    if (end === first || text.charCodeAt(end) !== 0x3b || !allowed(point)) refuse();
    parts.push(String.fromCodePoint(point));
    at = end + 1;
  }
  if (at < text.length) parts.push(text.slice(at));
  return parts.join('');
}

export function readXml(text: string): unknown {
  if ((text.length * 3 > MAX_BYTES && Buffer.byteLength(text) > MAX_BYTES) || NO_CHARACTER.test(text)) return undefined;
  const stack: Open[] = [];
  let root: Record<string, unknown> | undefined;
  try {
    const len = text.length;
    let at = text.startsWith('<?') ? DECLARATION.exec(text)?.[0].length ?? 0 : 0;
    while (at < len) {
      const lt = text.indexOf('<', at);
      const end = lt === -1 ? len : lt;
      const open = stack[stack.length - 1];
      if (end > at) {
        if (open === undefined || open.children !== undefined) {
          if (hasNonSpace(text, at, end)) refuse();
        } else if (open.text === '') {
          open.text = text.slice(at, end);
        } else {
          open.text += text.slice(at, end);
        }
      }
      if (lt === -1) break;
      const closing = text.charCodeAt(lt + 1) === 0x2f;
      let pos = lt + (closing ? 2 : 1);
      if (!isNameStart(text.charCodeAt(pos))) refuse();
      const nameStart = pos;
      pos += 1;
      while (pos < len && isNameChar(text.charCodeAt(pos))) pos += 1;
      const name = text.slice(nameStart, pos);
      if (name === '__proto__' || name === 'constructor' || name === 'prototype') refuse();
      let empty = false;
      const afterName = text.charCodeAt(pos);
      if (afterName === 0x3e) {
        at = pos + 1;
      } else if (!closing && afterName === 0x2f && text.charCodeAt(pos + 1) === 0x3e) {
        empty = true;
        at = pos + 2;
      } else {
        at = pos;
        for (;;) {
          const spaceStart = at;
          while (at < len && isSpace(text.charCodeAt(at))) at += 1;
          const code = text.charCodeAt(at);
          if (code === 0x3e) { at += 1; break; }
          if (!closing && code === 0x2f && text.charCodeAt(at + 1) === 0x3e) { empty = true; at += 2; break; }
          if (at === spaceStart || closing) refuse();
          const attribute = sticky(ATTRIBUTE, text, at);
          if (attribute === null) refuse();
          decoded(attribute[1] ?? attribute[2] ?? '');
          at += attribute[0].length;
        }
      }
      if (closing) {
        const node = stack.pop();
        if (node?.name !== name) refuse();
        if (node.children !== undefined && hasNonSpace(node.text, 0, node.text.length)) refuse();
        const value = node.children ?? decoded(node.text);
        const parent = stack[stack.length - 1];
        if (parent === undefined) root = { [node.name]: value };
        else attachChild(parent, node.name, value);
      } else {
        if (root !== undefined || stack.length >= MAX_DEPTH) refuse();
        if (empty) {
          const parent = stack[stack.length - 1];
          if (parent === undefined) root = { [name]: '' };
          else attachChild(parent, name, '');
          continue;
        }
        // Fast path for leaf elements (`<Tag>text</Tag>`): avoids pushing/popping a frame and re-slicing the closing name.
        const nextLt = text.indexOf('<', at);
        if (nextLt !== -1 && text.charCodeAt(nextLt + 1) === 0x2f
          && text.startsWith(name, nextLt + 2) && text.charCodeAt(nextLt + 2 + name.length) === 0x3e) {
          const value = nextLt === at ? '' : decoded(text.slice(at, nextLt));
          const parent = stack[stack.length - 1];
          if (parent === undefined) root = { [name]: value };
          else attachChild(parent, name, value);
          at = nextLt + 3 + name.length;
          continue;
        }
        stack.push({ name, children: undefined, text: '' });
      }
    }
    return stack.length === 0 ? root : undefined;
  } catch (error) {
    if (error === REFUSED) return undefined;
    throw error;
  }
}
