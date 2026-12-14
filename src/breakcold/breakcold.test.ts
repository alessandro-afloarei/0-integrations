import { expect, test } from 'vitest';
import { breakcold } from '../catalogue/breakcold.js';
import { fakeFetch } from '../testing.js';
import { deliveryId } from '../webhooks.js';
import { breakcoldClient, type BreakcoldMeeting, type BreakcoldNote, type BreakcoldRecord, type BreakcoldSegment } from './breakcold.js';
import { fakeBreakcold } from './fake.js';

const at = 1_761_900_000_000;
const deal: BreakcoldRecord = { id: 'rec_1', workspaceId: 'ws_1', objectTypeId: 'obj_deal', objectTypeSlug: 'deal', displayName: 'Pilot', fields: { amount: 12000 }, isArchived: false, createdAt: at, updatedAt: at };
const note: BreakcoldNote = { id: 'note_1', workspaceId: 'ws_1', recordId: 'rec_1', title: 'Call', content: '<p>Hi</p>', createdAt: at, updatedAt: at };
const meeting: BreakcoldMeeting = { id: 'mtg_1', workspaceId: 'ws_1', startTimeMs: at, hasTranscript: true, createdAt: at, updatedAt: at };
const segment: BreakcoldSegment = { id: 'seg_1', meetingId: 'mtg_1', segmentIndex: 0, text: 'Hello', startSec: 0, endSec: 2 };
const data = {
  workspaces: [{ id: 'ws_1', name: 'Lumen' }],
  objects: [{ id: 'obj_deal', workspaceId: 'ws_1', slug: 'deal', isSystem: true }],
  fields: [{ id: 'fld_stage', objectTypeId: 'obj_deal', slug: 'stage', name: 'Stage', fieldType: 'select' }],
  views: () => [{ id: 'view_1', type: 'kanban' as const, kanbanFieldDefinitionId: 'fld_stage' }],
  options: () => [{ id: 'opt_won', label: 'Won' }],
  records: [deal], notes: [note], meetings: [meeting], segments: [segment],
};

test('Breakcold client round-trips all endpoints through its fake and reads webhook deliveryId', async () => {
  let metered = 0;
  const api = breakcoldClient({ apiKey: 'bc_k', fetch: fakeFetch(fakeBreakcold(data)).fetch, userAgent: 'test', beforeRequest: () => { metered += 1; } });
  expect((await api.workspaces()).items).toEqual(data.workspaces);
  expect(await api.objects('ws_1')).toEqual(data.objects);
  expect(await api.fields('obj_deal')).toEqual(data.fields);
  expect(await api.views('obj_deal')).toEqual(data.views());
  expect(await api.fieldOptions('fld_stage')).toEqual(data.options());
  expect((await api.records({ workspaceId: 'ws_1', objectTypeSlug: 'deal', archived: false })).items).toEqual([deal]);
  expect(await api.record('rec_1')).toEqual(deal);
  expect((await api.notes('rec_1')).items).toEqual([note]);
  expect(await api.note('note_1')).toEqual(note);
  expect((await api.meetings({ workspaceId: 'ws_1' })).items).toEqual([meeting]);
  expect(await api.meeting('mtg_1')).toEqual(meeting);
  expect((await api.segments('mtg_1')).items).toEqual([segment]);
  await expect(api.record('missing')).rejects.toMatchObject({ code: 'not_found' });
  expect(metered).toBeGreaterThan(10);
  expect(deliveryId(breakcold.webhook, { method: 'POST', url: 'https://app.test/wh', headers: new Headers(), rawBody: new TextEncoder().encode(JSON.stringify({ eventId: 'ev_1' })) })).toBe('ev_1');
});

const task = { id: 'task_1', workspaceId: 'ws_1', recordId: deal.id, title: 'Review', status: 'done' as const, descriptionPlain: 'Contact team',
  dueAt: at + 1000, createdAt: at, updatedAt: at + 2000, assigneeUserIds: ['u1'], linkedResources: [{ resourceType: 'message', resourceId: 'msg_1', channel: 'email' }] };
const event = { id: 'event_1', recordId: deal.id, category: 'task' as const, action: 'completed', occurredAt: at + 2000,
  actor: { type: 'user' as const, userId: 'u1', name: 'Owner' }, source: 'ui', changes: [{ fieldId: null, fieldName: 'Status', fieldType: null, oldValue: 'todo', newValue: 'done' }] };
const conversation = { id: 'conv_1', workspaceId: 'ws_1', workspaceIntegrationAccountId: 'acct_1', channel: 'whatsapp' as const, isClosed: false,
  lastMessageAtMs: at + 1000, lastInboundAtMs: at, lastOutboundAtMs: at + 1000, hasLinkedRecords: true,
  linkedRecords: [{ id: deal.id, name: 'Review' }, { id: 'rec_2', name: 'Review', objectSlug: 'person' }],
  attendees: [{ id: 'att_1', isSelf: true }, { id: 'att_2', displayName: 'Guest', handle: 'guest', isSender: true, isWorkspaceMember: false }], attendeesTruncated: true };
const message = { id: 'msg_1', workspaceId: 'ws_1', workspaceIntegrationAccountId: 'acct_1', conversationId: conversation.id, channel: conversation.channel,
  direction: 'inbound' as const, textPlain: 'Hello', sentAtMs: at, receivedAtMs: at + 100 };
const apiFor = (fetch: typeof globalThis.fetch) => breakcoldClient({ apiKey: 'key', fetch, userAgent: 'test' });

test('Breakcold lists active meetings with transcripts, including legacy rows, across pages', async () => {
  const active = Array.from({ length: 100 }, (_, i) => ({ ...meeting, id: `active_${String(i)}`, eventState: 'active' as const }));
  const api = apiFor(fakeFetch(fakeBreakcold({ ...data, meetings: [
    { ...meeting, id: 'cancelled', eventState: 'cancelled' }, { ...meeting, id: 'deleted', eventState: 'deleted' },
    { ...meeting, id: 'empty', hasTranscript: false }, ...active, meeting,
  ] })).fetch);
  const first = await api.meetings({ workspaceId: 'ws_1' });
  expect(first.items.map(item => item.id)).toEqual(active.map(item => item.id));
  expect(first.cursor).toBe('100');
  expect(await api.meetings({ workspaceId: 'ws_1', cursor: '100' })).toEqual({ items: [meeting], skipped: [], cursor: null });
});

test('Breakcold reads the record timeline, task dates and both scheduled and actual meeting times', async () => {
  const full = { ...meeting, endTimeMs: at + 3600000, startedAtMs: at + 1000, endedAtMs: at + 2000, eventState: 'active' as const,
    attendeeEmails: ['guest@example.com'], participants: [{ id: 'att_2', name: 'Guest', resolvedRecordId: 'rec_2' }] };
  const fake = fakeFetch(fakeBreakcold({ ...data, tasks: [task, { ...task, id: 'task_2', recordId: 'rec_2' }], events: [event], meetings: [full] }));
  const api = apiFor(fake.fetch);
  expect(await api.recordTasks(deal.id)).toEqual({ items: [task], skipped: [], cursor: null });
  expect(await api.recordEvents(deal.id)).toEqual({ items: [event], skipped: [], cursor: null });
  expect((await api.recordEvents('rec_2')).items).toEqual([]);
  expect((await api.meetings({ workspaceId: 'ws_1' })).items).toEqual([full]);
  expect(await api.meeting(full.id)).toEqual(full);
});

test('Breakcold separates listing conversation participants and links from reading message text, including the next page', async () => {
  const messages = Array.from({ length: 101 }, (_, i) => ({ ...message, id: `msg_${String(i)}`, textHtml: '<p>omitted</p>' }));
  const fake = fakeFetch(fakeBreakcold({ ...data, conversations: id => id === deal.id ? [{ ...conversation, lastMessageSnippet: 'omitted' }] : [],
    messages: [...messages, { ...message, conversationId: 'conv_2' }] }));
  const api = apiFor(fake.fetch);
  expect(await api.conversations(deal.id)).toEqual({ items: [conversation], skipped: [], cursor: null });
  expect(fake.calls.map(call => call.url)).toEqual([`${breakcold.http.baseUrl}/records/rec_1/conversations?limit=100`]);
  const first = await api.messages(conversation.id);
  expect(first.items).toHaveLength(100);
  expect(first.items[1]).toEqual(message);
  expect(await api.messages(conversation.id, first.cursor ?? undefined)).toEqual({ items: [{ ...message, id: 'msg_100' }], skipped: [], cursor: null });
  expect(fake.calls[2]?.url).toBe(`${breakcold.http.baseUrl}/conversations/conv_1/messages?limit=100&cursor=100`);
});

test('Breakcold preserves opaque cursors, omitted fields and bad row IDs, and propagates provider errors', async () => {
  const pagination = { hasMore: true, cursor: 'next+/=' };
  const fake = fakeFetch([
    { method: 'GET', url: `${breakcold.http.baseUrl}/records/rec%2F1/tasks`, respond: () => Response.json({ data: [task], pagination }) },
    { method: 'GET', url: `${breakcold.http.baseUrl}/records/rec_1/events`, respond: () => Response.json({ data: [], pagination: { hasMore: true, cursor: null } }) },
    { method: 'GET', url: `${breakcold.http.baseUrl}/records/rec_1/conversations`, respond: () => Response.json({ error: { code: 'missing_scope' } }, { status: 403 }) },
    { method: 'GET', url: `${breakcold.http.baseUrl}/conversations/conv_1/messages`, respond: () => Response.json({ data: [
      { ...message, textPlain: undefined, textHtml: '<p>omit</p>', channel: undefined }, { ...message, id: 'long', textPlain: 'x'.repeat(45_001) },
      { ...message, id: 'other', conversationId: 'conv_2' }, { ...message, id: 'bad', sentAtMs: 'not a time' }], pagination }) },
  ]);
  const api = apiFor(fake.fetch);
  expect(await api.recordTasks('rec/1')).toEqual({ items: [], skipped: [task.id], cursor: pagination.cursor });
  await expect(api.recordEvents(deal.id, pagination.cursor)).rejects.toMatchObject({ code: 'invalid_response', detail: 'cursor_missing' });
  expect(new URL(fake.calls[1]?.url ?? '').searchParams.get('cursor')).toBe(pagination.cursor);
  await expect(api.conversations(deal.id)).rejects.toMatchObject({ code: 'rejected', detail: 'missing_scope' });
  const result = await api.messages(conversation.id);
  expect(result.skipped).toEqual(['long', 'other', 'bad']);
  expect(result.items[0]).toMatchObject({ id: message.id, sentAtMs: at });
  expect(result.items[0]).not.toHaveProperty('textPlain');
  expect(result.items[0]).not.toHaveProperty('textHtml');
  expect(result.items[0]).not.toHaveProperty('channel');
});

test('Breakcold refuses IDs that would leave the record or conversation path', async () => {
  const fake = fakeFetch([]);
  const api = apiFor(fake.fetch);
  await expect(api.conversations('..')).rejects.toThrow('id_invalid');
  await expect(api.messages('.')).rejects.toThrow('id_invalid');
  await expect(api.recordTasks('')).rejects.toThrow('id_invalid');
  await expect(api.recordEvents(' ')).rejects.toThrow('id_invalid');
  expect(fake.calls).toHaveLength(0);
});
