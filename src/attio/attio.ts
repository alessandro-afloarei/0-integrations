import { z } from 'zod';
import { ProviderHttpError } from '../errors.js';
import { createClient } from '../http.js';
import type { Page } from '../paginate.js';
import { parseAnswer, parseEntries } from '../parse.js';
import { signInWith } from '../catalogue.js';
import { attio } from '../catalogue/attio.js';
import { datetime } from '../shapes.js';

export type AttioWorkspace = { workspace_id: string; workspace_name: string; workspace_slug: string; scope: string };
export type AttioValue = { attribute_type: string; active_until: string | null } & Record<string, unknown>;
export type AttioRecord = { id: { record_id: string }; created_at: string; web_url: string; values: Record<string, AttioValue[]> };
export type AttioNote = { id: { note_id: string }; parent_object: string; parent_record_id: string; title: string; content_plaintext: string; created_at: string };
export type AttioMember = { id: { workspace_member_id: string }; first_name: string; last_name: string; email_address: string };
export type AttioClient = {
  workspace(): Promise<AttioWorkspace>;
  records(input: { object: string; createdAfter?: string | undefined; cursor?: string | undefined }): Promise<Page<AttioRecord>>;
  notes(cursor?: string): Promise<Page<AttioNote>>;
  members(): Promise<AttioMember[]>;
};

const id = z.string().min(1).max(200);
const workspaceSchema = z.object({ active: z.literal(true), workspace_id: id, workspace_name: z.string(), workspace_slug: z.string(), scope: z.string() });
const valueSchema = z.looseObject({ attribute_type: z.string(), active_until: z.string().nullable() });
const recordSchema = z.object({ id: z.object({ record_id: id }), created_at: datetime, web_url: z.string(), values: z.record(z.string(), z.array(valueSchema)) });
const noteSchema = z.object({ id: z.object({ note_id: id }), parent_object: z.string(), parent_record_id: id, title: z.string(), content_plaintext: z.string(), created_at: datetime });
const memberSchema = z.object({ id: z.object({ workspace_member_id: id }), first_name: z.string(), last_name: z.string(), email_address: z.string() });
const listSchema = z.object({ data: z.array(z.unknown()) });
const entryId = (entry: object): unknown => { const ids = 'id' in entry ? entry.id : null; return typeof ids === 'object' && ids !== null ? Object.values(ids).at(-1) : null; };

export function attioClient(input: { apiKey: string; fetch: typeof fetch; minIntervalMs?: number; pageSize?: number }): AttioClient {
  const http = createClient(signInWith(attio, 'key'), { token: input.apiKey, fetch: input.fetch, minIntervalMs: input.minIntervalMs });
  const paged = <T>(schema: z.ZodType<T>, data: unknown[], offset: number, limit: number): Page<T> =>
    ({ ...parseEntries(schema, data, entryId), cursor: data.length < limit ? null : String(offset + limit) });
  const offsetOf = (cursor: string | undefined) => {
    const offset = Number(cursor ?? '0');
    if (!Number.isSafeInteger(offset) || offset < 0) throw new TypeError('cursor_invalid');
    return offset;
  };
  return {
    async workspace() {
      const answer = await http.json('/self').catch((error: unknown) => {
        if (error instanceof ProviderHttpError && error.status === 400) throw new ProviderHttpError('rejected', 400);
        throw error;
      });
      if (typeof answer === 'object' && answer !== null && 'active' in answer && answer.active === false) throw new ProviderHttpError('rejected', null, 'token_inactive');
      const { workspace_id, workspace_name, workspace_slug, scope } = parseAnswer(workspaceSchema, answer);
      return { workspace_id, workspace_name, workspace_slug, scope };
    },
    async records({ object, createdAfter, cursor }) {
      const offset = offsetOf(cursor), limit = input.pageSize ?? 500;
      const answer = await http.json(`/objects/${encodeURIComponent(object)}/records/query`, { method: 'POST', idempotent: true,
        json: { ...(createdAfter ? { filter: { created_at: { $gt: createdAfter } } } : {}),
          sorts: [{ direction: 'asc', attribute: 'created_at' }, { direction: 'asc', attribute: 'record_id' }], limit, offset } });
      return paged(recordSchema, parseAnswer(listSchema, answer).data, offset, limit);
    },
    async notes(cursor) {
      const offset = offsetOf(cursor), limit = Math.min(input.pageSize ?? 50, 50);
      return paged(noteSchema, parseAnswer(listSchema, await http.json('/notes', { query: { limit: String(limit), offset: String(offset) } })).data, offset, limit);
    },
    members: async () => parseEntries(memberSchema, parseAnswer(listSchema, await http.json('/workspace_members')).data).items,
  };
}
