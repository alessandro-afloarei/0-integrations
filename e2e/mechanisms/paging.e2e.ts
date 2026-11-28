// Walks over real bodies: where a walk stops, what it sends, and what a page it cannot read does.
import type { ServerResponse } from 'node:http';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { defineProvider } from '0-integrations/catalogue';
import { client } from '0-integrations/client';
import { openWorld, type World } from '../support/world.js';

let world: World;
beforeEach(async () => { world = await openWorld(); });
afterEach(() => world.close());
const any = () => true;
const body = (text: string) => (_request: unknown, response: ServerResponse) => {
  response.writeHead(200, { 'content-type': 'application/json' }).end(text);
};
const read = async (items: AsyncIterable<unknown>) => { const seen = []; for await (const item of items) seen.push(item); return seen; };

const members = defineProvider({ id: 'mech', name: 'Mechanism', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.mech.test/v1' },
  paging: { members: { kind: 'offset', send: { query: 'offset' }, list: 'members', total: { entries: 'total_items' } } },
  operations: { 'members.list': { path: '/members', paging: 'members', records: 'members',
    result: { 'members?': [{ id: 'string' }], 'total_items?': 'integer' } } } });

const api = () => client(members, { token: 'k', fetch: world.fetch });

test('an offset walk stops at the count and asks nothing past it', async () => {
  world.script(any, body('{"members":[{"id":"a"},{"id":"b"}],"total_items":3}'), body('{"members":[{"id":"c"}],"total_items":3}'), body('{"total_items":3}'));
  await expect(read(api().members.list())).resolves.toEqual([{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
  expect(world.seen.map(call => new URL(call.url).search)).toEqual(['', '?offset=2']);
});

test('a page that leaves the list out, or answers it null, ends the walk once the count is reached', async () => {
  // A member removed between pages: the second page counts 2, what was read, and holds no list.
  for (const last of ['{"total_items":2}', '{"members":null,"total_items":2}']) {
    world.seen.length = 0;
    world.script(any, body('{"members":[{"id":"a"},{"id":"b"}],"total_items":3}'), body(last)); // a third request would find no route
    await expect(read(api().members.list())).resolves.toEqual([{ id: 'a' }, { id: 'b' }]);
    expect(world.seen).toHaveLength(2);
  }
  // An empty account.
  world.seen.length = 0;
  world.script(any, body('{"total_items":0}'));
  await expect(read(api().members.list())).resolves.toEqual([]);
  expect(world.seen).toHaveLength(1);
});

test('a null list before the count is invalid_response, after the requests already made', async () => {
  world.script(any, body('{"members":[{"id":"a"}],"total_items":3}'), body('{"members":null,"total_items":3}'), body('{"members":[{"id":"b"}],"total_items":3}'));
  const seen: unknown[] = [];
  await expect((async () => { for await (const member of api().members.list()) seen.push(member); })())
    .rejects.toMatchObject({ code: 'invalid_response', detail: 'missing_fields' });
  expect([seen, world.seen.length]).toEqual([[{ id: 'a' }], 2]);
});
