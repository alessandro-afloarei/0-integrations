import { expect, test } from 'vitest';
import { signInWith } from '../catalogue.js';
import { attio } from '../catalogue/attio.js';
import { client as open } from '../client.js';
import type { CrmStream } from '../crm-shape.js';
import { ProviderHttpError } from '../errors.js';
import { GOOD_KEY, providerKit, type Recording } from '../kit.test-support.js';
import type { Checkpoint } from '../paging.js';
import type { StreamPage } from '../sync-source.js';
import { fakeFetch, type Route } from '../testing.js';
import { attioClient, attioCrm, type AttioMeeting, type AttioRecord } from './attio.js';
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

test('the Attio source has eight streams that read their whole list on every pass, the members and the stages in one answer, at a pace under the least Attio allows', () => {
  const source = attioCrm();
  expect(source.entry).toBe(attio);
  expect(Object.entries(source.streams).map(([name, { changes, stable }]) => [name, changes, stable])).toEqual([['contacts', false, false], ['companies', false, false],
    ['deals', false, false], ['owners', false, true], ['stages', false, true], ['notes', false, false], ['tasks', false, false], ['activities', false, false]]);
  // 10 requests a second is one every 100 ms.
  expect(source.minIntervalMs).toBeGreaterThan(100);
});

const readStream = async (stream: CrmStream, routes: readonly Route[], { args = {}, from = null, token = 'att_k' }: { args?: Record<string, unknown>; from?: Checkpoint | null; token?: string } = {}) => {
  const fake = fakeFetch(routes), pages: StreamPage[] = [];
  const asked = () => fake.calls.map(({ method, url, body }) => `${method} ${url.slice(BASE.length)}${body && ` ${body}`}`);
  const api = open(signInWith(attio, 'key'), { token, fetch: fake.fetch });
  try {
    for await (const page of attioCrm().streams[stream].pages(api, { args, from, lookbackMs: 0, signal: new AbortController().signal })) pages.push(page);
  } catch (error) {
    return { pages, asked: asked(), error };
  }
  return { pages, asked: asked(), error: undefined };
};
const record = (n: number): AttioRecord => ({ id: { record_id: `rec_${String(n)}` }, created_at: new Date(Date.UTC(2026, 0, 1) + n * 1000).toISOString(),
  web_url: `https://app.attio.com/lumen/person/rec_${String(n)}`, values: {} });
const many = (count: number) => Array.from({ length: count }, (_, at) => record(at + 1));
const sorts = [{ direction: 'asc', attribute: 'created_at' }, { direction: 'asc', attribute: 'record_id' }];
const query = (object: string, offset: number) => `POST /objects/${object}/records/query ${JSON.stringify({ sorts, limit: 500, offset })}`;
const filled = (records: FakeAttioWorkspace['records'], more: Partial<FakeAttioWorkspace> = {}) =>
  fakeAttio({ workspace: key => (key === 'att_k' ? { ...workspace, records, notes: [], ...more } : null) });

test('people, companies and deals are read oldest first, 500 at a time by position, each stored under its record id, up to a page that is not full', async () => {
  const routes = filled({ people: many(501), companies: many(500), deals: [] });
  const people = await readStream('contacts', routes);
  expect(people.asked).toEqual([query('people', 0), query('people', 500)]);
  expect(people.pages.map(({ raw, next, done }) => [raw.length, next, done])).toEqual([[500, { page: '0:500' }, false], [1, null, true]]);
  expect(people.pages[0]?.raw[0]).toEqual({ ...record(1), id: 'rec_1' });
  expect(people.pages[1]?.raw).toEqual([{ ...record(501), id: 'rec_501' }]);
  // A full page may be the last one: only the next, with nothing in it, says so.
  const companies = await readStream('companies', routes);
  expect(companies.asked).toEqual([query('companies', 0), query('companies', 500)]);
  expect(companies.pages.map(({ raw, next, done }) => [raw.length, next, done])).toEqual([[500, { page: '0:500' }, false], [0, null, true]]);
  const deals = await readStream('deals', routes);
  expect([deals.asked, deals.pages]).toEqual([[query('deals', 0)], [{ raw: [], next: null, done: true }]]);
  // A query is a read, though it is a POST: one that Attio answers with "slow down" is asked again.
  let refusals = 1;
  const slow: Route = { method: 'POST', url: `${BASE}/objects/deals/records/query`, respond: () => (refusals-- > 0
    ? Response.json({ status_code: 429, type: 'rate_limit_error', code: 'rate_limit_exceeded' }, { status: 429, headers: { 'retry-after': new Date().toUTCString() } }) : Response.json({ data: [] })) };
  expect(await readStream('deals', [slow])).toMatchObject({ asked: [query('deals', 0), query('deals', 0)], pages: [{ raw: [], done: true }], error: undefined });
  // A pass that stopped goes on from its bookmark.
  const resumed = await readStream('contacts', routes, { from: { page: '0:500' } });
  expect([resumed.asked, resumed.pages.map(({ raw, done }) => [raw.length, done])]).toEqual([[query('people', 500)], [[1, true]]]);
});

test('the members and the stages of a deal come in one answer, the suspended and the archived too, each under its own id', async () => {
  const members = [{ id: { workspace_id: 'ws_1', workspace_member_id: 'mem_1' }, first_name: 'Ana', last_name: 'Reis', email_address: 'ana@lumen.test', access_level: 'suspended' }];
  const stages = [{ id: { workspace_id: 'ws_1', status_id: 'sta_1' }, title: 'Lead', is_archived: false }, { id: { workspace_id: 'ws_1', status_id: 'sta_2' }, title: 'Old', is_archived: true }];
  const routes = filled({}, { members, stages });
  const owners = await readStream('owners', routes);
  expect([owners.asked, owners.pages]).toEqual([['GET /workspace_members'], [{ raw: [{ ...members[0], id: 'mem_1' }], next: null, done: true }]]);
  const read = await readStream('stages', routes);
  expect(read.asked).toEqual(['GET /objects/deals/attributes/stage/statuses?show_archived=true']);
  expect(read.pages).toEqual([{ raw: [{ ...stages[0], id: 'sta_1' }, { ...stages[1], id: 'sta_2' }], next: null, done: true }]);
  // A record whose id is no object is handed over as it is, for the worker to count as one it cannot store.
  const odd = await readStream('owners', [{ url: `${BASE}/workspace_members`, respond: () => Response.json({ data: [{ id: 'mem_1' }, { first_name: 'No id' }, 'text'] }) }]);
  expect(odd.pages[0]?.raw).toEqual([{ id: 'mem_1' }, { first_name: 'No id' }, 'text']);
});

const OBJECTS = [{ id: { workspace_id: 'ws_1', object_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' }, api_slug: 'people' },
  { id: { workspace_id: 'ws_1', object_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' }, api_slug: 'companies' }];

test('the notes are read 50 at a time by position, and one that names its object by id is stored with the slug, from the objects asked for once', async () => {
  const notes = Array.from({ length: 51 }, (_, at) => ({ id: { note_id: `note_${String(at + 1)}` }, parent_object: at === 0 ? 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' : at === 1 ? 'deals' : 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    parent_record_id: 'rec_1', title: 'Call', content_plaintext: 'Text', created_at: '2026-11-02T10:00:00Z' }));
  const { asked, pages } = await readStream('notes', filled({}, { notes, objects: OBJECTS }));
  expect(asked).toEqual(['GET /notes?limit=50&offset=0', 'GET /objects', 'GET /notes?limit=50&offset=50']);
  expect(pages.map(({ raw, next, done }) => [raw.length, next, done])).toEqual([[50, { page: '0:50' }, false], [1, null, true]]);
  // The slug of an object the workspace has, the slug a note already has, and an id of no object as it came.
  expect(pages[0]?.raw.slice(0, 3)).toEqual([{ ...notes[0], id: 'note_1', parent_object: 'people' }, { ...notes[1], id: 'note_2' }, { ...notes[2], id: 'note_3' }]);
  expect(pages[1]?.raw).toEqual([{ ...notes[50], id: 'note_51' }]);
  // With no note there is nothing to name, and the objects are not asked for.
  expect((await readStream('notes', filled({}, { objects: OBJECTS }))).asked).toEqual(['GET /notes?limit=50&offset=0']);
});

test('the tasks are read oldest first, 500 at a time, each link stored with the slug of its object', async () => {
  const task = { id: { workspace_id: 'ws_1', task_id: 'task_1' }, content_plaintext: 'Send the offer', created_at: '2026-10-22T13:22:00Z', deadline_at: null, is_completed: false,
    completed_at: null, assignees: [], linked_records: [{ target_object_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', target_record_id: 'rec_1' }, { target_object_id: 'people', target_record_id: 'rec_2' }] };
  const { asked, pages } = await readStream('tasks', filled({}, { tasks: [task, { ...task, id: { workspace_id: 'ws_1', task_id: 'task_2' }, linked_records: [] }], objects: OBJECTS }));
  expect(asked).toEqual(['GET /tasks?sort=created_at%3Aasc&limit=500&offset=0', 'GET /objects']);
  expect(pages).toEqual([{ done: true, next: null, raw: [
    { ...task, id: 'task_1', linked_records: [{ target_object_id: 'companies', target_record_id: 'rec_1' }, { target_object_id: 'people', target_record_id: 'rec_2' }] },
    { ...task, id: 'task_2', linked_records: [] }] }]);
});

const held = (n: number): AttioMeeting => ({ id: { workspace_id: 'ws_1', meeting_id: `meet_${String(n)}` }, title: `Meeting ${String(n)}`, description: '', created_at: '2026-10-22T13:22:00Z',
  is_all_day: false, start: { datetime: '2026-10-23T09:00:00.000Z', timezone: null }, end: { datetime: '2026-10-23T10:00:00.000Z', timezone: null }, linked_records: [], participants: [] });
const calls = [{ id: { workspace_id: 'ws_1', activity_id: 'act_1', record_id: 'call_1' }, created_at: '2026-10-24T09:00:00Z', values: {} }];
// Two pages of meetings by cursor, as the cursor is Attio's own text.
const byCursor: Route = { method: 'GET', url: `${BASE}/meetings`, respond: request => (new URL(request.url).searchParams.get('cursor') === 'c:2'
  ? Response.json({ data: [held(2)], pagination: { next_cursor: null } }) : Response.json({ data: [held(1)], pagination: { next_cursor: 'c:2' } })) };
const callQuery = `POST /activities/phone_calls/records/query ${JSON.stringify({ sorts: [{ direction: 'asc', attribute: 'created_at' }], limit: 500, offset: 0 })}`;

test('the activities are the meetings, by cursor in the order of their start, and then the phone calls, with a bookmark that says which of the two lists it is in', async () => {
  const routes = [byCursor, ...filled({}, { calls })];
  const { asked, pages } = await readStream('activities', routes);
  expect(asked).toEqual(['GET /meetings?limit=200&sort=start_asc', 'GET /meetings?limit=200&sort=start_asc&cursor=c%3A2', callQuery]);
  expect(pages).toEqual([{ raw: [{ ...held(1), id: 'meet_1' }], next: { page: '0:c:2' }, done: false }, { raw: [{ ...held(2), id: 'meet_2' }], next: { page: '1:' }, done: false },
    { raw: [{ ...calls[0], id: 'call_1' }], next: null, done: true }]);
  // From the middle of the meetings, and from the start of the calls.
  const midway = await readStream('activities', routes, { from: { page: '0:c:2' } });
  expect([midway.asked, midway.pages.map(({ raw }) => raw.length)]).toEqual([['GET /meetings?limit=200&sort=start_asc&cursor=c%3A2', callQuery], [1, 1]]);
  const second = await readStream('activities', routes, { from: { page: '1:' } });
  expect([second.asked, second.pages.map(({ done }) => done)]).toEqual([[callQuery], [true]]);
  // The calls have pages too, and a bookmark among them says so.
  const long = [byCursor, ...filled({}, { calls: Array.from({ length: 501 }, () => calls[0] ?? {}) })];
  expect((await readStream('activities', long, { from: { page: '1:' } })).pages.map(({ raw, next, done }) => [raw.length, next, done])).toEqual([[500, { page: '1:500' }, false], [1, null, true]]);
  expect((await readStream('activities', long, { from: { page: '1:500' } })).asked).toEqual([callQuery.replace('"offset":0', '"offset":500')]);
  // The fake lists every meeting when no record is named, 200 at a time.
  const all = await readStream('activities', filled({}, { meetings: [held(1), held(2)], calls: [] }));
  expect(all.pages.map(({ raw, next }) => [raw.length, next])).toEqual([[2, { page: '1:' }], [0, null]]);
});

test('a stream refuses arguments and a bookmark it did not write before any request, and a refusal by Attio ends the pass as a failure', async () => {
  const routes = [byCursor, ...filled({ people: many(1) })];
  expect(await readStream('contacts', routes, { args: { limit: 1 } })).toMatchObject({ asked: [], pages: [], error: new TypeError('args_unsupported') });
  for (const page of ['500', '1:', '0:-1', '0:1.5', '0:x', '0:0x10', '0:1e2', '0: 5', '0:99999999999999999999', ':0', '00:0']) {
    expect([page, await readStream('contacts', routes, { from: { page } })]).toMatchObject([page, { asked: [], pages: [], error: new TypeError('from_invalid') }]);
  }
  expect(await readStream('activities', routes, { from: { page: '2:' } })).toMatchObject({ asked: [], error: new TypeError('from_invalid') });
  expect(await readStream('owners', routes, { from: { page: '1:' } })).toMatchObject({ asked: [], error: new TypeError('from_invalid') });
  // The workspace may not read phone calls: the meetings were handed over, and the pass has no end.
  const refused = await readStream('activities', routes);
  expect(refused.pages.map(({ done }) => done)).toEqual([false, false]);
  expect(refused.error).toBeInstanceOf(ProviderHttpError);
  expect((await readStream('contacts', routes, { token: 'other' })).error).toBeInstanceOf(ProviderHttpError);
  // A cursor that comes back as it was sent would be asked for with no end.
  const stuck = await readStream('activities', [{ url: `${BASE}/meetings`, respond: () => Response.json({ data: [held(1)], pagination: { next_cursor: 'same' } }) }]);
  expect([stuck.asked.length, stuck.pages.length, stuck.error]).toEqual([2, 1, new ProviderHttpError('invalid_response', null)]);
});
