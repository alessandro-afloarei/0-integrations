import { z } from 'zod';
import { createClient } from '../http.js';
import { parseAnswer } from '../parse.js';
import { exa } from '../catalogue/exa.js';

export type SearchHit = { url: string; title: string; text: string; publishedDate: string | null };
export type SearchOptions = { category?: 'news'; numResults: number };
export type ExaClient = { search(query: string, options: SearchOptions): Promise<{ hits: SearchHit[]; costUsd: number }> };

const searchSchema = z.object({
  results: z.array(z.object({ url: z.string(), title: z.string().nullish(), text: z.string().nullish(), publishedDate: z.string().nullish() })),
  costDollars: z.object({ total: z.number() }).nullish(),
});

export function exaClient(input: { apiKey: string; fetch: typeof fetch }): ExaClient {
  const http = createClient(exa, { token: input.apiKey, fetch: input.fetch });
  return {
    async search(query, options) {
      const json = { query, type: 'auto', numResults: options.numResults, contents: { text: { maxCharacters: 2000 } }, category: options.category };
      const answer = parseAnswer(searchSchema, await http.json('/search', { method: 'POST', json, idempotent: true }));
      return { hits: answer.results.flatMap(r => (r.text ? [{ url: r.url, title: r.title ?? r.url, text: r.text, publishedDate: r.publishedDate ?? null }] : [])),
        costUsd: answer.costDollars?.total ?? 0 };
    },
  };
}
