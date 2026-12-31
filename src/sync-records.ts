import { sorted } from './paging.js';
import { isRecord } from './rules.js';
import { sha256 } from './sigv4.js';

export function recordId(raw: unknown): string | null {
  const id = isRecord(raw) ? raw.id : undefined;
  // An id Postgres cannot keep in the records key is no id: the record is counted, and the pass is not complete.
  // 512 characters stay under the size a btree index entry may have.
  if (typeof id === 'string') return id !== '' && id.length <= 512 && !id.includes('\0') && id.isWellFormed() ? id : null;
  return Number.isSafeInteger(id) ? String(id) : null;
}

export const recordHash = (raw: unknown): string => sha256(JSON.stringify(raw, sorted));

// `jsonb` refuses \u0000 and a surrogate with no pair, in a key as much as in a value.
const bare = (text: string) => text.replaceAll('\0', '').toWellFormed();
const stripped = (_key: string, value: unknown) => (typeof value === 'string' ? bare(value)
  : isRecord(value) ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [bare(key), inner])) : value);

export const storedPayload = (raw: unknown): string => JSON.stringify(raw, stripped);

/** The keys a path may stand for, as `readPath` reads it: `a.b` is the key `a.b`, and the key `b` in `a`. */
export function keysOf(path: string): string[][] {
  const dot = path.indexOf('.');
  return [[path], ...dot === -1 ? [] : keysOf(path.slice(dot + 1)).map(keys => [path.slice(0, dot), ...keys])];
}

function omitted(record: Record<string, unknown>, [key = '', ...rest]: readonly string[]): Record<string, unknown> {
  if (!Object.hasOwn(record, key)) return record;
  const inner = record[key];
  // A path into a list leaves out the list: its other items hold the same kind of thing.
  if (rest.length === 0 || Array.isArray(inner)) return Object.fromEntries(Object.entries(record).filter(([name]) => name !== key));
  return isRecord(inner) ? { ...record, [key]: omitted(inner, rest) } : record;
}
/** The item without the fields the paths name. */
export const withoutFields = (item: unknown, paths: readonly string[]): unknown => (isRecord(item) ? paths.flatMap(keysOf).reduce(omitted, item) : item);
