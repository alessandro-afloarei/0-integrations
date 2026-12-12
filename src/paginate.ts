import { ProviderHttpError } from './errors.js';

export type Page<T> = { items: T[]; skipped: (string | null)[]; cursor: string | null };

export async function* paginate<T>(load: (cursor: string | undefined) => Promise<Page<T>>, from?: string): AsyncGenerator<Page<T>> {
  const seen = new Set(from === undefined ? [] : [from]);
  let cursor = from;
  for (;;) {
    const page = await load(cursor);
    if (page.cursor !== null && seen.has(page.cursor)) throw new ProviderHttpError('invalid_response', null, 'cursor_repeated');
    yield page;
    if (page.cursor === null) return;
    seen.add(page.cursor);
    cursor = page.cursor;
  }
}
