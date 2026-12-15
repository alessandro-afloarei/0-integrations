import { z } from 'zod';
import { createClient } from '../http.js';
import type { Page } from '../paginate.js';
import { nextCursor } from '../paging.js';
import { parseAnswer, parseEntries } from '../parse.js';
import { breakcold } from '../catalogue/breakcold.js';

export type BreakcoldWorkspace = { id: string; name: string };
export type BreakcoldObject = { id: string; workspaceId: string; slug: string; isSystem: boolean };
export type BreakcoldView = { id: string; type: 'table' | 'kanban'; isDefault?: boolean | undefined; kanbanFieldDefinitionId?: string | null | undefined };
export type BreakcoldField = { id: string; objectTypeId: string; slug: string; name: string; fieldType: string; targetObjectTypeId?: string | null | undefined };
export type BreakcoldFieldOption = { id: string; value?: string | undefined; label: string };
export type BreakcoldRecord = { id: string; workspaceId: string; objectTypeId: string; objectTypeSlug?: string | undefined; displayName?: string | undefined; fields: Record<string, unknown>; isArchived: boolean; createdAt: number; updatedAt: number };
export type BreakcoldNote = { id: string; workspaceId: string; recordId?: string | undefined; title: string; content: string; contentPlain?: string | undefined; author?: { name: string } | undefined; createdAt: number; updatedAt: number };
export type BreakcoldTask = {
  id: string; workspaceId: string; recordId?: string | undefined; title: string; descriptionPlain?: string | undefined;
  status: 'todo' | 'done'; dueAt?: number | undefined; createdAt: number; updatedAt: number; assigneeUserIds?: string[] | undefined;
  linkedResources?: { resourceType: string; resourceId: string; label?: string | undefined; channel?: string | undefined }[] | undefined;
};
export type BreakcoldEvent = {
  id: string; recordId: string; category: 'crm' | 'communication' | 'task' | 'note' | 'file' | 'enrichment' | 'system' | 'activity';
  action: string; source: string; occurredAt: number; actor: { type: 'user' | 'system' | 'ai' | 'external'; userId?: string | undefined; name: string };
  changes: { fieldId: string | null; fieldName: string; fieldType: string | null; oldValue: string | null; newValue: string | null }[];
};
type Channel = 'email' | 'linkedin' | 'telegram' | 'whatsapp';
export type BreakcoldConversation = {
  id: string; workspaceId: string; workspaceIntegrationAccountId: string; channel: Channel; subject?: string | undefined; isClosed: boolean;
  lastMessageAtMs: number; lastInboundAtMs?: number | undefined; lastOutboundAtMs?: number | undefined; hasLinkedRecords?: boolean | undefined;
  linkedRecords?: { id: string; objectSlug?: string | undefined; name?: string | undefined }[] | undefined; attendeesTruncated?: boolean | undefined;
  attendees?: { id: string; displayName?: string | undefined; handle?: string | undefined; email?: string | undefined;
    isSelf?: boolean | undefined; isSender?: boolean | undefined; isWorkspaceMember?: boolean | undefined }[] | undefined;
};
export type BreakcoldMessage = {
  id: string; workspaceId: string; workspaceIntegrationAccountId: string; conversationId: string; channel?: Channel | undefined;
  direction: 'inbound' | 'outbound' | 'system'; subject?: string | undefined; textPlain?: string | undefined;
  sentAtMs: number; receivedAtMs?: number | undefined; attachmentCount?: number | undefined;
};
export type BreakcoldMeeting = {
  id: string; workspaceId: string; startTimeMs: number; endTimeMs?: number | undefined; startedAtMs?: number | undefined; endedAtMs?: number | undefined;
  title?: string | undefined; meetingUrl?: string | undefined; durationSec?: number | undefined; eventState?: 'active' | 'cancelled' | 'deleted' | undefined;
  organizerEmail?: string | undefined; attendeeEmails?: string[] | undefined;
  participants?: { id: string; name: string; email?: string | undefined; resolvedRecordId?: string | undefined }[] | undefined;
  hasTranscript: boolean; createdAt: number; updatedAt: number;
};
export type BreakcoldSegment = { id: string; meetingId: string; segmentIndex: number; participantName?: string | undefined; text: string; startSec: number; endSec: number };

export type BreakcoldClient = {
  workspaces(cursor?: string): Promise<Page<BreakcoldWorkspace>>;
  objects(workspaceId: string): Promise<BreakcoldObject[]>;
  fields(objectTypeId: string): Promise<BreakcoldField[]>;
  views(objectTypeId: string): Promise<BreakcoldView[]>;
  fieldOptions(fieldId: string): Promise<BreakcoldFieldOption[]>;
  records(input: { workspaceId: string; objectTypeSlug: string; archived: boolean; cursor?: string | undefined }): Promise<Page<BreakcoldRecord>>;
  record(recordId: string): Promise<BreakcoldRecord>;
  note(noteId: string): Promise<BreakcoldNote>;
  notes(recordId: string, cursor?: string): Promise<Page<BreakcoldNote>>;
  recordTasks(recordId: string, cursor?: string): Promise<Page<BreakcoldTask>>;
  recordEvents(recordId: string, cursor?: string): Promise<Page<BreakcoldEvent>>;
  conversations(recordId: string, cursor?: string): Promise<Page<BreakcoldConversation>>;
  messages(conversationId: string, cursor?: string): Promise<Page<BreakcoldMessage>>;
  meetings(input: { workspaceId: string; cursor?: string | undefined }): Promise<Page<BreakcoldMeeting>>;
  meeting(meetingId: string): Promise<BreakcoldMeeting>;
  segments(meetingId: string, cursor?: string): Promise<Page<BreakcoldSegment>>;
};

const id = z.string().min(1).max(1000).regex(/\S/u);
const timestamp = z.number().int().nonnegative().max(253_402_300_799_999);
const workspaceSchema = z.object({ id, name: z.string().min(1).max(500) });
const objectSchema = z.object({ id, workspaceId: id, slug: z.string(), isSystem: z.boolean() });
const viewSchema = z.object({ id, type: z.enum(['table', 'kanban']), isDefault: z.boolean().optional(), kanbanFieldDefinitionId: id.nullable().optional() });
const fieldSchema = z.object({ id, objectTypeId: id, slug: z.string(), name: z.string(), fieldType: z.string(), targetObjectTypeId: id.nullable().optional() });
const fieldOptionSchema = z.object({ id, value: z.string().optional(), label: z.string().max(500) });
const recordSchema = z.object({ id, workspaceId: id, objectTypeId: id, objectTypeSlug: z.string().optional(), displayName: z.string().max(500).optional(),
  fields: z.record(z.string(), z.unknown()), isArchived: z.boolean(), createdAt: timestamp, updatedAt: timestamp });
const noteSchema = z.object({ id, workspaceId: id, recordId: id.optional(), title: z.string().max(500), content: z.string(),
  contentPlain: z.string().max(45_000).optional(), author: z.object({ name: z.string().max(500) }).optional(), createdAt: timestamp, updatedAt: timestamp });
const label = z.string().max(500);
const plain = z.string().max(45_000);
const taskSchema = z.object({
  id, workspaceId: id, recordId: id.optional(), title: label, descriptionPlain: plain.optional(), status: z.enum(['todo', 'done']),
  dueAt: timestamp.optional(), createdAt: timestamp, updatedAt: timestamp, assigneeUserIds: z.array(id).optional(),
  linkedResources: z.array(z.object({ resourceType: id, resourceId: id, label: label.optional(), channel: id.optional() })).optional(),
});
const eventSchema = z.object({
  id, recordId: id, category: z.enum(['crm', 'communication', 'task', 'note', 'file', 'enrichment', 'system', 'activity']),
  action: id, source: id, occurredAt: timestamp, actor: z.object({ type: z.enum(['user', 'system', 'ai', 'external']), userId: id.optional(), name: label }),
  changes: z.array(z.object({ fieldId: id.nullable(), fieldName: label, fieldType: label.nullable(), oldValue: plain.nullable(), newValue: plain.nullable() })),
});
const channel = z.enum(['email', 'linkedin', 'telegram', 'whatsapp']);
const inbox = z.object({ id, workspaceId: id, workspaceIntegrationAccountId: id, subject: label.optional() });
const conversationSchema = inbox.extend({
  channel, isClosed: z.boolean(), lastMessageAtMs: timestamp, lastInboundAtMs: timestamp.optional(), lastOutboundAtMs: timestamp.optional(),
  hasLinkedRecords: z.boolean().optional(), linkedRecords: z.array(z.object({ id, objectSlug: id.optional(), name: label.optional() })).optional(),
  attendeesTruncated: z.boolean().optional(), attendees: z.array(z.object({
    id, displayName: label.optional(), handle: label.optional(), email: z.string().max(320).optional(),
    isSelf: z.boolean().optional(), isSender: z.boolean().optional(), isWorkspaceMember: z.boolean().optional(),
  })).optional(),
});
const messageSchema = inbox.extend({
  conversationId: id, channel: channel.optional(), direction: z.enum(['inbound', 'outbound', 'system']), textPlain: plain.optional(),
  sentAtMs: timestamp, receivedAtMs: timestamp.optional(), attachmentCount: z.number().int().nonnegative().optional(),
});
const meetingSchema = z.object({ id, workspaceId: id, startTimeMs: timestamp, endTimeMs: timestamp.optional(), startedAtMs: timestamp.optional(),
  endedAtMs: timestamp.optional(), title: label.optional(), eventState: z.enum(['active', 'cancelled', 'deleted']).optional(),
  meetingUrl: z.string().max(2000).optional(), durationSec: z.number().nonnegative().optional(),
  organizerEmail: z.string().max(320).optional(), attendeeEmails: z.array(z.string().max(320)).optional(),
  participants: z.array(z.object({ id, name: label, email: z.string().max(320).optional(), resolvedRecordId: id.optional() })).max(500).optional(),
  hasTranscript: z.boolean(), createdAt: timestamp, updatedAt: timestamp });
const segmentSchema = z.object({ id, meetingId: id, segmentIndex: z.number().int(), participantName: z.string().max(500).optional(),
  text: z.string().max(10_000), startSec: z.number(), endSec: z.number() });
const pageSchema = z.object({ data: z.array(z.unknown()), pagination: z.object({ cursor: z.string().nullable(), hasMore: z.boolean() }) });
const recordAnswerSchema = z.object({ record: recordSchema });
const unwrap = (body: unknown, key: string): unknown => typeof body === 'object' && body !== null && key in body ? (body as Record<string, unknown>)[key] : body;
function path(part: string) {
  if (!part.trim() || part === '.' || part === '..') throw new TypeError('id_invalid');
  return `/${encodeURIComponent(part)}`;
}

export function breakcoldClient(input: { apiKey: string; fetch: typeof fetch; userAgent: string; signal?: AbortSignal; beforeRequest?: (url: URL) => void | Promise<void> }): BreakcoldClient {
  const http = createClient(breakcold, { token: input.apiKey, fetch: input.fetch, headers: { 'user-agent': input.userAgent }, beforeRequest: input.beforeRequest });
  const get = (route: string, query: Record<string, string> = {}) => http.json(route, { query, ...(input.signal ? { signal: input.signal } : {}) });
  const paged = async <T>(route: string, schema: z.ZodType<T>, cursor: string | undefined, query: Record<string, string> = {}): Promise<Page<T>> => {
    const page = parseAnswer(pageSchema, await get(route, { limit: '100', ...query, ...(cursor ? { cursor } : {}) }));
    return { ...parseEntries(schema, page.data), cursor: nextCursor(breakcold.paging.cursor, page) };
  };
  const listed = async <T>(route: string, key: string, schema: z.ZodType<T>, query: Record<string, string> = {}): Promise<T[]> =>
    parseEntries(schema, parseAnswer(z.object({ [key]: z.array(z.unknown()) }), await get(route, query))[key] ?? []).items;

  return {
    workspaces: cursor => paged('/workspaces', workspaceSchema, cursor),
    objects: workspaceId => listed('/crm/objects', 'objects', objectSchema, { workspaceId }),
    fields: objectTypeId => listed(`/crm/objects${path(objectTypeId)}/fields`, 'fields', fieldSchema),
    views: objectTypeId => listed(`/crm/objects${path(objectTypeId)}/views`, 'views', viewSchema),
    fieldOptions: fieldId => listed(`/crm/fields${path(fieldId)}/options`, 'options', fieldOptionSchema),
    records: ({ workspaceId, objectTypeSlug, archived, cursor }) => paged('/records', recordSchema, cursor, { workspaceId, objectTypeSlug, archived: String(archived) }),
    record: async recordId => parseAnswer(recordAnswerSchema, await get(`/records${path(recordId)}`)).record,
    note: async noteId => parseAnswer(noteSchema, unwrap(await get(`/notes${path(noteId)}`), 'note')),
    notes: (recordId, cursor) => paged(`/records${path(recordId)}/notes`, noteSchema, cursor),
    recordTasks: async (recordId, cursor) => paged(`/records${path(recordId)}/tasks`, taskSchema.refine(t => t.recordId === undefined || t.recordId === recordId), cursor),
    recordEvents: async (recordId, cursor) => paged(`/records${path(recordId)}/events`, eventSchema.refine(e => e.recordId === recordId), cursor),
    conversations: async (recordId, cursor) => paged(`/records${path(recordId)}/conversations`, conversationSchema, cursor),
    messages: async (conversationId, cursor) => paged(`/conversations${path(conversationId)}/messages`, messageSchema.refine(m => m.conversationId === conversationId), cursor),
    meetings: ({ workspaceId, cursor }) => paged('/meetings', meetingSchema, cursor, { workspaceId, eventState: 'active', hasTranscript: 'true' }),
    meeting: async meetingId => parseAnswer(meetingSchema, unwrap(await get(`/meetings${path(meetingId)}`), 'meeting')),
    segments: (meetingId, cursor) => paged(`/meetings${path(meetingId)}/transcript`, segmentSchema, cursor),
  };
}
