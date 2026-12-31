import { ProviderHttpError } from './errors.js';

// Structural subset so zod never appears in emitted .d.ts files.
type Schema<T> = { safeParse(data: unknown): { success: true; data: T } | { success: false } };

export function parseAnswer<T>(schema: Schema<T>, data: unknown): T {
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new ProviderHttpError('invalid_response', null);
  return parsed.data;
}

export function entryId(entry: unknown, idOf: (entry: object) => unknown = held => ('id' in held ? held.id : null)): string | null {
  const id = typeof entry === 'object' && entry !== null ? idOf(entry) : null;
  return typeof id === 'string' || typeof id === 'number' ? String(id) : null;
}

export function parseEntries<T>(schema: Schema<T>, entries: readonly unknown[], idOf?: (entry: object) => unknown): { items: T[]; skipped: (string | null)[] } {
  const items: T[] = [];
  const skipped: (string | null)[] = [];
  for (const entry of entries) {
    const parsed = schema.safeParse(entry);
    if (parsed.success) items.push(parsed.data);
    else skipped.push(entryId(entry, idOf));
  }
  return { items, skipped };
}
