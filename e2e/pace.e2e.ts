import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { describe, expect, inject, test } from 'vitest';
import { defineProvider } from '0-integrations/catalogue';
import { client, type ClientOptions } from '0-integrations/client';
import type { Keys } from '0-integrations/credentials';
import { postgresKeys } from '0-integrations/postgres';
import { redisKeys } from '0-integrations/redis';
import { GOOD_KEY, keyConnect, openApp } from './support/derive.js';
import { openRedis, REDIS_URL } from './support/redis.js';
import { openWorld } from './support/world.js';

const url = inject('databaseUrl');
const entry = defineProvider({ id: 'paced', name: 'Paced', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.paced.test', minIntervalMs: 100 } });

// Twenty clients that share no memory, three calls each. The times are in order: each send adds its own as it leaves.
async function twentySenders(pace: () => ClientOptions['pace']) {
  const sent: number[] = [];
  const fetch = () => { sent.push(performance.now()); return Promise.resolve(Response.json({})); };
  const senders = Array.from({ length: 20 }, () => client(entry, { token: 'k', pace: pace(), fetch }));
  await Promise.all(senders.map(async sender => { for (let n = 0; n < 3; n++) await sender.json('/ping'); }));
  expect(sent).toHaveLength(60);
  return sent;
}
const inSecondFrom = (sent: number[], at: number) => sent.slice(at).filter(time => time < (sent[at] ?? 0) + 1000).length;

test('without a shared pace, twenty senders on their own clocks leave together', async () => {
  expect(inSecondFrom(await twentySenders(() => undefined), 0)).toBeGreaterThan(15);
});

const stores = [
  { name: 'Postgres', server: url, open: () => {
    const sql = postgres(url, { max: 10 });
    const keys = postgresKeys((text, params) => sql.unsafe(text, params));
    return { keys: (): Required<Pick<Keys, 'pace'>> => keys, close: () => sql.end() };
  } },
  { name: 'Redis', server: REDIS_URL, open: () => {
    const connections: ReturnType<typeof openRedis>[] = [];
    return { keys: () => { const redis = openRedis(REDIS_URL); connections.push(redis); return redisKeys(redis.command); },
      close: () => Promise.all(connections.map(redis => redis.close())) };
  } },
];

describe.each(stores)('a pace shared on $name', ({ server, open }) => {
  if (server === '') {
    test.skip('is not run: the run has no server for this store');
    return;
  }

  test('20 senders on one connection with 10 requests a second declared never exceed it', async () => {
    const { keys, close } = open();
    const key = `pace:test:${randomUUID()}`;
    try {
      const started = performance.now();
      const sent = await twentySenders(() => { const own = keys(); return holdMs => own.pace(key, 100, holdMs === undefined ? undefined : { holdMs }); });
      // From the start, not from the first send: a send can only be late, so a late first one would shorten the span.
      expect((sent.at(-1) ?? 0) - started).toBeGreaterThanOrEqual(5800);
      // Why 15, not 11: a send a busy runner delays bunches with the next ones, while unshared clocks send 20 at once.
      expect(Math.max(...sent.map((_, at) => inSecondFrom(sent, at)))).toBeLessThanOrEqual(15);
    } finally { await close(); }
  }, 30_000);
});

test.skipIf(url === '')('ten clients from open() keep one connection\'s declared interval between them', async () => {
  const world = await openWorld();
  world.serve([{ url: 'https://api.paced.test/ping', respond: () => Response.json({}) }]);
  const sent: number[] = [];
  const app = await openApp({ ...world, fetch: (input, init) => { sent.push(performance.now()); return world.fetch(input, init); } }, [entry], { paced: true });
  const sql = postgres(url, { max: 1 });
  try {
    const { connection: id } = await keyConnect(app, entry, { apiKey: GOOD_KEY });
    if (!id) throw new Error('key connect failed');
    const started = performance.now();
    await Promise.all(Array.from({ length: 10 }, async () => {
      const api = await app.jobs.open(entry, id, app.owner);
      if (!api) throw new Error('missing connection');
      for (let n = 0; n < 3; n++) await api.json('/ping');
    }));
    expect(sent).toHaveLength(30);
    expect((sent.at(-1) ?? 0) - started).toBeGreaterThanOrEqual(2800);
    const rows = await sql`select key from integrations.paces where key = ${`pace:${entry.id}:${id}`}`;
    expect(rows).toHaveLength(1);
  } finally { await Promise.all([sql.end(), app.close(), world.close()]); }
}, 30_000);
