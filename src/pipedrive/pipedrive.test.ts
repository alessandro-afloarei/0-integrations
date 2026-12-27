import { expect, test } from 'vitest';
import { signInWith } from '../catalogue.js';
import { pipedrive } from '../catalogue/pipedrive.js';
import { client } from '../client.js';
import { ProviderHttpError } from '../errors.js';
import { fakeFetch } from '../testing.js';
import { fakePipedrive } from './fake.js';
import { pipedriveCrm } from './pipedrive.js';

test('the Pipedrive source has the three common streams, each able to read only what changed, at a pace under the least Pipedrive allows', () => {
  const source = pipedriveCrm();
  expect(source.entry).toBe(pipedrive);
  expect(Object.entries(source.streams).map(([name, { changes, stable }]) => [name, changes, stable])).toEqual([['contacts', true, false], ['companies', true, false], ['deals', true, false]]);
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
