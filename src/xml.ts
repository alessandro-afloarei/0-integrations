const MAX_BYTES = 10 * 1024 * 1024;
const MAX_DEPTH = 32;
const DECLARATION = /^<\?xml[ \t\r\n]+version[ \t\r\n]*=[ \t\r\n]*(["'])1\.\d+\1(?:[ \t\r\n]+encoding[ \t\r\n]*=[ \t\r\n]*(["'])utf-8\2)?(?:[ \t\r\n]+standalone[ \t\r\n]*=[ \t\r\n]*(["'])(?:yes|no)\3)?[ \t\r\n]*\?>/iu;
const NAME = /[A-Za-z_][A-Za-z0-9._-]*/uy;
const SPACES = /[ \t\r\n]*/uy;
const ATTRIBUTE = /[A-Za-z_][A-Za-z0-9._-]*[ \t\r\n]*=[ \t\r\n]*(?:"([^"<]*)"|'([^'<]*)')/uy;
const PROTOTYPE = ['__proto__', 'constructor', 'prototype'];
const ENTITIES = [['lt;', 0x3c], ['gt;', 0x3e], ['amp;', 0x26], ['quot;', 0x22], ['apos;', 0x27]] as const;
const REFUSED = new Error('xml_refused');
function refuse(): never { throw REFUSED; }
const sticky = (pattern: RegExp, text: string, at: number) => { pattern.lastIndex = at; return pattern.exec(text); };
const allowed = (point: number) => point === 0x9 || point === 0xa || point === 0xd || (point >= 0x20 && point <= 0xd7ff)
  || (point >= 0xe000 && point <= 0xfffd) || (point >= 0x10000 && point <= 0x10ffff);
const NO_CHARACTER = /[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u;
const digitOf = (code: number, radix: number) => code >= 0x30 && code <= 0x39 ? code - 0x30
  : radix === 16 && code >= 0x61 && code <= 0x66 ? code - 0x57 : radix === 16 && code >= 0x41 && code <= 0x46 ? code - 0x37 : -1;

const decoded = (text: string) => {
  let amp = text.indexOf('&');
  if (amp === -1) return text;
  const units = new Uint16Array(text.length);
  let length = 0, at = 0;
  for (; amp !== -1; amp = text.indexOf('&', at)) {
    for (; at < amp; at++) units[length++] = text.charCodeAt(at);
    const entity = ENTITIES.find(([name]) => text.startsWith(name, amp + 1));
    if (entity !== undefined) { units[length++] = entity[1]; at = amp + 1 + entity[0].length; continue; }
    if (text[amp + 1] !== '#') refuse();
    const radix = text[amp + 2] === 'x' ? 16 : 10;
    const first = amp + (radix === 16 ? 3 : 2);
    let end = first, point = 0;
    for (let digit; end - first < (radix === 16 ? 6 : 7) && (digit = digitOf(text.charCodeAt(end), radix)) !== -1; end++) point = point * radix + digit;
    if (end === first || text[end] !== ';' || !allowed(point)) refuse();
    if (point > 0xffff) units[length++] = 0xd800 + ((point - 0x10000) >> 10);
    units[length++] = point > 0xffff ? 0xdc00 + ((point - 0x10000) & 0x3ff) : point;
    at = end + 1;
  }
  for (; at < text.length; at++) units[length++] = text.charCodeAt(at);
  let out = '';
  for (let from = 0; from < length; from += 8192) out += String.fromCharCode(...units.subarray(from, Math.min(from + 8192, length)));
  return out;
};

export function readXml(text: string): unknown {
  if (Buffer.byteLength(text) > MAX_BYTES || NO_CHARACTER.test(text)) return undefined;
  type Open = { name: string; children: Record<string, unknown> | undefined; text: string };
  const stack: Open[] = [];
  let root: Record<string, unknown> | undefined;
  const close = (node: Open) => {
    if (node.children !== undefined && /[^ \t\r\n]/u.test(node.text)) refuse();
    const value = node.children ?? decoded(node.text);
    const parent = stack.at(-1);
    if (parent === undefined) { root = { [node.name]: value }; return; }
    parent.children ??= {};
    const kept = Object.hasOwn(parent.children, node.name) ? parent.children[node.name] : undefined;
    if (Array.isArray(kept)) kept.push(value);
    else parent.children[node.name] = kept === undefined ? value : [kept, value];
  };
  try {
    let at = DECLARATION.exec(text)?.[0].length ?? 0;
    while (at < text.length) {
      const lt = text.indexOf('<', at);
      const chunk = text.slice(at, lt === -1 ? text.length : lt);
      const open = stack.at(-1);
      if (open !== undefined) open.text += chunk;
      else if (/[^ \t\r\n]/u.test(chunk)) refuse();
      if (lt === -1) break;
      const closing = text[lt + 1] === '/';
      const name = sticky(NAME, text, lt + (closing ? 2 : 1))?.[0] ?? refuse();
      if (PROTOTYPE.includes(name)) refuse();
      at = lt + (closing ? 2 : 1) + name.length;
      let empty = false;
      for (;;) {
        const space = sticky(SPACES, text, at)?.[0] ?? '';
        at += space.length;
        if (text[at] === '>' || (!closing && text.startsWith('/>', at))) { empty = text[at] === '/'; at += empty ? 2 : 1; break; }
        const attribute = space === '' || closing ? null : sticky(ATTRIBUTE, text, at);
        if (attribute === null) refuse();
        decoded(attribute[1] ?? attribute[2] ?? '');
        at += attribute[0].length;
      }
      if (closing) {
        const node = stack.pop();
        if (node?.name !== name) refuse();
        close(node);
      } else {
        if (root !== undefined || stack.length >= MAX_DEPTH) refuse();
        const node: Open = { name, children: undefined, text: '' };
        if (empty) close(node); else stack.push(node);
      }
    }
    return stack.length === 0 ? root : undefined;
  } catch (error) {
    if (error === REFUSED) return undefined;
    throw error;
  }
}
