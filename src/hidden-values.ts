import { ResultBlocked } from './errors.js';
import { isRawJSON, rawJSON } from './paging.js';
import { isRecord } from './rules.js';
import type { AgentTool } from './tools.js';

export type HiddenValues = {
  /** Names of fields, as the provider writes them. Case, `_`, `-`, `.` and spaces make no difference. */
  fields?: readonly string[];
  /** What to look for inside any text or number: a payment card's number, an IBAN, an email address, or a pattern of your own. */
  values?: readonly ('card' | 'iban' | 'email' | RegExp)[] };

const HIDDEN = '[hidden]', MAX_DEPTH = 100;
type Found = readonly [start: number, end: number];
type Finder = (text: string) => Found[];
const plain = (name: string) => name.toLowerCase().replace(/[\s_.-]/gu, '');

// From each `start`, the longest stretch of `unit`s, with a space or a dash between them where `gap` allows one, that is `good` and ends where the run of units does.
const stretches = (start: RegExp, unit: RegExp, [min, max]: readonly [number, number], gap: (length: number) => boolean, good: (bare: string) => boolean): Finder => text => {
  const found: Found[] = [];
  for (const { index } of text.matchAll(start)) {
    if (index < (found.at(-1)?.[1] ?? 0)) continue;
    let bare = '', end = 0;
    for (let at = index; at < text.length && bare.length < max; at += 1) {
      const more = unit.test(text[at + 1] ?? '');
      if (unit.test(text[at] ?? '')) {
        bare += text[at] ?? '';
        if (bare.length >= min && !more && good(bare)) end = at + 1;
      } else if (!(/[ -]/u.test(text[at] ?? '') && more && gap(bare.length))) break;
    }
    if (end > 0) found.push([index, end]);
  }
  return found;
};
// The first digits and lengths the card networks use, and the check digit.
const isCard = (digits: string) => /^(?:4(?:\d{12}|\d{15}|\d{18})|5[1-5]\d{14}|2[2-7]\d{14}|3[47]\d{13}|3[0689]\d{12}|35\d{14}|6\d{15,18})$/u.test(digits)
  && Array.from(digits).reverse().reduce((sum, digit, at) => sum + (at % 2 === 0 ? Number(digit) : Number(digit) * 2 - (Number(digit) > 4 ? 9 : 0)), 0) % 10 === 0;
const isIban = (text: string) => Array.from(text.slice(4) + text.slice(0, 4)).reduce((rest, each) => { const value = parseInt(each, 36); return (rest * (value > 9 ? 100 : 10) + value) % 97; }, 0) === 1;
const matching = (pattern: RegExp): Finder => {
  const every = new RegExp(pattern.source, `${pattern.flags.replace(/[gy]/gu, '')}g`);
  return text => [...text.matchAll(every)].filter(([all]) => all !== '').map(({ index, 0: all }) => [index, index + all.length]);
};
const FINDERS = {
  // The first group is of four, and the others differ between networks.
  card: stretches(/(?<!\d|\d\.)\d/gu, /\d/u, [13, 19], length => length >= 4, isCard),
  // Written in groups of four.
  iban: stretches(/(?<![\da-z])[a-z]{2}\d{2}/giu, /[\da-z]/iu, [15, 34], length => length % 4 === 0, isIban),
  // From the start of a word alone: from each of its letters, a long one such as a file's text would take minutes.
  email: matching(/(?<![\p{L}\p{N}._%+'-])[\p{L}\p{N}._%+'-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/u) };

// A field's name as a word of a text, such as a query that asks for it, with or without signs between its letters.
const naming = (field: string) => `(?<![\\da-z])${Array.from(plain(field), each => each.replace(/[^\p{L}\p{N}]/gu, '\\$&')).join('[\\s_.-]*')}(?![\\da-z])`;
// A number JavaScript would write otherwise, such as a long id, stays as it is written.
const exact = (_key: string, value: unknown, context?: { source: string }) => (typeof value === 'number' && context && String(value) !== context.source ? rawJSON(context.source) : value);
const decoded = (text: string) => { try { return decodeURIComponent(text); } catch { return text; } };
// A text as a person or a browser reads it: what an address or a page writes in code is its sign, a full-width digit is a digit, and a sign that takes no room is not there.
const clear = (text: string) => text.replace(/(?:%[\da-f]{2})+/giu, decoded).replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|commat|period);/giu, (all, ten?: string, sixteen?: string) => {
  const code = ten === undefined && sixteen === undefined ? (/^&c/iu.test(all) ? 64 : 46) : parseInt(ten ?? sixteen ?? '', ten === undefined ? 16 : 10);
  return code <= 0x10ffff ? String.fromCodePoint(code) : all;
}).normalize('NFKC').replace(/\p{Default_Ignorable_Code_Point}/gu, '');

/**
 * The same tools, where a model is never given the fields and values you name, and cannot send them. In a result each is replaced by `[hidden]`, and where it cannot be told
 * which value is meant, the whole result is held back with `ResultBlocked`. A call whose arguments name such a field or hold such a value is refused before anything is sent.
 */
export function hideValues(tools: readonly AgentTool[], { fields = [], values = [] }: HiddenValues): AgentTool[] {
  const names = new Set(fields.map(plain));
  if (names.has('')) throw new TypeError('hidden_field_invalid');
  // Rules that hide nothing would look like ones that do.
  if (names.size + values.length === 0) throw new TypeError('hidden_values_missing');
  const finders = values.map(value => (typeof value === 'string' ? FINDERS[value] : matching(value))), words = fields.map(field => new RegExp(naming(field), 'iu')),
    // Given a value in words, as `salary: 4000`, `"salary":4000` or `<salary>4000`, in a text that is no JSON.
    given = fields.map(field => new RegExp(`${naming(field)}["'\\s_.-]*[:=>]`, 'iu'));
  const find = (text: string) => finders.flatMap(finder => finder(text)).sort(([a], [b]) => a - b);
  const holds = (text: string) => { const read = clear(text); return find(text).length > 0 || (read !== text && find(read).length > 0); };
  // The name of a column, in a table written as text: alone on a line, or between commas, semicolons, tabs, bars or wide spaces.
  const headed = (text: string) => clear(text).split(/[,;|\t\r\n]| {2,}/u).some(cell => names.has(plain(cell).replace(/["'*`]/gu, '')));
  // A number as it is written and as it reads: 4.1e3 is 4100.
  const counts = (value: number | { rawJSON: string }) => holds(String(typeof value === 'number' ? value : Number(value.rawJSON))) || (typeof value !== 'number' && holds(value.rawJSON));
  const asks = (text: string) => words.some(word => word.test(clear(text)));
  // Also as one step of a path, such as `properties.salary.value`.
  const named = (name: string) => [clear(name), ...clear(name).split(/[.[\]]+(?!\s)/u)].some(each => names.has(plain(each)));
  // A record kept as text inside a record.
  const inside = (text: string): unknown => {
    if (!/^\s*[[{"]/u.test(text)) return undefined;
    try { return JSON.parse(text, exact); } catch { return undefined; }
  };

  function shownText(text: string, depth: number): string {
    const inner = inside(text);
    if (inner !== undefined) {
      // As it was only where it says no more than what was looked at: a name given twice has a value that parsing drops.
      const shown = JSON.stringify(shownOf(inner, depth + 1)), bare = (json: string) => json.replace(/\s/gu, '');
      return bare(shown) === bare(text) ? text : shown;
    }
    if (headed(text)) throw new ResultBlocked();
    if (given.some(each => each.test(clear(text)))) return HIDDEN;
    let shown = '', at = 0;
    for (const [start, end] of find(text)) {
      if (start >= at) shown += text.slice(at, start) + HIDDEN;
      at = Math.max(at, end);
    }
    shown += text.slice(at);
    // One that is there only as a person reads it has no place of its own in the text.
    return holds(shown) ? HIDDEN : shown;
  }
  function shownOf(value: unknown, depth = 0): unknown {
    if (typeof value === 'string') return shownText(value, depth);
    if (typeof value === 'number' || isRawJSON(value)) return counts(value) ? HIDDEN : value;
    if (value === null || value === undefined || typeof value === 'boolean') return value;
    const list = Array.isArray(value);
    // What is not plain data cannot be looked into.
    if (depth > MAX_DEPTH || (!list && (!isRecord(value) || ![Object.prototype, null].includes(Object.getPrototypeOf(value) as object | null)))) throw new ResultBlocked();
    const pairs = Object.entries(value);
    // A name that is given as a value, as in `{ name: 'ssn', value: '…' }` or at the head of a table: where the value of it is, is not said.
    if (pairs.some(([, each]) => typeof each === 'string' && named(each))) throw new ResultBlocked();
    if (list) return pairs.map(([, each]) => shownOf(each, depth + 1));
    return Object.fromEntries(pairs.map(([name, each]) => {
      if (holds(name)) throw new ResultBlocked();
      return [name, named(name) ? HIDDEN : shownOf(each, depth + 1)];
    }));
  }
  const sends = (value: unknown, depth = 0): boolean => {
    if (typeof value === 'number' || isRawJSON(value)) return counts(value);
    if (typeof value === 'string') return holds(value) || asks(value) || sends(inside(value), depth + 1);
    return typeof value === 'object' && value !== null && (depth > MAX_DEPTH || Object.entries(value).some(([name, each]) => (!Array.isArray(value) && (asks(name) || holds(name))) || sends(each, depth + 1)));
  };

  return tools.map(tool => ({ ...tool, async execute(args, options) {
    if (!isRecord(args)) throw new TypeError('args_invalid');
    for (const [name, value] of Object.entries(args)) if (sends({ [name]: value })) throw new TypeError(holds(name) ? 'value_blocked' : `value_blocked: ${name}`);
    return shownOf(await tool.execute(args, options));
  } }));
}
