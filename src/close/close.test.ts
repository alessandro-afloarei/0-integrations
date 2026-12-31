import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { signInWith } from '../catalogue.js';
import { close } from '../catalogue/close.js';
import { client } from '../client.js';
import type { CrmStream } from '../crm-shape.js';
import { ProviderHttpError } from '../errors.js';
import type { Checkpoint } from '../paging.js';
import type { StreamPage } from '../sync-source.js';
import { fakeFetch, type Route } from '../testing.js';
import { closeCrm } from './close.js';
import { fakeClose, type FakeCloseOrganization } from './fake.js';

const BASE = 'https://api.close.com/api/v1';

beforeEach(() => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-01-02T00:10:00.000Z'));
  vi.spyOn(performance, 'now').mockReturnValue(1000);
});
afterEach(() => { vi.restoreAllMocks(); });

// The fake organisation with the time of the answer on it, as Close sends it.
const dated = (routes: readonly Route[]): Route[] => routes.map(route => ({ ...route, respond: async request => {
  const response = await route.respond(request);
  return new Response(response.body, { status: response.status, headers: { ...Object.fromEntries(response.headers), date: 'Fri, 02 Jan 2026 00:00:01 GMT' } });
} }));
const readStream = async (stream: CrmStream, routes: readonly Route[], { args = {}, from = null, token = 'close-key' }: { args?: Record<string, unknown>; from?: Checkpoint | null; token?: string } = {}) => {
  const fake = fakeFetch(dated(routes)), pages: StreamPage[] = [], requests: number[] = [];
  const asked = () => fake.calls.map(({ method, url, body }) => (method === 'GET' ? decodeURIComponent(url.slice(BASE.length)) : JSON.parse(body) as unknown));
  const api = client(signInWith(close, 'key'), { token, fetch: fake.fetch });
  try {
    for await (const page of closeCrm().streams[stream].pages(api, { args, from, lookbackMs: 300_000, signal: new AbortController().signal })) {
      pages.push(page);
      requests.push(fake.calls.length);
    }
  } catch (error) {
    return { pages, asked: asked(), requests, error };
  }
  return { pages, asked: asked(), requests, error: undefined };
};
// Records a second apart from the start of 2026, each changed a day after it was made, with the finer time Close keeps.
const at = (seconds: number) => `${new Date(Date.UTC(2026, 0, 1) + seconds * 1000).toISOString().slice(0, 23)}456+00:00`;
const edge = (seconds: number, more = 0) => new Date(Date.UTC(2026, 0, 1) + seconds * 1000 + more).toISOString();
const made = (prefix: string, count: number, when: (n: number) => number = n => n) => Array.from({ length: count }, (_, n) =>
  ({ id: `${prefix}_${String(n + 1).padStart(5, '0')}`, date_created: at(when(n + 1)), date_updated: at(when(n + 1) + 86_400) }));
const summary = (pages: readonly StreamPage[]) => pages.map(({ raw, next, done }) => [raw.length, next?.page, done]);
const organization = (held: Omit<FakeCloseOrganization, 'apiKey'>) => fakeClose({ apiKey: 'close-key', ...held });

test('the Close source has eight streams: four read only what changed between full passes, and only the statuses come in one answer', () => {
  const source = closeCrm();
  expect(source.entry).toBe(close);
  expect(Object.entries(source.streams).map(([name, { changes, stable }]) => [name, changes, stable])).toEqual([['contacts', true, false], ['companies', true, false],
    ['deals', true, false], ['owners', false, false], ['stages', false, true], ['notes', false, false], ['tasks', true, false], ['activities', false, false]]);
  expect(source.minIntervalMs).toBeGreaterThanOrEqual(100);
});

test('the opportunities are read by the time they were made and not by position: each request starts at the time of the last record read', async () => {
  const opportunities = made('oppo', 501), routes = organization({ opportunities });
  const full = await readStream('deals', routes);
  expect(full.asked).toEqual(['/opportunity/?_limit=250&_order_by=date_created', `/opportunity/?_limit=250&_order_by=date_created&date_created__gte=${edge(250)}`,
    `/opportunity/?_limit=250&_order_by=date_created&date_created__gte=${edge(499)}`]);
  // The record at the time a request starts from comes again, so none of that time is left out.
  expect(summary(full.pages)).toEqual([[250, `0:${edge(250)}`, false], [250, `0:${edge(499)}`, false], [3, null, true]]);
  expect(full.pages.flatMap(({ raw }) => raw)).toEqual([...opportunities.slice(0, 250), ...opportunities.slice(249, 499), ...opportunities.slice(498)]);
  // The pass ends with the time it began, by the answer's own date, and the next one asks only for what changed since, by the time of the change.
  const ended = full.pages.at(-1)?.next ?? null;
  expect(ended).toEqual({ page: null, since: '2026-01-02T00:00:00Z' });
  const changed = await readStream('deals', routes, { from: ended });
  expect(changed.asked).toEqual(['/opportunity/?_limit=250&_order_by=date_updated&date_updated__gte=2026-01-01T23:55:00Z',
    `/opportunity/?_limit=250&_order_by=date_updated&date_updated__gte=${edge(86_400 + 250)}`, `/opportunity/?_limit=250&_order_by=date_updated&date_updated__gte=${edge(86_400 + 499)}`]);
  expect(changed.pages.at(-1)?.next).toEqual({ page: null, since: '2026-01-02T00:00:00Z' });
  expect(changed.pages[0]?.next).toEqual({ page: `0:${edge(86_400 + 250)}`, since: '2026-01-02T00:00:00Z', started: '2026-01-02T00:00:00Z' });
  // A pass that stopped goes on from the time in its bookmark: a full one by the time a record was made, a changes one by the time it changed.
  const resumed = await readStream('deals', routes, { from: { page: `0:${edge(499)}`, started: '2026-01-02T00:00:00Z' } });
  expect([resumed.asked, summary(resumed.pages)]).toEqual([[`/opportunity/?_limit=250&_order_by=date_created&date_created__gte=${edge(499)}`], [[3, null, true]]]);
  const later = await readStream('deals', routes, { from: { page: `0:${edge(86_400 + 499)}`, since: '2026-01-01T12:00:00Z', started: '2026-01-02T00:00:00Z' } });
  expect(later.asked).toEqual([`/opportunity/?_limit=250&_order_by=date_updated&date_updated__gte=${edge(86_400 + 499)}`]);
  expect(later.pages.at(-1)?.next).toEqual({ page: null, since: '2026-01-02T00:00:00Z' });
});

test('records of one time that fill a page are read further down the same request, by position, and handed over together, and a list is refused before it is deep enough for Close to stop it', async () => {
  // 300 made in the same millisecond, then 10 more.
  const opportunities = made('oppo', 310, n => (n <= 300 ? 5 : n));
  const { asked, pages } = await readStream('deals', organization({ opportunities }));
  expect(asked).toEqual(['/opportunity/?_limit=250&_order_by=date_created', `/opportunity/?_limit=250&_order_by=date_created&date_created__gte=${edge(5)}`,
    `/opportunity/?_limit=250&_order_by=date_created&date_created__gte=${edge(5)}&_skip=250`]);
  expect(summary(pages)).toEqual([[250, `0:${edge(5)}`, false], [310, null, true]]);
  expect(pages[1]?.raw).toEqual(opportunities);
  // 5,000 at one time: a search would stop at 10,000 with nothing to tell it from the end, so the pass fails with the list unfinished.
  const stuck = await readStream('deals', organization({ opportunities: made('oppo', 5300, () => 5) }));
  expect(stuck.error).toEqual(new ProviderHttpError('invalid_response', null));
  expect([stuck.pages.length, stuck.pages.some(({ done }) => done), stuck.asked.at(-1)]).toEqual([1, false, `/opportunity/?_limit=250&_order_by=date_created&date_created__gte=${edge(5)}&_skip=4750`]);
});

test('an answer that says more is to come after no record, or after a record with no time, has no place to go on from', async () => {
  for (const data of [[], [{ id: 'oppo_1' }], [{ id: 'oppo_1', date_created: 'soon' }], ['text']]) {
    const read = await readStream('deals', [{ url: `${BASE}/opportunity/`, respond: () => Response.json({ data, has_more: true }) }]);
    expect([data, read.pages, read.asked.length, read.error]).toEqual([data, [], 1, new ProviderHttpError('invalid_response', null)]);
  }
  // A last page may be empty or hold any record: nothing follows it.
  const ended = await readStream('deals', [{ url: `${BASE}/opportunity/`, respond: () => Response.json({ data: [{ id: 'oppo_1' }], has_more: false }) }]);
  expect([summary(ended.pages), ended.error]).toEqual([[[1, null, true]], undefined]);
});

const CONTACT_FIELDS = ['id', 'lead_id', 'name', 'display_name', 'title', 'emails', 'phones', 'urls', 'organization_id', 'created_by', 'updated_by', 'date_created', 'date_updated'];
const field = (object: string, name: string) => ({ type: 'regular_field', object_type: object, field_name: name });
const search = (object: string, names: readonly string[], by: string, from?: string, cursor?: string) => ({ _limit: 200, _fields: { [object]: names },
  query: { type: 'and', queries: [{ type: 'object_type', object_type: object },
    ...(from === undefined ? [] : [{ type: 'field_condition', field: field(object, by), condition: { type: 'moment_range', on_or_after: { type: 'fixed_utc', value: from } } }])] },
  sort: [{ direction: 'asc', field: field(object, by) }], ...(cursor !== undefined && { cursor }) });

test('contacts are searched from a time on, 200 at a time, with the fields named: the standard ones and the custom fields of the organisation, asked for once a pass', async () => {
  const contacts = made('cont', 201).map(contact => ({ ...contact, lead_id: 'lead_1', name: 'Ana Lima', 'custom.cf_tier': 'gold', timezone: 'Europe/Lisbon' }));
  const routes = organization({ contacts, customFields: { contact: ['cf_tier'] } }), names = [...CONTACT_FIELDS, 'custom.cf_tier'];
  const full = await readStream('contacts', routes);
  expect(full.asked).toEqual(['/custom_field_schema/contact/', search('contact', names, 'date_created'), search('contact', names, 'date_created', edge(200))]);
  expect(summary(full.pages)).toEqual([[200, `0:${edge(200)}`, false], [2, null, true]]);
  // A record has what was asked for and no more, with the kind of object it is.
  const { timezone, ...asked } = contacts[0] ?? {};
  expect([timezone, full.pages[0]?.raw[0]]).toEqual(['Europe/Lisbon', { __object_type: 'contact', ...asked }]);
  const ended = full.pages.at(-1)?.next ?? null;
  expect(ended).toEqual({ page: null, since: '2026-01-02T00:00:00Z' });
  // Between full passes, the ones that changed, in the order of the change.
  const changed = await readStream('contacts', routes, { from: ended });
  expect(changed.asked).toEqual(['/custom_field_schema/contact/', search('contact', names, 'date_updated', '2026-01-01T23:55:00Z'), search('contact', names, 'date_updated', edge(86_400 + 200))]);
});

test('leads are searched the same way, and a page of leads of one time is followed by the cursor of its own request', async () => {
  const names = ['id', 'name', 'display_name', 'description', 'url', 'status_id', 'status_label', 'addresses', 'html_url', 'organization_id', 'created_by', 'updated_by',
    'date_created', 'date_updated', 'custom.cf_size'];
  const leads = made('lead', 250, () => 7).map(lead => ({ ...lead, name: 'Lumen' }));
  const { asked, pages, requests } = await readStream('companies', organization({ leads, customFields: { lead: ['cf_size'] } }));
  expect(asked).toEqual(['/custom_field_schema/lead/', search('lead', names, 'date_created'), search('lead', names, 'date_created', edge(7)), search('lead', names, 'date_created', edge(7), '200')]);
  expect(summary(pages)).toEqual([[200, `0:${edge(7)}`, false], [250, null, true]]);
  expect(pages[1]?.raw.map(lead => (lead as { id: string }).id)).toEqual(leads.map(({ id }) => id));
  // A cursor lasts 30 seconds, and what takes a page may take longer: the request with the cursor is made before the page it continues is handed over.
  expect(requests).toEqual([2, 4]);
  // A search is a read, though it is a POST: one that Close answers with "slow down" is asked again.
  let refusals = 1;
  const slow: Route = { method: 'POST', url: `${BASE}/data/search/`, respond: () => (refusals-- > 0 ? new Response(null, { status: 429, headers: { 'retry-after': '0' } })
    : Response.json({ data: [], cursor: null })) };
  expect(await readStream('companies', [slow, ...organization({})])).toMatchObject({ asked: ['/custom_field_schema/lead/', search('lead', names.slice(0, -1), 'date_created'),
    search('lead', names.slice(0, -1), 'date_created')], pages: [{ raw: [], done: true }], error: undefined });
  // A cursor that comes back as it was sent would be asked for with no end.
  const same: Route[] = [...organization({}), { method: 'POST', url: `${BASE}/data/search/`, respond: () => Response.json({ data: [leads[0]], cursor: 'same' }) }].reverse();
  const stuck = await readStream('companies', same);
  expect([stuck.pages.length, stuck.asked.length, stuck.error]).toEqual([1, 4, new ProviderHttpError('invalid_response', null)]);
});

test('the notes are read from the newest down, by the time they were made, and all of them on every pass', async () => {
  const notes = made('acti', 102), routes = organization({ notes });
  const { asked, pages } = await readStream('notes', routes);
  // The request after starts a millisecond above the last record, whose time is finer than a millisecond.
  expect(asked).toEqual(['/activity/note/?_limit=100&_order_by=-date_created', `/activity/note/?_limit=100&_order_by=-date_created&date_created__lte=${edge(3, 1)}`]);
  expect(summary(pages)).toEqual([[100, `0:${edge(3, 1)}`, false], [3, undefined, true]]);
  expect(pages.flatMap(({ raw }) => raw)).toEqual([...notes.toReversed().slice(0, 100), ...notes.toReversed().slice(99)]);
  // No time of a change to ask by: the pass leaves no time to start the next one from.
  expect(pages.at(-1)?.next).toBeNull();
  expect((await readStream('notes', routes, { from: { page: `0:${edge(3, 1)}` } })).asked).toEqual([`/activity/note/?_limit=100&_order_by=-date_created&date_created__lte=${edge(3, 1)}`]);
});

test('the tasks are read like the opportunities, 1,000 at a time, and the activities are the calls, the meetings and the emails, one list after the other', async () => {
  const routes = organization({ tasks: made('task', 2), calls: made('call', 1), meetings: made('meet', 1), emails: made('mail', 2) });
  const tasks = await readStream('tasks', routes);
  expect([tasks.asked, summary(tasks.pages)]).toEqual([['/task/?_limit=1000&_order_by=date_created'], [[2, null, true]]]);
  expect(tasks.pages[0]?.next).toEqual({ page: null, since: '2026-01-02T00:00:00Z' });
  const activities = await readStream('activities', routes), lists = ['call', 'meeting', 'email'].map(kind => `/activity/${kind}/?_limit=100&_order_by=-date_created`);
  expect([activities.asked, summary(activities.pages)]).toEqual([lists, [[1, '1:', false], [1, '2:', false], [2, undefined, true]]]);
  expect(activities.pages.at(-1)?.next).toBeNull();
  // A list after the first has pages too, and its bookmark says which list it is. A pass that stopped in the first starts the next one from its top.
  const long = organization({ calls: made('call', 101), meetings: made('meet', 101), emails: [] });
  expect(summary((await readStream('activities', long)).pages)).toEqual([[100, `0:${edge(2, 1)}`, false], [2, '1:', false], [100, `1:${edge(2, 1)}`, false], [2, '2:', false], [0, undefined, true]]);
  const midway = await readStream('activities', long, { from: { page: `0:${edge(2, 1)}` } });
  expect(midway.asked).toEqual([`/activity/call/?_limit=100&_order_by=-date_created&date_created__lte=${edge(2, 1)}`, lists[1], `${lists[1] ?? ''}&date_created__lte=${edge(2, 1)}`, lists[2]]);
  expect((await readStream('activities', long, { from: { page: `1:${edge(2, 1)}` } })).asked).toEqual([`${lists[1] ?? ''}&date_created__lte=${edge(2, 1)}`, lists[2]]);
  // A pass that stopped after the calls goes on with the meetings.
  const resumed = await readStream('activities', routes, { from: { page: '1:' } });
  expect([resumed.asked, summary(resumed.pages)]).toEqual([lists.slice(1), [[1, '2:', false], [2, undefined, true]]]);
});

test('the users are read by position in one page of the stream, and the statuses come in one answer', async () => {
  const users = made('user', 1001), statuses = [{ id: 'stat_1', label: 'Active', type: 'active' }, { id: 'stat_2', label: 'Won', type: 'won' }];
  const routes = organization({ users, statuses });
  const owners = await readStream('owners', routes);
  expect([owners.asked, summary(owners.pages)]).toEqual([['/user/?_limit=1000&_skip=0', '/user/?_limit=1000&_skip=1000'], [[1001, undefined, true]]]);
  expect(owners.pages[0]?.raw).toEqual(users);
  const stages = await readStream('stages', routes);
  expect([stages.asked, stages.pages]).toEqual([['/status/opportunity/'], [{ raw: statuses, next: null, done: true }]]);
  const endless = await readStream('owners', [{ url: `${BASE}/user/`, respond: () => Response.json({ data: [], has_more: true }) }]);
  expect([endless.asked.length, endless.pages, endless.error]).toEqual([1, [], new ProviderHttpError('invalid_response', null)]);
});

test('a stream refuses arguments and a bookmark it did not write before any request, and another key is refused by Close', async () => {
  const routes = organization({ opportunities: made('oppo', 1) });
  expect(await readStream('deals', routes, { args: { _limit: 1 } })).toMatchObject({ asked: [], pages: [], error: new TypeError('args_unsupported') });
  for (const page of ['5', '1:', ':', '0:soon', '00:']) {
    expect([page, await readStream('deals', routes, { from: { page } })]).toMatchObject([page, { asked: [], pages: [], error: new TypeError('from_invalid') }]);
  }
  expect(await readStream('activities', routes, { from: { page: '3:' } })).toMatchObject({ asked: [], error: new TypeError('from_invalid') });
  expect(await readStream('deals', routes, { from: { page: null, since: 'soon' } })).toMatchObject({ asked: [], error: new TypeError('from_invalid') });
  expect((await readStream('deals', routes, { token: 'other' })).error).toBeInstanceOf(ProviderHttpError);
});
