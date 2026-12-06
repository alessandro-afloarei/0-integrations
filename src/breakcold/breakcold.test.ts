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
