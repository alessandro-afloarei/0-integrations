import { z } from 'zod';
import { exa } from '../catalogue/exa.js';
import type { Route } from '../testing.js';
import type { SearchHit } from './exa.js';

const searchRequest = z.object({ query: z.string() });

export function fakeExa(data: { hits: (query: string) => readonly SearchHit[]; costUsd: number }): Route[] {
  return [{ method: 'POST', url: `${exa.http.baseUrl}/search`, async respond(request) {
    const { query } = searchRequest.parse(await request.json());
    return Response.json({ results: data.hits(query), costDollars: { total: data.costUsd } });
  } }];
}
