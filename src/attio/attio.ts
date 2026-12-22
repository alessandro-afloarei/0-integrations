import { z } from 'zod';
import { ProviderHttpError } from '../errors.js';
import { createClient } from '../http.js';
import type { Page } from '../paginate.js';
import { parseAnswer, parseEntries } from '../parse.js';
import { readPath } from '../rules.js';
import { signInWith } from '../catalogue.js';
import { attio } from '../catalogue/attio.js';
import { datetime, pageSize, pathSegment } from '../shapes.js';
import { sameId, taskObjectMatches } from './identity.js';

export type AttioWorkspace = { workspace_id: string; workspace_name: string; workspace_slug: string; scope: string };
export type AttioValue = { attribute_type: string; active_until: string | null } & Record<string, unknown>;
export type AttioRecord = { id: { record_id: string }; created_at: string; web_url: string; values: Record<string, AttioValue[]> };
export type AttioNote = { id: { note_id: string }; parent_object: string; parent_record_id: string; title: string; content_plaintext: string; created_at: string };
export type AttioMember = { id: { workspace_member_id: string }; first_name: string; last_name: string; email_address: string };
type LinkedQuery = { object: string; recordId: string; cursor?: string | undefined };
type LinkedRecord = { object_slug: string; object_id: string; record_id: string };
type MeetingTime = { datetime: string; timezone: string | null } | { date: string };
export type AttioTask = {
  id: { workspace_id: string; task_id: string }; content_plaintext: string; created_at: string; deadline_at: string | null;
  is_completed: boolean; completed_at: string | null; linked_records: { target_object_id: string; target_record_id: string }[];
  assignees: { referenced_actor_type: string; referenced_actor_id: string }[];
};
export type AttioEmail = {
  id: { workspace_id: string; mailbox_id: string; email_id: string }; sent_at: string; direction: 'inbound' | 'outbound';
  subject_line: string | null; linked_records: LinkedRecord[];
  participants: { role: 'from' | 'reply-to' | 'to' | 'cc' | 'bcc'; email_address: string; email_domain: string; name: string | null }[];
};
export type AttioMeeting = {
  id: { workspace_id: string; meeting_id: string }; title: string; description: string; created_at: string; is_all_day: boolean;
  start: MeetingTime; end: MeetingTime; linked_records: LinkedRecord[];
  participants: { status: 'accepted' | 'tentative' | 'declined' | 'pending'; is_organizer: boolean; email_address: string | null; name: string | null }[];
};
export type AttioClient = {
  workspace(): Promise<AttioWorkspace>;
  records(input: { object: string; createdAfter?: string | undefined; cursor?: string | undefined }): Promise<Page<AttioRecord>>;
  notes(cursor?: string): Promise<Page<AttioNote>>;
  tasks(input: LinkedQuery): Promise<Page<AttioTask>>;
  emails(input: LinkedQuery): Promise<Page<AttioEmail>>;
  meetings(input: LinkedQuery): Promise<Page<AttioMeeting>>;
  members(): Promise<AttioMember[]>;
};

const id = z.string().min(1).max(200);
const workspaceSchema = z.object({ active: z.literal(true), workspace_id: id, workspace_name: z.string(), workspace_slug: z.string(), scope: z.string() });
const valueSchema = z.looseObject({ attribute_type: z.string(), active_until: z.string().nullable() });
const recordSchema = z.object({ id: z.object({ record_id: id }), created_at: datetime, web_url: z.string(), values: z.record(z.string(), z.array(valueSchema)) });
const noteSchema = z.object({ id: z.object({ note_id: id }), parent_object: z.string(), parent_record_id: id, title: z.string(), content_plaintext: z.string(), created_at: datetime });
const memberSchema = z.object({ id: z.object({ workspace_member_id: id }), first_name: z.string(), last_name: z.string(), email_address: z.string() });
const listSchema = z.object({ data: z.array(z.unknown()) });
const cursorSchema = listSchema.extend({ pagination: z.object({ next_cursor: z.string().min(1).nullable() }) });
const taskSchema = z.object({
  id: z.object({ workspace_id: id, task_id: id }), content_plaintext: z.string(), created_at: datetime,
  deadline_at: z.union([z.iso.date(), datetime]).nullable(), is_completed: z.boolean(), completed_at: datetime.nullable(),
  linked_records: z.array(z.object({ target_object_id: id, target_record_id: id })),
  assignees: z.array(z.object({ referenced_actor_type: id, referenced_actor_id: id })),
});
const linkedRecords = z.array(z.object({ object_slug: id, object_id: id, record_id: id }));
const emailSchema = z.object({
  id: z.object({ workspace_id: id, mailbox_id: id, email_id: id }), sent_at: datetime, direction: z.enum(['inbound', 'outbound']),
  subject_line: z.string().nullable(), linked_records: linkedRecords,
  participants: z.array(z.object({ role: z.enum(['from', 'reply-to', 'to', 'cc', 'bcc']), email_address: z.string(), email_domain: z.string(), name: z.string().nullable() })),
});
const meetingTime = z.union([z.object({ datetime: z.iso.datetime({ offset: true, local: true }), timezone: z.string().nullable() }), z.object({ date: z.iso.date() })]);
const meetingSchema = z.object({
  id: z.object({ workspace_id: id, meeting_id: id }), title: z.string(), description: z.string(), created_at: datetime, is_all_day: z.boolean(),
  start: meetingTime, end: meetingTime, linked_records: linkedRecords,
  participants: z.array(z.object({ status: z.enum(['accepted', 'tentative', 'declined', 'pending']), is_organizer: z.boolean(), email_address: z.string().nullable(), name: z.string().nullable() })),
});
const entryId = (key: string) => (entry: object) => readPath(entry, `id.${key}_id`);

function linkedQuery({ object, recordId }: LinkedQuery, plural = false) {
  if (!object.trim() || !recordId.trim() || recordId.includes(',')) throw new TypeError('record_invalid');
  return { linked_object: object, [plural ? 'linked_record_ids' : 'linked_record_id']: recordId };
}

export function attioClient(input: { apiKey: string; fetch: typeof fetch; minIntervalMs?: number; pageSize?: number }): AttioClient {
  const size = input.pageSize === undefined ? undefined : pageSize(input.pageSize, 1000);
  const http = createClient(signInWith(attio, 'key'), { token: input.apiKey, fetch: input.fetch, minIntervalMs: input.minIntervalMs });
  const paged = <T>(key: string, schema: z.ZodType<T>, data: unknown[], offset: number, limit: number): Page<T> =>
    ({ ...parseEntries(schema, data, entryId(key)), cursor: data.length < limit ? null : String(offset + limit) });
  const linkedPage = async <T extends { linked_records: LinkedRecord[] }>(kind: 'email' | 'meeting', schema: z.ZodType<T>, query: LinkedQuery): Promise<Page<T>> => {
    const limit = kind === 'email' ? Math.min(size ?? 25, 50) : Math.min(size ?? 50, 200);
    const page = parseAnswer(cursorSchema, await http.json(`/${kind}s`, { query: {
      ...linkedQuery(query, kind === 'email'), limit: String(limit), ...(query.cursor ? { cursor: query.cursor } : {}),
    } }));
    const related = schema.refine(row => row.linked_records.some(link => sameId(link.record_id, query.recordId) &&
      (link.object_slug === query.object || sameId(link.object_id, query.object))));
    return { ...parseEntries(related, page.data, entryId(kind)), cursor: page.pagination.next_cursor };
  };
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
      const offset = offsetOf(cursor), limit = size ?? 500;
      const answer = await http.json(`/objects/${pathSegment(object)}/records/query`, { method: 'POST', idempotent: true,
        json: { ...(createdAfter ? { filter: { created_at: { $gt: createdAfter } } } : {}),
          sorts: [{ direction: 'asc', attribute: 'created_at' }, { direction: 'asc', attribute: 'record_id' }], limit, offset } });
      return paged('record', recordSchema, parseAnswer(listSchema, answer).data, offset, limit);
    },
    async notes(cursor) {
      const offset = offsetOf(cursor), limit = Math.min(size ?? 50, 50);
      return paged('note', noteSchema, parseAnswer(listSchema, await http.json('/notes', { query: { limit: String(limit), offset: String(offset) } })).data, offset, limit);
    },
    async tasks(query) {
      const offset = offsetOf(query.cursor), limit = size ?? 500;
      const answer = await http.json('/tasks', { query: { ...linkedQuery(query), limit: String(limit), offset: String(offset) } });
      const related = taskSchema.refine(task => task.linked_records.some(link => sameId(link.target_record_id, query.recordId) &&
        taskObjectMatches(link.target_object_id, query.object)));
      return paged('task', related, parseAnswer(listSchema, answer).data, offset, limit);
    },
    emails: query => linkedPage('email', emailSchema, query),
    meetings: query => linkedPage('meeting', meetingSchema, query),
    members: async () => parseEntries(memberSchema, parseAnswer(listSchema, await http.json('/workspace_members')).data).items,
  };
}
