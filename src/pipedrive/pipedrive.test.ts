import { expect, test } from 'vitest';
import { signInWith } from '../catalogue.js';
import { pipedrive } from '../catalogue/pipedrive.js';
import { client } from '../client.js';
import { ProviderHttpError } from '../errors.js';
import type { StreamPage } from '../sync-source.js';
import { fakeFetch, type Route } from '../testing.js';
import { fakePipedrive } from './fake.js';
import { pipedriveCrm } from './pipedrive.js';

test('the Pipedrive source has three streams that read only what changed, and the stages and the owners, read in full each time, at a pace under the least Pipedrive allows', () => {
  const source = pipedriveCrm();
  expect(source.entry).toBe(pipedrive);
  expect(Object.entries(source.streams).map(([name, { changes, stable }]) => [name, changes, stable]))
    .toEqual([['contacts', true, false], ['companies', true, false], ['deals', true, false], ['stages', false, false], ['owners', false, true]]);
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

const readStream = async (stream: 'owners' | 'stages', routes: readonly Route[], { args = {}, token = 'kit-token' }: { args?: Record<string, unknown>; token?: string } = {}) => {
  const fake = fakeFetch(routes), pages: StreamPage[] = [];
  const api = client(signInWith(pipedrive, 'key'), { token, values: { companyDomain: 'acme' }, fetch: fake.fetch });
  for await (const page of pipedriveCrm().streams[stream]?.pages(api, { args, from: null, lookbackMs: 0, signal: new AbortController().signal }) ?? []) pages.push(page);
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
