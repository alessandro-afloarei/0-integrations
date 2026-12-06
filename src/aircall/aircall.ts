import { z } from 'zod';
import { ProviderHttpError } from '../errors.js';
import { client } from '../client.js';
import type { Page } from '../paginate.js';
import { parseAnswer, parseEntries } from '../parse.js';
import { aircall } from '../catalogue/aircall.js';

export type AircallUser = { id: number; name: string; email: string };
export type AircallContact = { id: number; first_name: string | null; last_name: string | null; company_name: string | null; emails: { value: string }[] };
export type AircallCall = {
  id: number; direction: 'inbound' | 'outbound'; status: string; started_at: number; answered_at: number | null; ended_at: number | null;
  raw_digits: string; asset: string | null; user: AircallUser | null; contact: AircallContact | null;
};
export type AircallUtterance = {
  start_time: number; end_time: number; text: string; participant_type: 'internal' | 'external' | 'ai_voice_agent';
  user_id?: number | undefined; phone_number?: string | undefined;
};
export type AircallClient = {
  company(): Promise<{ name: string }>;
  calls(query: { from?: number | undefined; cursor?: string | undefined }): Promise<Page<AircallCall>>;
  transcript(callId: number): Promise<AircallUtterance[] | null>;
};

const userSchema = z.object({ id: z.number().int(), name: z.string(), email: z.string() });
const callSchema = z.object({
  id: z.number().int().positive(), direction: z.enum(['inbound', 'outbound']), status: z.string(),
  started_at: z.number().int(), answered_at: z.number().int().nullable(), ended_at: z.number().int().nullable(),
  raw_digits: z.string(), asset: z.string().nullable(), user: userSchema.nullable(),
  contact: z.object({ id: z.number().int(), first_name: z.string().nullable(), last_name: z.string().nullable(),
    company_name: z.string().nullable(), emails: z.array(z.object({ value: z.string() })) }).nullish().transform(c => c ?? null),
});
const utteranceSchema = z.object({ start_time: z.number(), end_time: z.number(), text: z.string(),
  participant_type: z.enum(['internal', 'external', 'ai_voice_agent']),
  user_id: z.union([z.number().int(), z.string().regex(/^\d+$/u).transform(Number)]).nullish().transform(id => id ?? undefined),
  phone_number: z.string().nullish().transform(phone => phone ?? undefined) });
const listSchema = z.object({ calls: z.array(z.unknown()), meta: z.object({ next_page_link: z.string().nullable() }) });
const transcriptSchema = z.object({ transcription: z.object({ content: z.object({ utterances: z.array(utteranceSchema) }) }) });
const companySchema = z.object({ company: z.object({ name: z.string() }) });
const LISTING_CAP = 10_000;
const CURSOR = /^(\d*):([1-9]\d*)$/u;

export function aircallClient(input: { apiId: string; apiToken: string; fetch: typeof fetch; minIntervalMs?: number; pageSize?: number }): AircallClient {
  const api = client(aircall, { token: input.apiToken, values: { apiId: input.apiId }, fetch: input.fetch, minIntervalMs: input.minIntervalMs });
  return {
    company: async () => parseAnswer(companySchema, await api.json('/company')).company,
    async calls({ from, cursor }) {
      const position = cursor === undefined ? null : CURSOR.exec(cursor);
      if (cursor !== undefined && !position) throw new TypeError('cursor_invalid');
      const start = position ? (position[1] ? Number(position[1]) : undefined) : from;
      const pageNumber = position ? Number(position[2]) : 1;
      const perPage = input.pageSize ?? 50;
      const query: Record<string, string> = { order: 'asc', per_page: String(perPage), fetch_contact: 'true',
        ...(start !== undefined ? { from: String(start) } : {}), ...(pageNumber > 1 ? { page: String(pageNumber) } : {}) };
      const page = parseAnswer(listSchema, await api.json('/calls', { query }));
      const parsed = parseEntries(callSchema, page.calls);
      const restart = (parsed.items.at(-1)?.started_at ?? 0) - 1;
      if (pageNumber * perPage >= LISTING_CAP && page.calls.length === perPage && restart > (start ?? 0)) return { ...parsed, cursor: `${String(restart)}:1` };
      return { ...parsed, cursor: page.meta.next_page_link === null ? null : `${start === undefined ? '' : String(start)}:${String(pageNumber + 1)}` };
    },
    async transcript(callId) {
      const answer = await api.calls.transcript({ callId }).catch((error: unknown) => {
        if (error instanceof ProviderHttpError && error.status === 403) throw new ProviderHttpError('request_failed', 403, 'ai_assist_required');
        throw error;
      });
      return answer === null ? null : parseAnswer(transcriptSchema, answer).transcription.content.utterances;
    },
  };
}
