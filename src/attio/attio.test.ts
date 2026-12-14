import { expect, test } from 'vitest';
import { GOOD_KEY, providerKit, type Recording } from '../kit.test-support.js';
import { fakeFetch } from '../testing.js';
import { attioClient, type AttioRecord } from './attio.js';
import { fakeAttio, type FakeAttioWorkspace } from './fake.js';
import recording from '../catalogue/attio.recording.json' with { type: 'json' };
import { attioScenario } from './scenario.test-support.js';

const BASE = 'https://api.attio.com/v2';
const company = (n: number): AttioRecord => ({ id: { record_id: `rec_${String(n)}` }, created_at: `2026-11-0${String(n)}T10:00:00Z`,
  web_url: `https://app.attio.com/lumen/company/rec_${String(n)}`,
  values: { name: [{ attribute_type: 'text', active_until: null, value: `Company ${String(n)}` }] } });
const workspace: FakeAttioWorkspace = { workspace_id: 'ws_1', workspace_name: 'Lumen', workspace_slug: 'lumen',
  records: { companies: [1, 2, 3, 4, 5].map(company), people: [], deals: [] },
  notes: [{ id: { note_id: 'note_1' }, parent_object: 'companies', parent_record_id: 'rec_1', title: 'Kickoff',
    content_plaintext: 'They want onboarding in March.', created_at: '2026-11-02T10:00:00Z' }],
  members: [{ id: { workspace_member_id: 'mem_1' }, first_name: 'Ana', last_name: 'Reis', email_address: 'ana@lumen.test' }] };

providerKit(attioScenario, { recording: recording as Recording, fake: fakeAttio({ workspace: key => (key === GOOD_KEY ? workspace : null) }) });

const client = (fetchImpl: typeof fetch, apiKey = 'att_k') => attioClient({ apiKey, fetch: fetchImpl, minIntervalMs: 0 });

test("sends Attio's query, oldest first with the record id breaking ties, with the token", async () => {
  const fake = fakeFetch(fakeAttio({ workspace: () => workspace }));
  await client(fake.fetch).records({ object: 'deals', createdAfter: '2026-11-01T00:00:00Z', cursor: '500' });
  await client(fake.fetch).notes('50');
  expect(fake.calls.map(call => [call.method, call.url, call.body])).toEqual([
    ['POST', `${BASE}/objects/deals/records/query`, JSON.stringify({ filter: { created_at: { $gt: '2026-11-01T00:00:00Z' } },
      sorts: [{ direction: 'asc', attribute: 'created_at' }, { direction: 'asc', attribute: 'record_id' }], limit: 500,
      offset: 500 })],
    ['GET', `${BASE}/notes?limit=50&offset=50`, ''],
  ]);
  expect(fake.calls[0]?.headers.authorization).toBe('Bearer att_k');
});

test('names the workspace, and reads notes and members', async () => {
  const fake = fakeFetch(fakeAttio({ workspace: () => workspace }));
  await expect(client(fake.fetch).workspace()).resolves.toMatchObject({ workspace_id: 'ws_1', workspace_name: 'Lumen' });
  await expect(client(fake.fetch).notes()).resolves.toEqual({ items: workspace.notes, skipped: [], cursor: null });
  await expect(client(fake.fetch).members()).resolves.toEqual(workspace.members);
});

test('refuses a token of the wrong length, which Attio answers 400', async () => {
  const fake = fakeFetch([{ url: `${BASE}/self`, respond: () => Response.json({ status_code: 400, type: 'invalid_request_error',
    code: 'missing_value', message: 'Token was not recognised' }, { status: 400 }) }]);
  await expect(client(fake.fetch).workspace()).rejects.toMatchObject({ code: 'rejected' });
});

test("skips an entry it cannot read by its own id, and ends on a short page", async () => {
  const fake = fakeFetch([{ url: `${BASE}/objects/companies/records/query`, respond: () => Response.json({ data: [company(1),
    { id: { workspace_id: 'ws_1', object_id: 'obj', record_id: 'rec_bad' }, values: {} }] }) }]);
  await expect(attioClient({ apiKey: 'k', fetch: fake.fetch, minIntervalMs: 0, pageSize: 3 }).records({ object: 'companies' }))
    .resolves.toEqual({ items: [company(1)], skipped: ['rec_bad'], cursor: null });
});

test('refuses a cursor it did not give', async () => {
  const fake = fakeFetch(fakeAttio({ workspace: () => workspace }));
  await expect(client(fake.fetch).records({ object: 'companies', cursor: '-1' })).rejects.toThrow('cursor_invalid');
});

const linked = { object: 'companies', recordId: 'rec_1' };
const linked_records = [{ object_slug: linked.object, object_id: 'obj_1', record_id: linked.recordId }];
const created_at = '2026-10-12T13:22:49.061281000Z';
const task = { id: { task_id: 'task_1', workspace_id: 'ws_1' }, content_plaintext: 'Follow up', deadline_at: '2026-10-24',
  created_at, is_completed: true, completed_at: '2026-10-22T13:23:00Z', linked_records: [{ target_object_id: 'companies', target_record_id: 'rec_1' }],
  assignees: [{ referenced_actor_type: 'workspace-member', referenced_actor_id: 'mem_1' }] };
const email = { id: { email_id: 'email_1', mailbox_id: 'box_1', workspace_id: 'ws_1' }, sent_at: created_at, direction: 'inbound' as const,
  subject_line: null, participants: [{ role: 'from' as const, email_address: 'sender@example.com', email_domain: 'example.com', name: null }], linked_records };
const meeting = { id: { meeting_id: 'mtg_1', workspace_id: 'ws_1' }, title: 'Review', description: '', is_all_day: false, created_at,
  start: { datetime: '2026-10-20T14:00:00-04:00', timezone: 'America/New_York' }, end: { datetime: '2026-10-20T15:00:00-04:00', timezone: 'America/New_York' },
  participants: [{ status: 'accepted' as const, is_organizer: true, email_address: null, name: null }], linked_records };

test('Attio rejects a task linked to the same record ID on another object', async () => {
  const first = '00000000-0000-4000-8000-000000000001', second = '00000000-0000-4000-8000-000000000002';
  const tasks = ['people', 'companies', first, second].map(target => ({ ...task, id: { ...task.id, task_id: target },
    linked_records: [{ target_object_id: target, target_record_id: linked.recordId }] }));
  const api = client(fakeFetch([{ url: `${BASE}/tasks`, respond: () => Response.json({ data: tasks }) }]).fetch);
  expect((await api.tasks(linked)).skipped).toEqual(['people']);
  expect((await api.tasks({ ...linked, object: first })).skipped).toEqual([second]);
});

test('Attio compares task object UUIDs without case folding slugs', async () => {
  const object = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const row = { ...task, linked_records: [{ target_object_id: object, target_record_id: linked.recordId }] };
  const api = client(fakeFetch([{ url: `${BASE}/tasks`, respond: () => Response.json({ data: [row] }) }]).fetch);
  expect((await api.tasks({ ...linked, object: object.toUpperCase() })).items).toEqual([row]);
  const slugs = client(fakeFetch([{ url: `${BASE}/tasks`, respond: () => Response.json({ data: [task] }) }]).fetch);
  expect((await slugs.tasks({ ...linked, object: linked.object.toUpperCase() })).items).toEqual([]);
});

test('Attio accepts either UUID casing for the activity object and record, including in its fake', async () => {
  const object = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', recordId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const links = [{ object_slug: 'companies', object_id: object, record_id: recordId }];
  const rows = {
    tasks: [{ ...task, linked_records: [{ target_object_id: object, target_record_id: recordId }] }],
    meetings: [{ ...meeting, linked_records: links }], emails: [{ ...email, linked_records: links }],
  };
  const api = client(fakeFetch(fakeAttio({ workspace: () => ({ ...workspace, ...rows }) })).fetch);
  const query = { object: object.toUpperCase(), recordId: recordId.toUpperCase() };
  for (const kind of ['tasks', 'meetings', 'emails'] as const) {
    const raw = client(fakeFetch([{ url: `${BASE}/${kind}`, respond: () => Response.json({ data: rows[kind], pagination: { next_cursor: null } }) }]).fetch);
    for (const reader of [raw, api]) {
      expect((await reader[kind](query)).items).toEqual(rows[kind]);
      expect((await reader[kind]({ ...query, recordId: object })).items).toEqual([]);
    }
  }
});

test('the Attio fake returns tasks for a slug when the record link uses an object UUID', async () => {
  const row = { ...task, linked_records: [{ target_object_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', target_record_id: linked.recordId }] };
  const api = client(fakeFetch(fakeAttio({ workspace: () => ({ ...workspace, tasks: [row] }) })).fetch);
  expect((await api.tasks(linked)).items).toEqual([row]);
  expect((await api.tasks({ ...linked, recordId: 'rec_2' })).items).toEqual([]);
});

test.each([0, -1, 0.5])('Attio refuses an invalid page size of %s before a request', pageSize => {
  const fake = fakeFetch(fakeAttio({ workspace: () => workspace }));
  expect(() => attioClient({ apiKey: 'key', fetch: fake.fetch, pageSize })).toThrow('limit_invalid');
  expect(fake.calls).toHaveLength(0);
});

test('Attio distinguishes denied activity access from an empty collection in the fake', async () => {
  const denied = client(fakeFetch(fakeAttio({ workspace: () => workspace })).fetch);
  const empty = client(fakeFetch(fakeAttio({ workspace: () => ({ ...workspace, tasks: [], emails: [], meetings: [] }) })).fetch);
  for (const kind of ['tasks', 'meetings', 'emails'] as const) {
    await expect(denied[kind](linked)).rejects.toMatchObject({ status: 403 });
    expect(await empty[kind](linked)).toEqual({ items: [], skipped: [], cursor: null });
  }
});

test('Attio follows task offsets and meeting cursors with the same record filter, retaining distinct IDs and date precision', async () => {
  const otherTask = { ...task, id: { ...task.id, task_id: 'task_2' }, deadline_at: null, is_completed: false, completed_at: null };
  const allDay = { ...meeting, id: { ...meeting.id, meeting_id: 'mtg_2' }, is_all_day: true, start: { date: '2026-10-26' }, end: { date: '2026-10-27' } };
  const fake = fakeFetch(fakeAttio({ workspace: () => ({ ...workspace, tasks: [task, otherTask], meetings: [meeting, allDay], emails: [email] }) }));
  const api = attioClient({ apiKey: 'key', fetch: fake.fetch, minIntervalMs: 0, pageSize: 1 });
  const a = await api.tasks(linked);
  expect(a).toEqual({ items: [task], skipped: [], cursor: '1' });
  expect(await api.tasks({ ...linked, cursor: a.cursor ?? undefined })).toEqual({ items: [otherTask], skipped: [], cursor: '2' });
  expect(await api.tasks({ ...linked, cursor: '2' })).toEqual({ items: [], skipped: [], cursor: null });
  const b = await api.meetings(linked);
  expect(b.items).toEqual([meeting]);
  expect(await api.meetings({ ...linked, cursor: b.cursor ?? undefined })).toEqual({ items: [allDay], skipped: [], cursor: null });
  expect((await api.emails(linked)).items).toEqual([email]);
  expect((await api.emails({ ...linked, recordId: 'rec_2' })).items).toEqual([]);
  expect((await api.meetings({ ...linked, object: 'people' })).items).toEqual([]);
  expect((await api.tasks({ ...linked, recordId: 'rec_2' })).items).toEqual([]);
  expect(Object.fromEntries(new URL(fake.calls[1]?.url ?? '').searchParams)).toEqual({ linked_object: 'companies', linked_record_id: 'rec_1', offset: '1', limit: '1' });
  expect(Object.fromEntries(new URL(fake.calls[4]?.url ?? '').searchParams)).toEqual({ linked_object: 'companies', linked_record_id: 'rec_1', cursor: b.cursor, limit: '1' });
});

test('Attio keeps the email cursor across an empty page and returns only provider metadata', async () => {
  const fake = fakeFetch([{ method: 'GET', url: `${BASE}/emails`, respond(request) {
    return Response.json(new URL(request.url).searchParams.has('cursor')
      ? { data: [{ ...email, body: 'omit', message_id: 'not documented' }], pagination: { next_cursor: null } }
      : { data: [], pagination: { next_cursor: 'p+/=' } });
  } }]);
  const api = client(fake.fetch);
  expect(await api.emails(linked)).toEqual({ items: [], skipped: [], cursor: 'p+/=' });
  expect(await api.emails({ ...linked, cursor: 'p+/=' })).toEqual({ items: [email], skipped: [], cursor: null });
  expect(Object.fromEntries(new URL(fake.calls[1]?.url ?? '').searchParams)).toEqual({ linked_object: 'companies', linked_record_ids: 'rec_1', cursor: 'p+/=', limit: '25' });
  await expect(api.emails({ ...linked, recordId: 'rec_1,rec_2' })).rejects.toThrow('record_invalid');
  expect(fake.calls).toHaveLength(2);
});

test('Attio reports malformed or unrelated activity by its own ID and refuses bad envelopes and missing permissions', async () => {
  const api = client(fakeFetch([
    { url: `${BASE}/tasks`, respond: () => Response.json({ data: [{ ...task, created_at: 'bad' }] }) },
    { url: `${BASE}/emails`, respond: () => Response.json({ data: [{ ...email, linked_records: [] }], pagination: { next_cursor: 'next' } }) },
    { url: `${BASE}/meetings`, respond: () => Response.json({ data: [] }) },
  ]).fetch);
  expect(await api.tasks(linked)).toEqual({ items: [], skipped: ['task_1'], cursor: null });
  expect(await api.emails(linked)).toEqual({ items: [], skipped: ['email_1'], cursor: 'next' });
  await expect(api.meetings(linked)).rejects.toMatchObject({ code: 'invalid_response' });
  await expect(api.tasks({ ...linked, cursor: '-1' })).rejects.toThrow('cursor_invalid');
  const denied = client(fakeFetch(fakeAttio({ workspace: () => null })).fetch);
  await expect(denied.emails(linked)).rejects.toMatchObject({ code: 'rejected' });
});
