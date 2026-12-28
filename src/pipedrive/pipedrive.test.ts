import { expect, test, vi } from 'vitest';
import { signInWith } from '../catalogue.js';
import { pipedrive } from '../catalogue/pipedrive.js';
import { client } from '../client.js';
import { ProviderHttpError } from '../errors.js';
import type { Checkpoint } from '../paging.js';
import type { StreamPage } from '../sync-source.js';
import { fakeFetch, type Route } from '../testing.js';
import { fakePipedrive } from './fake.js';
import { pipedriveCrm } from './pipedrive.js';

test('the Pipedrive source has four streams that read only what changed, and the stages and the owners, read in full each time, at a pace under the least Pipedrive allows', () => {
  const source = pipedriveCrm();
  expect(source.entry).toBe(pipedrive);
  expect(Object.entries(source.streams).map(([name, { changes, stable }]) => [name, changes, stable]))
    .toEqual([['contacts', true, false], ['companies', true, false], ['deals', true, false], ['stages', false, false], ['owners', false, true], ['notes', true, false]]);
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

const readStream = async (stream: 'owners' | 'stages' | 'notes', routes: readonly Route[], { args = {}, token = 'kit-token', from = null }:
{ args?: Record<string, unknown>; token?: string; from?: Checkpoint | null } = {}) => {
  const fake = fakeFetch(routes), pages: StreamPage[] = [];
  const api = client(signInWith(pipedrive, 'key'), { token, values: { companyDomain: 'acme' }, fetch: fake.fetch });
  for await (const page of pipedriveCrm().streams[stream]?.pages(api, { args, from, lookbackMs: 300_000, signal: new AbortController().signal }) ?? []) pages.push(page);
  return { pages, asked: fake.calls.map(({ url }) => url) };
};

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

const note = (id: number, update_time = '2026-01-01 09:58:00') => ({ id, content: `<p>Note ${String(id)}</p>`, user_id: 77, person_id: 12, update_time });
const noteQueries = (asked: readonly string[]) => asked.map(url => new URL(url)).map(({ pathname, search }) => pathname + decodeURIComponent(search).replaceAll('+', ' '));

test('a full pass over the notes reads them 500 at a time by position, in the order of their ids, and ends with a bookmark that a changes pass can start from', async () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-01-02T00:00:01.900Z'));
  try {
    const notes = Array.from({ length: 1100 }, (_, at) => note(1100 - at)), started = '2026-01-02T00:00:00Z';
    const { pages, asked } = await readStream('notes', fakePipedrive({ companyDomain: 'acme', apiToken: 'kit-token', notes }));
    expect(noteQueries(asked)).toEqual([0, 500, 1000].map(start => `/api/v1/notes?start=${String(start)}&limit=500&sort=id ASC`));
    expect(pages.map(({ raw, next, done }) => [raw.length, next, done])).toEqual([[500, { page: '500', started }, false], [500, { page: '1000', started }, false],
      [100, { page: null, since: started }, true]]);
    expect(pages.flatMap(page => page.raw)).toEqual(notes.toReversed());
  } finally { clock.mockRestore(); }
});

test('a changes pass asks for the notes updated since the saved time minus the lookback, and a pass resumed in the middle goes on from its position', async () => {
  const routes = fakePipedrive({ companyDomain: 'acme', apiToken: 'kit-token', notes: [note(1, '2026-01-01 09:54:59'), ...Array.from({ length: 600 }, (_, at) => note(at + 2))] });
  const changed = await readStream('notes', routes, { from: { page: null, since: '2026-01-01T10:00:00Z' } });
  expect(noteQueries(changed.asked)).toEqual([0, 500].map(start => `/api/v1/notes?start=${String(start)}&limit=500&sort=id ASC&updated_since=2026-01-01T09:55:00Z`));
  expect(changed.pages.flatMap(page => page.raw)).toHaveLength(600);
  expect(changed.pages[0]?.next).toMatchObject({ page: '500', since: '2026-01-01T10:00:00Z' });
  const from = { page: '500', started: '2026-01-01T11:00:00Z', since: '2026-01-01T10:00:00Z' };
  const resumed = await readStream('notes', routes, { from });
  expect(noteQueries(resumed.asked)).toEqual(['/api/v1/notes?start=500&limit=500&sort=id ASC&updated_since=2026-01-01T09:55:00Z']);
  expect(resumed.pages.map(({ raw, next }) => [raw.length, next])).toEqual([[100, { page: null, since: from.started }]]);
});

test('an account with no note answers `null` for the list, which is one empty page that ends the pass', async () => {
  const { pages } = await readStream('notes', fakePipedrive({ companyDomain: 'acme', apiToken: 'kit-token' }));
  expect(pages).toEqual([{ raw: [], done: true, next: { page: null, since: expect.any(String) as unknown } }]);
});

test('the notes take no arguments, and refuse a bookmark that is no position, a note with no whole-number id, and more to come after no note ends the pass', async () => {
  await expect(readStream('notes', [], { args: { deal_id: 3 } })).rejects.toThrow(new TypeError('args_unsupported: notes'));
  for (const from of [{ page: 'x' }, { page: '-1' }, { page: '1.5' }, { page: null, since: 'soon' }]) await expect(readStream('notes', [], { from })).rejects.toThrow(new TypeError('from_invalid'));
  const answering = (body: unknown): Route[] => [{ method: 'GET', url: () => true, respond: () => Response.json(body) }];
  for (const data of [{}, [{ content: 'x' }], [{ id: '7' }]]) await expect(readStream('notes', answering({ success: true, data }))).rejects.toThrow(ProviderHttpError);
  await expect(readStream('notes', answering({ success: true }))).rejects.toThrow(ProviderHttpError);
  const endless = await readStream('notes', answering({ success: true, data: null, additional_data: { pagination: { more_items_in_collection: true } } }));
  expect(endless.pages.map(({ raw, done }) => [raw, done])).toEqual([[[], true]]);
  // With no word on whether there is more, there is none.
  expect((await readStream('notes', answering({ success: true, data: [note(1)] }))).pages.map(({ raw, done }) => [raw.length, done])).toEqual([[1, true]]);
});
