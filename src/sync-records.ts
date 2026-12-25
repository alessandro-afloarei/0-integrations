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
