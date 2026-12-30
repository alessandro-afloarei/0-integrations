import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { signInWith } from '../catalogue.js';
import { pipedrive } from '../catalogue/pipedrive.js';
import { client } from '../client.js';
import { ProviderHttpError } from '../errors.js';
import type { Checkpoint } from '../paging.js';
import type { StreamPage } from '../sync-source.js';
import { fakeFetch, type Route } from '../testing.js';
import { deliveryId } from '../webhooks.js';
import { fakePipedrive } from './fake.js';
import { pipedriveCrm } from './pipedrive.js';

test('the Pipedrive source has six streams that read only what changed, and the stages and the owners, read in full each time, at a pace under the least Pipedrive allows', () => {
  const source = pipedriveCrm();
  expect(source.entry).toBe(pipedrive);
  expect(Object.entries(source.streams).map(([name, { changes, stable }]) => [name, changes, stable]))
    .toEqual([['contacts', true, false], ['companies', true, false], ['deals', true, false], ['stages', false, false], ['tasks', true, false], ['activities', true, false], ['owners', false, true], ['notes', true, false]]);
  // 20 requests in 2 seconds is one every 100 ms.
  expect(source.minIntervalMs).toBeGreaterThan(100);
});

test('the fake account lists by id, a page at a time, only what changed since a time, and refuses another token', async () => {
  const persons = [3, 1, 2].map(id => ({ id, name: `Person ${String(id)}`, update_time: `2026-01-0${String(id)}T00:00:00Z` }));
  const { fetch, calls } = fakeFetch(fakePipedrive({ companyDomain: 'acme', apiToken: 'kit-token', persons }));
  const key = signInWith(pipedrive, 'key');
  const api = client(key, { token: 'kit-token', values: { companyDomain: 'acme' }, fetch });
  const ids = async (args: { limit?: number; updated_since?: string }) => {
    const found: number[] = [];
    for await (const { id } of api.persons.list(args)) found.push(id);
    return found;
  };
  expect(await ids({ limit: 2 })).toEqual([1, 2, 3]);
  expect(calls.map(({ url }) => new URL(url).search)).toEqual(['?limit=2', '?limit=2&cursor=2']);
  expect(await ids({ updated_since: '2026-01-02T00:00:00Z' })).toEqual([2, 3]);
  const organizations: number[] = [];
  for await (const { id } of api.organizations.list()) organizations.push(id);
  expect(organizations).toEqual([]);
  await expect(client(key, { token: 'other', values: { companyDomain: 'acme' }, fetch }).persons.list().next()).rejects.toThrow(ProviderHttpError);
});

const readStream = async (stream: 'owners' | 'stages' | 'notes' | 'tasks' | 'activities', routes: readonly Route[], { args = {}, token = 'kit-token', from = null }:
{ args?: Record<string, unknown>; token?: string; from?: Checkpoint | null } = {}) => {
  const fake = fakeFetch(routes), pages: StreamPage[] = [];
  const api = client(signInWith(pipedrive, 'key'), { token, values: { companyDomain: 'acme' }, fetch: fake.fetch });
  for await (const page of pipedriveCrm().streams[stream]?.pages(api, { args, from, lookbackMs: 300_000, signal: new AbortController().signal }) ?? []) pages.push(page);
  return { pages, asked: fake.calls.map(({ url }) => url) };
};

test('the tasks are the activities that are no call, meeting or email: read a page at a time, and between full passes only the ones updated since the saved time', async () => {
  const types = ['call', 'task', 'meeting', 'demo', 'email', undefined];
  const activities = types.map((type, at) => ({ id: at + 1, subject: `Activity ${String(at + 1)}`, ...(type !== undefined && { type }), done: at === 3, update_time: `2026-01-01T09:5${String(at + 2)}:00Z` }));
  const [call, toDo, meeting, demo, email, untyped] = activities, routes = fakePipedrive({ companyDomain: 'acme', apiToken: 'kit-token', activities });
  // The list is read as it is, and a page may have no task in it.
  const paged = await readStream('tasks', dated(routes), { args: { limit: 1 } });
  expect(noteQueries(paged.asked)).toEqual(['/api/v2/activities?limit=1', ...[1, 2, 3, 4, 5].map(cursor => `/api/v2/activities?limit=1&cursor=${String(cursor)}`)]);
  expect(paged.pages.map(({ raw, done }) => [raw, done])).toEqual([[[], false], [[toDo], false], [[], false], [[demo], false], [[], false], [[untyped], true]]);
  const full = await readStream('tasks', dated(routes)), ended = full.pages.at(-1)?.next ?? null;
  expect(full.pages.flatMap(page => page.raw)).toEqual([toDo, demo, untyped]);
  expect(ended).toMatchObject({ page: null, since: '2026-01-02T00:00:00Z' });
  expect(noteQueries((await readStream('tasks', dated(routes), { from: ended })).asked)).toEqual(['/api/v2/activities?updated_since=2026-01-01T23:55:00Z']);
  const earlier = await readStream('tasks', dated(routes), { from: ended && { ...ended, since: '2026-01-01T10:00:00Z' } });
  expect(noteQueries(earlier.asked)).toEqual(['/api/v2/activities?updated_since=2026-01-01T09:55:00Z']);
  expect(earlier.pages.flatMap(page => page.raw)).toEqual([demo, untyped]);
  // The activities are the others, from the same list read the same way.
  const others = await readStream('activities', dated(routes), { args: { limit: 4 } });
  expect(noteQueries(others.asked)).toEqual(['/api/v2/activities?limit=4', '/api/v2/activities?limit=4&cursor=4']);
  expect(others.pages.map(({ raw, done }) => [raw, done])).toEqual([[[call, meeting], false], [[email], true]]);
  expect(others.pages.at(-1)?.next).toMatchObject({ page: null, since: '2026-01-02T00:00:00Z' });
});

test('the stages of every pipeline are read in full on every pass, a page at a time, with no time to read changes from', async () => {
  const stages = [3, 1, 2].map(id => ({ id, name: `Stage ${String(id)}`, pipeline_id: 1, order_nr: id, deal_probability: 10 * id }));
  const { pages, asked } = await readStream('stages', fakePipedrive({ companyDomain: 'acme', apiToken: 'kit-token', stages }), { args: { limit: 2 } });
  expect(asked.map(url => new URL(url)).map(({ pathname, search }) => pathname + search)).toEqual(['/api/v2/stages?limit=2', '/api/v2/stages?limit=2&cursor=2']);
  expect(pages.map(({ raw, done }) => [raw, done])).toEqual([[[stages[1], stages[2]], false], [[stages[0]], true]]);
  expect(pages.at(-1)?.next).toBeNull();
  expect(pages[0]?.next).toMatchObject({ page: '2' });
  expect(pages[0]?.next).not.toHaveProperty('since');
});

test('the users of the company are its owners: one request has them all, as Pipedrive sent them, and ends the pass', async () => {
  const users = [{ id: 78, name: 'Old Rep', email: 'old@lumen.test', active_flag: false, last_login: '2025-01-01 10:00:00' }, { id: 77, name: 'Sam Lee', email: 'sam@lumen.test', active_flag: true }];
  const routes = fakePipedrive({ companyDomain: 'acme', apiToken: 'kit-token', users });
  expect(await readStream('owners', routes)).toEqual({ pages: [{ raw: users, next: null, done: true }], asked: ['https://acme.pipedrive.com/api/v1/users'] });
  expect((await readStream('owners', fakePipedrive({ companyDomain: 'acme', apiToken: 'kit-token' }))).pages).toEqual([{ raw: [], next: null, done: true }]);
  await expect(readStream('owners', routes, { token: 'other' })).rejects.toThrow(ProviderHttpError);
});

test('the owners take no arguments, and an answer that is not a list of users with whole-number ids is refused', async () => {
  await expect(readStream('owners', [], { args: { active: true } })).rejects.toThrow(new TypeError('args_unsupported: owners'));
  const answering = (body: unknown): Route[] => [{ method: 'GET', url: () => true, respond: () => Response.json(body) }];
  for (const data of [null, {}, [{ name: 'Sam Lee' }], [{ id: '77' }], [{ id: 7.5 }]]) await expect(readStream('owners', answering({ success: true, data }))).rejects.toThrow(ProviderHttpError);
});

// A clock here that runs ten minutes ahead of the answers' own time, and no time spent on a request.
beforeEach(() => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-01-02T00:10:00.000Z'));
  vi.spyOn(performance, 'now').mockReturnValue(1000);
});
afterEach(() => { vi.restoreAllMocks(); });

// The fake account with the time of the answer on it, as a provider sends it.
const dated = (routes: readonly Route[], date = 'Fri, 02 Jan 2026 00:00:01 GMT'): Route[] => routes.map(route => ({ ...route, respond: async request => {
  const response = await route.respond(request);
  return new Response(response.body, { status: response.status, headers: { ...Object.fromEntries(response.headers), date } });
} }));
const note = (id: number, update_time = '2026-01-01 09:58:00') => ({ id, content: `<p>Note ${String(id)}</p>`, user_id: 77, person_id: 12, update_time });
const noteQueries = (asked: readonly string[]) => asked.map(url => new URL(url)).map(({ pathname, search }) => pathname + decodeURIComponent(search).replaceAll('+', ' '));

test('a full pass over the notes reads them 500 at a time by position, in the order of their ids, and ends with a bookmark that a changes pass can start from', async () => {
  // The answer's own time bounds when the pass began, a second earlier, whatever the clock here says.
  const notes = Array.from({ length: 1100 }, (_, at) => note(1100 - at)), started = '2026-01-02T00:00:00Z';
  const { pages, asked } = await readStream('notes', dated(fakePipedrive({ companyDomain: 'acme', apiToken: 'kit-token', notes })));
  expect(noteQueries(asked)).toEqual([0, 500, 1000].map(start => `/api/v1/notes?start=${String(start)}&limit=500&sort=id ASC`));
  expect(pages.map(({ raw, next, done }) => [raw.length, next, done])).toEqual([[500, { page: '500', started }, false], [500, { page: '1000', started }, false],
    [100, { page: null, since: started }, true]]);
  expect(pages.flatMap(page => page.raw)).toEqual(notes.toReversed());
  // An answer dated after the clock here is bounded by the clock.
  const ahead = await readStream('notes', dated(fakePipedrive({ companyDomain: 'acme', apiToken: 'kit-token', notes: [note(1)] }), 'Fri, 02 Jan 2026 01:00:00 GMT'));
  expect(ahead.pages.at(-1)?.next).toEqual({ page: null, since: '2026-01-02T00:09:59Z' });
  // The time an answer spent on its way is taken off its date: the pass began before the request was sent.
  vi.spyOn(performance, 'now').mockReturnValueOnce(1000).mockReturnValueOnce(31_000);
  const slow = await readStream('notes', dated(fakePipedrive({ companyDomain: 'acme', apiToken: 'kit-token', notes: [note(1)] })));
  expect(slow.pages.at(-1)?.next).toEqual({ page: null, since: '2026-01-01T23:59:30Z' });
  // A new pass takes its start from its own first answer, whatever start the bookmark it began from has.
  const fresh = await readStream('notes', dated(fakePipedrive({ companyDomain: 'acme', apiToken: 'kit-token', notes: [note(1)] })),
    { from: { page: null, since: '2026-01-01T09:00:00Z', started: '2026-01-01T08:00:00Z' } });
  expect(fresh.pages.at(-1)?.next).toEqual({ page: null, since: '2026-01-02T00:00:00Z' });
});

test('a changes pass asks for the notes updated since the saved time minus the lookback, and a pass resumed in the middle goes on from its position', async () => {
  const routes = fakePipedrive({ companyDomain: 'acme', apiToken: 'kit-token', notes: [note(1, '2026-01-01 09:54:59'), ...Array.from({ length: 600 }, (_, at) => note(at + 2))] });
  const changed = await readStream('notes', dated(routes), { from: { page: null, since: '2026-01-01T10:00:00Z' } });
  expect(noteQueries(changed.asked)).toEqual([0, 500].map(start => `/api/v1/notes?start=${String(start)}&limit=500&sort=id ASC&updated_since=2026-01-01T09:55:00Z`));
  expect(changed.pages.flatMap(page => page.raw)).toHaveLength(600);
  expect(changed.pages.map(({ next }) => next)).toEqual([{ page: '500', started: '2026-01-02T00:00:00Z', since: '2026-01-01T10:00:00Z' }, { page: null, since: '2026-01-02T00:00:00Z' }]);
  const from = { page: '500', started: '2026-01-01T11:00:00Z', since: '2026-01-01T10:00:00Z' };
  const resumed = await readStream('notes', routes, { from });
  expect(noteQueries(resumed.asked)).toEqual(['/api/v1/notes?start=500&limit=500&sort=id ASC&updated_since=2026-01-01T09:55:00Z']);
  expect(resumed.pages.map(({ raw, next }) => [raw.length, next])).toEqual([[100, { page: null, since: from.started }]]);
});

test('an account with no note answers `null` for the list, which is one empty page that ends the pass', async () => {
  const { pages } = await readStream('notes', dated(fakePipedrive({ companyDomain: 'acme', apiToken: 'kit-token' })));
  expect(pages).toEqual([{ raw: [], done: true, next: { page: null, since: '2026-01-02T00:00:00Z' } }]);
});

test('an answer with no usable date leaves the time to read changes from where it was, and a first pass with none leaves no such time', async () => {
  const account = fakePipedrive({ companyDomain: 'acme', apiToken: 'kit-token', notes: Array.from({ length: 600 }, (_, at) => note(at + 1)) });
  for (const routes of [account, dated(account, 'soon')]) {
    const first = await readStream('notes', routes);
    expect(first.pages.map(({ next }) => next)).toEqual([{ page: '500' }, null]);
    const later = await readStream('notes', routes, { from: { page: null, since: '2026-01-01T09:00:00Z' } });
    expect(later.pages.map(({ next }) => next)).toEqual([{ page: '500', started: '2026-01-01T09:00:00Z', since: '2026-01-01T09:00:00Z' }, { page: null, since: '2026-01-01T09:00:00Z' }]);
    // A pass resumed from a bookmark with no start goes on without one, whatever the later answers say.
    expect((await readStream('notes', dated(account), { from: { page: '500' } })).pages.map(({ next }) => next)).toEqual([null]);
  }
});

test('the notes take no arguments, and refuse a bookmark that is no position, a note with no whole-number id, and an answer with more to come after no note', async () => {
  await expect(readStream('notes', [], { args: { deal_id: 3 } })).rejects.toThrow(new TypeError('args_unsupported: notes'));
  for (const from of [{ page: 'x' }, { page: '-1' }, { page: '1.5' }, { page: null, since: 'soon' }]) await expect(readStream('notes', [], { from })).rejects.toThrow(new TypeError('from_invalid'));
  const answering = (body: unknown): Route[] => [{ method: 'GET', url: () => true, respond: () => Response.json(body) }];
  for (const data of [{}, [{ content: 'x' }], [{ id: '7' }]]) await expect(readStream('notes', answering({ success: true, data }))).rejects.toThrow(ProviderHttpError);
  await expect(readStream('notes', answering({ success: true }))).rejects.toThrow(ProviderHttpError);
  // More to come after no note is no end: ended there, two such passes would delete the notes not read.
  for (const data of [null, []]) {
    await expect(readStream('notes', answering({ success: true, data, additional_data: { pagination: { more_items_in_collection: true } } }))).rejects.toMatchObject({ code: 'invalid_response' });
  }
  // With no word on whether there is more, there is none.
  expect((await readStream('notes', answering({ success: true, data: [note(1)] }))).pages.map(({ raw, done }) => [raw.length, done])).toEqual([[1, true]]);
});

test('a webhook wakes the streams that read its kind of record, for the account of the webhook\'s owner in its company', () => {
  const { wakes } = pipedriveCrm();
  // The `meta` of Pipedrive's own example of a version 2.0 delivery, where the user who made the change is not the one who owns the webhook.
  const about = (meta: Record<string, unknown>) => wakes?.({ meta: { action: 'change', company_id: '8087566', entity_id: '2', id: 'e8d1b7c2', timestamp: '2026-12-29T10:00:00.000Z',
    type: 'general', user_id: '12415231', version: '2.0', webhook_id: '4', webhook_owner_id: '12094821', attempt: 1, host: 'acme.pipedrive.com', ...meta }, data: { id: 2 }, previous: {} });
  const woken = (...streams: string[]) => [{ account: '8087566:12094821', streams }];
  expect(Object.fromEntries(['person', 'organization', 'deal', 'stage', 'note', 'activity', 'user'].map(entity => [entity, about({ entity })]))).toEqual({
    person: woken('contacts'), organization: woken('companies'), deal: woken('deals'), stage: woken('stages'), note: woken('notes'), activity: woken('tasks', 'activities'),
    user: woken('owners') });
  expect(about({ entity: 'deal', action: 'delete', company_id: 8_087_566, webhook_owner_id: 12_094_821 })).toEqual(woken('deals'));
  // A kind of record no stream reads, a word that is no kind, and a delivery that does not say whose it is.
  for (const meta of [{ entity: 'pipeline' }, { entity: 'constructor' }, { entity: 7 }, { entity: 'deal', webhook_owner_id: undefined }, { entity: 'deal', company_id: '' }]) expect(about(meta)).toEqual([]);
  // Version 1.0 names the kind in `object` and has no owner; and a body may be anything.
  for (const body of [{ meta: { v: 1, object: 'deal', action: 'updated', company_id: 8_087_566, user_id: 12_415_231 } }, { meta: [] }, {}, [], 'deal', null, undefined]) expect(wakes?.(body)).toEqual([]);
});

const TO = { url: 'https://app.test/integrations/webhooks/pipedrive', secret: 'kit:pass:word', account: '1:1' };
const every = { event_action: '*', event_object: '*', version: '2.0', http_auth_user: 'kit', http_auth_password: 'pass:word' };
const hooked = (id: number, changed: Record<string, unknown> = {}) => ({ id, company_id: 1, owner_id: 1, user_id: 1, subscription_url: TO.url, ...every, is_active: 1, remove_time: null, ...changed });
// A fake account with these webhooks, the source's two functions on a client of it, and the requests made, without the query.
const following = (webhooks: ReturnType<typeof hooked>[], ...more: Route[]) => {
  const { fetch, calls } = fakeFetch([...more, ...fakePipedrive({ companyDomain: 'acme', apiToken: 'kit-token', webhooks })]);
  const api = client(signInWith(pipedrive, 'key'), { token: 'kit-token', values: { companyDomain: 'acme' }, fetch }), source = pipedriveCrm();
  return { follow: (to = TO) => source.follow?.(api, to), unfollow: () => source.unfollow?.(api, { url: TO.url, account: TO.account }), webhooks,
    asked: () => calls.splice(0).map(({ method, url }) => `${method} ${new URL(url).pathname.slice('/api/v1'.length)}`), calls };
};

test('following an account makes one webhook for every event, to the app, with the user and the password the handler checks, and finds it there the next time', async () => {
  const account = following([]);
  await account.follow();
  expect(account.webhooks).toEqual([expect.objectContaining({ id: 1, name: '0-integrations', subscription_url: TO.url, ...every })]);
  expect(JSON.parse(account.calls[1]?.body ?? '')).toEqual({ name: '0-integrations', subscription_url: TO.url, ...every });
  expect(account.asked()).toEqual(['GET /webhooks', 'POST /webhooks', 'GET /webhooks']);
  await account.follow();
  expect(account.asked()).toEqual(['GET /webhooks']);
  expect(account.webhooks).toHaveLength(1);
});

test('a webhook to the app that is not the whole one is replaced: another password or user, some events only, the older version', async () => {
  for (const changed of [{ http_auth_password: 'old' }, { http_auth_user: 'other' }, { http_auth_user: null, http_auth_password: null }, { event_action: 'change' }, { event_object: 'deal' }, { version: '1.0' }]) {
    const account = following([hooked(7, changed)]);
    await account.follow();
    expect(account.webhooks).toEqual([expect.objectContaining({ id: 1, ...every })]);
    // The old one goes first, which frees its place.
    expect(account.asked()).toEqual(['GET /webhooks', 'DELETE /webhooks/7', 'POST /webhooks', 'GET /webhooks']);
  }
});

test('a webhook that was made for another user of the company sends only what that user may see, so it is replaced, and one beside a whole one goes after it', async () => {
  const account = following([hooked(7, { user_id: 2 })]);
  await account.follow();
  expect(account.webhooks).toEqual([expect.objectContaining({ id: 1, owner_id: 1, user_id: 1 })]);
  const beside = following([hooked(3), hooked(5, { http_auth_password: 'old' }), hooked(2, { http_auth_password: 'old' })]);
  await beside.follow();
  expect(beside.asked()).toEqual(['GET /webhooks', 'DELETE /webhooks/5', 'DELETE /webhooks/2']);
});

test('a user with all 40 webhooks taken has the old one replaced: its place is freed before the new one is asked for', async () => {
  const webhooks = [hooked(7, { http_auth_password: 'old' }), ...Array.from({ length: 39 }, (_, at) => hooked(100 + at, { subscription_url: 'https://other.test/hook' }))];
  const full: Route = { method: 'POST', url: /\/v1\/webhooks$/u, respond: () => Response.json({ success: false, error: 'Webhook limit reached' }, { status: 400 }) };
  const account = following(webhooks, { ...full, url: url => url.pathname === '/api/v1/webhooks' && webhooks.length >= 40 });
  await account.follow();
  expect(account.asked()).toEqual(['GET /webhooks', 'DELETE /webhooks/7', 'POST /webhooks', 'GET /webhooks']);
  expect(webhooks.filter(found => found.subscription_url === TO.url)).toEqual([expect.objectContaining({ ...every, owner_id: 1 })]);
  expect(webhooks).toHaveLength(40);
});

test('a webhook to another address, one of another user of the company, and one that was removed are not the app\'s: they stay, and one is made beside them', async () => {
  const others = [hooked(2, { subscription_url: 'https://other.test/hook' }), hooked(3, { owner_id: 2 }), hooked(4, { remove_time: '2026-12-01T00:00:00.000Z' })];
  const account = following([...others]);
  await account.follow();
  expect(account.webhooks).toEqual([...others, expect.objectContaining({ id: 5, owner_id: 1 })]);
  await account.unfollow();
  expect(account.webhooks).toEqual(others);
});

test('of two whole webhooks, as two turns at once make them, the one with the lowest id stays, and one that is gone by the time it is deleted is no failure', async () => {
  const account = following([hooked(9), hooked(6), hooked(8)], { method: 'DELETE', url: /\/webhooks\/8$/u, respond: () => Response.json({ success: false, error: 'Webhook not found' }, { status: 404 }) });
  await account.follow();
  expect(account.asked()).toEqual(['GET /webhooks', 'DELETE /webhooks/9', 'DELETE /webhooks/8']);
  expect(account.webhooks.map(({ id }) => id)).toEqual([6, 8]);
});

test('a webhook that is listed in another form than it was asked for is taken back and refused, so that it is not made again before every pass', async () => {
  const webhooks: ReturnType<typeof hooked>[] = [];
  const account = following(webhooks, { method: 'GET', url: /\/v1\/webhooks$/u, respond: () => Response.json({ success: true, data: webhooks.map(found => ({ ...found, version: 2 })) }) });
  await expect(account.follow()).rejects.toMatchObject({ code: 'invalid_response' });
  expect(account.asked()).toEqual(['GET /webhooks', 'POST /webhooks', 'GET /webhooks', 'DELETE /webhooks/1']);
  expect(webhooks).toEqual([]);
});

test('an account that lists `null` has no webhook, another failure of a delete is thrown, and a secret that is no user and password is refused before anything is asked', async () => {
  const none = following([], { method: 'GET', url: /\/v1\/webhooks$/u, respond: () => Response.json({ success: true, data: null }) });
  await none.unfollow();
  expect(none.asked()).toEqual(['GET /webhooks']);
  const refusing = following([hooked(1), hooked(2)], { method: 'DELETE', url: /\/webhooks\/\d+$/u, respond: () => Response.json({ success: false }, { status: 403 }) });
  await expect(refusing.follow()).rejects.toMatchObject({ code: 'rejected', status: 403 });
  await expect(refusing.unfollow()).rejects.toMatchObject({ code: 'rejected', status: 403 });
  for (const secret of ['token', 'kit:', '']) await expect(refusing.follow({ ...TO, secret })).rejects.toThrow(new TypeError('webhook_secret_invalid: pipedrive'));
  expect(refusing.asked()).toEqual(['GET /webhooks', 'DELETE /webhooks/2', 'GET /webhooks', 'DELETE /webhooks/1']);
});

test('the user whose webhooks they are is the one after the company in the account', async () => {
  const account = following([hooked(3, { owner_id: 12, user_id: 12 })]);
  await account.follow({ ...TO, account: '8087566:12' });
  expect(account.asked()).toEqual(['GET /webhooks']);
});

test('every request ends with the signal that was given: the list, the new webhook and a deletion are each not sent once it has ended', async () => {
  // A turn that loses its claim while the old webhook is being replaced, at each of the requests that takes.
  const lostAt = async (method: string, act: 'follow' | 'unfollow') => {
    const webhooks = [hooked(7, { version: '1.0' })], lost = new AbortController();
    const { fetch, calls } = fakeFetch(fakePipedrive({ companyDomain: 'acme', apiToken: 'kit-token', webhooks }));
    const api = client(signInWith(pipedrive, 'key'), { token: 'kit-token', values: { companyDomain: 'acme' }, fetch: input => {
      // The client hands over a `Request`, with the signal it was given.
      if (!(input instanceof Request)) throw new TypeError('no request');
      if (input.method === method) lost.abort(new Error('lost'));
      return input.signal.aborted ? Promise.reject(new Error('lost')) : fetch(input);
    } });
    await expect(pipedriveCrm()[act]?.(api, { ...TO, signal: lost.signal })).rejects.toThrow();
    // The webhooks left, and how many requests were sent before the one that was not.
    return [webhooks.map(({ id }) => id), calls.length];
  };
  expect([await lostAt('GET', 'follow'), await lostAt('DELETE', 'follow'), await lostAt('POST', 'follow')]).toEqual([[[7], 0], [[7], 1], [[], 2]]);
  expect([await lostAt('GET', 'unfollow'), await lostAt('DELETE', 'unfollow')]).toEqual([[[7], 0], [[7], 1]]);
});

test('the id of a delivery begins with its account, so that one account cannot have another\'s delivery counted as seen', () => {
  const idOf = (meta: Record<string, unknown>) => deliveryId(pipedrive.webhook, { method: 'POST', url: 'https://app.test/integrations/webhooks/pipedrive', headers: new Headers(),
    rawBody: new TextEncoder().encode(JSON.stringify({ meta: { version: '2.0', id: 'e8d1b7c2', company_id: '8087566', webhook_owner_id: '12094821', ...meta } })) });
  expect([idOf({}), idOf({ webhook_owner_id: '12094822' }), idOf({ company_id: 8_087_567 })])
    .toEqual(['8087566:12094821:2.0:e8d1b7c2', '8087566:12094822:2.0:e8d1b7c2', '8087567:12094821:2.0:e8d1b7c2']);
  // One that does not say whose it is has no id, and is not counted as seen.
  expect(idOf({ webhook_owner_id: undefined })).toBeNull();
});
