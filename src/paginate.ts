import { ProviderHttpError } from './errors.js';

export type Page<T> = { items: T[]; skipped: (string | null)[]; cursor: string | null };

export async function* paginate<T>(load: (cursor: string | undefined) => Promise<Page<T>>, from?: string): AsyncGenerator<Page<T>> {
  const seen = new Set(from === undefined ? [] : [from]);
  let cursor = from;
  for (;;) {
    const page = await load(cursor);
    yield page;
    if (page.cursor === null) return;
    if (seen.has(page.cursor)) throw new ProviderHttpError('invalid_response', null, 'cursor_repeated');
    seen.add(page.cursor);
    cursor = page.cursor;
  }
}
