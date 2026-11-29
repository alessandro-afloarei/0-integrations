/** The largest answer read (10 MiB, the bound an error body has) and the deepest element. */
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_DEPTH = 32;
/** The leading XML declaration, UTF-8 only. */
const DECLARATION = /^<\?xml[ \t\r\n]+version[ \t\r\n]*=[ \t\r\n]*(["'])1\.\d+\1(?:[ \t\r\n]+encoding[ \t\r\n]*=[ \t\r\n]*(["'])utf-8\2)?(?:[ \t\r\n]+standalone[ \t\r\n]*=[ \t\r\n]*(["'])(?:yes|no)\3)?[ \t\r\n]*\?>/iu;
/** A name is never prefixed (`s3:Key`, `xmlns:x`): a `:` after one ends no tag. Sticky, so each is read in one pass. */
const NAME = /[A-Za-z_][A-Za-z0-9._-]*/uy;
const SPACES = /[ \t\r\n]*/uy;
const ATTRIBUTE = /[A-Za-z_][A-Za-z0-9._-]*[ \t\r\n]*=[ \t\r\n]*(?:"([^"<]*)"|'([^'<]*)')/uy;
const PROTOTYPE = ['__proto__', 'constructor', 'prototype'];
const ENTITIES = new Map([['lt', '<'], ['gt', '>'], ['amp', '&'], ['quot', '"'], ['apos', "'"]]);
const REFUSED = new Error('xml_refused');
function refuse(): never { throw REFUSED; }
const sticky = (pattern: RegExp, text: string, at: number) => { pattern.lastIndex = at; return pattern.exec(text); };
/** A code point XML allows as a character. */
const allowed = (point: number) => point === 0x9 || point === 0xa || point === 0xd || (point >= 0x20 && point <= 0xd7ff)
  || (point >= 0xe000 && point <= 0xfffd) || (point >= 0x10000 && point <= 0x10ffff);
/** A code point `allowed` refuses, written raw (a lone surrogate among them). */
const NO_CHARACTER = /[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u;
/** Text with the five predefined entities and character references decoded; any other `&` is refused. */
const decoded = (text: string) => text.replace(/&(?:([a-z]+)|#(\d{1,7})|#x([0-9a-fA-F]{1,6}));|&/gu, (_, name?: string, digits?: string, hex?: string) => {
  const point = digits === undefined ? hex === undefined ? undefined : Number.parseInt(hex, 16) : Number(digits);
  return (name === undefined ? point !== undefined && allowed(point) ? String.fromCodePoint(point) : undefined : ENTITIES.get(name)) ?? refuse();
});

/** The value a strict reader of element-only XML makes of an answer, or undefined when it is anything else (a DOCTYPE,
 * an entity, a comment, CDATA, a processing instruction but the leading declaration, a prefixed name, mixed content, a
 * second root, a name that is no plain one, a character XML refuses, depth past 32, a body past 10 MiB): the document
 * element the one top key, an element with children an object, a name met twice in one parent a list in order, a leaf
 * its text, an empty element `''`. Attributes are skipped. One pass, each tag read by sticky patterns: no input makes
 * it backtrack. */
export function readXml(answer: string): unknown {
  // One leading byte order mark is skipped, as a response's text decoder skips it: a body read raw reads the same.
  const text = answer.replace(/^\uFEFF/u, '');
  if (Buffer.byteLength(text) > MAX_BYTES || NO_CHARACTER.test(text)) return undefined;
  type Open = { name: string; children: Record<string, unknown> | undefined; text: string };
  const stack: Open[] = [];
  let root: Record<string, unknown> | undefined;
  const close = (node: Open) => {
    if (node.children !== undefined && /[^ \t\r\n]/u.test(node.text)) refuse(); // text beside child elements
    const value = node.children ?? decoded(node.text);
    const parent = stack.at(-1);
    if (parent === undefined) { root = { [node.name]: value }; return; }
    parent.children ??= {};
    const kept = Object.hasOwn(parent.children, node.name) ? parent.children[node.name] : undefined;
    if (Array.isArray(kept)) kept.push(value); // no value read is a list but one made here
    else parent.children[node.name] = kept === undefined ? value : [kept, value];
  };
  try {
    let at = DECLARATION.exec(text)?.[0].length ?? 0;
    while (at < text.length) {
      const lt = text.indexOf('<', at);
      const chunk = text.slice(at, lt === -1 ? text.length : lt);
      const open = stack.at(-1);
      if (open !== undefined) open.text += chunk;
      else if (/[^ \t\r\n]/u.test(chunk)) refuse(); // text outside the document element
      if (lt === -1) break;
      const closing = text[lt + 1] === '/';
      const name = sticky(NAME, text, lt + (closing ? 2 : 1))?.[0] ?? refuse(); // `<!`, `<?` and a prefix end here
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
        if (root !== undefined || stack.length >= MAX_DEPTH) refuse(); // a second root, or too deep
        const node: Open = { name, children: undefined, text: '' };
        if (empty) close(node);
        else stack.push(node);
      }
    }
    return stack.length === 0 ? root : undefined;
  } catch (error) {
    if (error === REFUSED) return undefined;
    throw error;
  }
}
