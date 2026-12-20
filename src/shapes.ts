import { z } from 'zod';

// @internal strips zod types from dist/shapes.d.ts via stripInternal.
/** @internal */
export const datetime = z.iso.datetime({ offset: true });
/** @internal */
export const orNull = <T extends z.ZodType>(schema: T) => schema.nullish().transform(value => value ?? null);
/** @internal */
export const text = orNull(z.string());
/** @internal */
export const emptyText = z.string().nullish().transform(value => value ?? '');
/** @internal */
export const count = orNull(z.number());

export function utc(value: string): string {
  if (!datetime.safeParse(value).success) throw new TypeError('date_invalid');
  return new Date(value).toISOString();
}

export function pageSize(limit = 100, max: number): number {
  if (!Number.isInteger(limit) || limit < 1 || limit > max) throw new TypeError('limit_invalid');
  return limit;
}

export function pathSegment(id: string): string {
  if (!id.trim() || id === '.' || id === '..') throw new TypeError('id_invalid');
  return encodeURIComponent(id);
}

export function parseUrl(text: string): URL | null {
  try { return new URL(text); } catch { return null; }
}
