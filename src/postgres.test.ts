import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { postgresKeys, postgresStore, type Query } from './postgres.js';
import { checkConnectionStore, checkKeys } from './testing.js';
import type { NewConnection, Sealed } from './vault.js';

// Every statement of the adapter on PGlite, Postgres in this process: one connection, so it proves the SQL, never a race
// (the races run against a real server in the e2e suite).
const SCHEMA = readFileSync(new URL('postgres.sql', import.meta.url), 'utf8');
// PGlite's own declarations need browser and Emscripten types this package does not load: its few methods used here,
// typed by hand, keep them out of the type check.
type PGlite = { exec(sql: string): Promise<unknown>; query(text: string, params: unknown[]): Promise<{ rows: Record<string, unknown>[] }>; close(): Promise<void> };
const PGLITE = '@electric-sql/pglite';
let db: PGlite;
let query: Query;
beforeAll(async () => {
  const { PGlite } = await import(/* @vite-ignore */ PGLITE) as { PGlite: new () => PGlite };
  db = new PGlite();
  await db.exec(SCHEMA);
  query = async (text, params) => (await db.query(text, params)).rows;
});
afterAll(() => db.close());

const sealed = (text: string): Sealed => ({ ciphertext: Buffer.from(text).toString('base64'), iv: 'AQEBAQEBAQEBAQEB',
  authTag: 'AgICAgICAgICAgICAgICAg==', kekVersion: 2, dekVersion: 3, format: 2 });
const connection = (change: Partial<NewConnection> = {}): NewConnection => ({ id: randomUUID(), tenantId: randomUUID(), ownerId: 'owner',
  provider: 'linear', kind: 'oauth2', account: { id: 'account', name: 'Account' }, values: {}, accountKey: 'account', sealed: sealed('secret'),
  ...change });

test('the store keeps the connection contract', async () => {
  await checkConnectionStore(postgresStore(query));
});

test('the keys keep the keys contract, the lock included', async () => {
  await checkKeys(postgresKeys(query));
});

test('the schema applies again, changing nothing', async () => {
  const row = connection();
  await postgresStore(query).connections.insert(row);
  await db.exec(SCHEMA);
  expect(await postgresStore(query).connections.get(row.id)).toMatchObject({ id: row.id });
});

test('get and list read no sealed secret, version or account key from the table', async () => {
  const read: string[][] = [];
  const store = postgresStore(async (text, params) => {
    const rows = await query(text, params);
    read.push(...rows.map(row => Object.keys(row)));
    return rows;
  });
  const row = connection();
  await store.connections.insert(row);
  read.length = 0;
  await store.connections.get(row.id);
  await store.connections.list(row.tenantId, row.ownerId);
  expect(read).toEqual(Array.from({ length: 2 }, () => ['id', 'tenant_id', 'owner_id', 'provider', 'kind', 'account_id', 'account_name', 'values']));
});

test('a sealed secret and plain values are kept as JSON objects and round trip', async () => {
  const { connections, tenantKeys } = postgresStore(query);
  const values = { quote: `"it's"`, backslash: 'a\\b', unicode: 'ключ ✓ 🔑', nested: { list: [1, 'two', null, { deep: true }] }, empty: '' };
  const row = connection({ values, sealed: sealed(`"quoted" 'secret' ✓`) });
  await connections.insert(row);
  const tenantId = randomUUID();
  await tenantKeys.insert(tenantId, sealed('key'));
  expect([await connections.get(row.id), await connections.read(row.id), (await tenantKeys.read(tenantId))?.wrapped]).toEqual([
    expect.objectContaining({ values }), expect.objectContaining({ sealed: row.sealed }), sealed('key')]);
  // A string sent for a jsonb value twice-encoded would be stored as one JSON string, not an object.
  expect(await query(`select jsonb_typeof(c."values") as v, jsonb_typeof(c.sealed) as s, jsonb_typeof(t.wrapped) as w
    from integrations.connections c, integrations.tenant_keys t where c.id = $1 and t.tenant_id = $2`, [row.id, tenantId]))
    .toEqual([{ v: 'object', s: 'object', w: 'object' }]);
});

test('hostile ids and keys are data, never SQL', async () => {
  const { connections } = postgresStore(query);
  const keys = postgresKeys(query);
  const hostile = (tag: string) => `${tag}'); drop table integrations.connections; -- "$1" \\ ; select '`;
  const row = connection({ id: hostile('id'), tenantId: hostile('tenant'), ownerId: hostile('owner'), accountKey: hostile('account'),
    account: { id: hostile('account'), name: hostile('name') }, values: { [hostile('key')]: hostile('value') } });
  expect(await connections.insert(row)).toEqual({ id: row.id, version: 1 });
  expect(await connections.get(row.id)).toEqual({ id: row.id, tenantId: row.tenantId, ownerId: row.ownerId, provider: row.provider,
    kind: row.kind, account: row.account, values: row.values });
  expect([await keys.add(hostile('key'), hostile('value'), 60), await keys.take(hostile('key'), hostile('value'))]).toEqual([true, hostile('value')]);
  expect(await connections.remove(row.id, row.tenantId, row.ownerId)).toBe(true);
});

test('Postgres refuses a NUL character, storing nothing', async () => {
  const { connections } = postgresStore(query);
  const keys = postgresKeys(query);
  await expect(keys.add('nul\0key', 'value', 60)).rejects.toThrow('invalid byte sequence for encoding "UTF8": 0x00');
  await expect(keys.add('nul-value', 'a\0b', 60)).rejects.toThrow('invalid byte sequence');
  const row = connection({ values: { host: 'a\0b' } });
  await expect(connections.insert(row)).rejects.toThrow('unsupported Unicode escape sequence');
  expect([await keys.take('nul-value'), await connections.get(row.id)]).toEqual([null, null]);
});

test('a key of 512 four-byte characters and an 8 KiB value round trip', async () => {
  const keys = postgresKeys(query);
  const key = '🔑'.repeat(512);
  expect([await keys.add(key, 'v'.repeat(8192), 60), await keys.take(key)]).toEqual([true, 'v'.repeat(8192)]);
});

test('no time is sent: expiry is the database clock\'s, never the app\'s', async () => {
  const sent: unknown[][] = [];
  const keys = postgresKeys(async (text, params) => {
    sent.push(params);
    return await query(text, params);
  });
  await keys.add('sent', 'value', 60);
  await keys.take('sent', 'value');
  await keys.take('sent');
  expect(sent).toEqual([['sent', 'value', 60], ['sent', 'value'], ['sent', null]]);
});

// PGlite's clock follows the process's Date, so a faked Date moves it, while `now()` stays where a transaction began.
test('inside a transaction begun before a key expired, the key reads as expired and an add grants its full time', async () => {
  const keys = postgresKeys(query);
  vi.useFakeTimers({ toFake: ['Date'] });
  try {
    await keys.add('long:old', 'old', 60);
    await query('begin', []);
    vi.setSystemTime(Date.now() + 3_600_000);
    const inside = [await keys.take('long:old'), await keys.add('long:old', 'again', 60), await keys.add('long:new', 'new', 60)];
    await query('commit', []);
    expect([...inside, await keys.take('long:old'), await keys.take('long:new')]).toEqual([null, true, true, 'again', 'new']);
  } finally {
    vi.useRealTimers();
  }
});

test('an account key of any length is kept as its digest: a 4 KB key connects and reconnects to its row', async () => {
  const { connections } = postgresStore(query);
  // Random, so Postgres cannot compress it into its index's limit of about 2.7 KB.
  const row = connection({ accountKey: randomBytes(3072).toString('base64') });
  expect(await connections.insert(row)).toEqual({ id: row.id, version: 1 });
  await connections.replace(row.id, sealed('next'), 1);
  expect(await connections.insert({ ...row, id: randomUUID() })).toEqual({ id: row.id, version: 2 });
  const [kept] = await query('select account_key from integrations.connections where id = $1', [row.id]);
  expect(String(kept?.account_key)).toMatch(/^[0-9a-f]{64}$/u);
});

test('two long account keys that differ only in their last character are two rows', async () => {
  const { connections } = postgresStore(query);
  const tenantId = randomUUID();
  const a = connection({ tenantId, accountKey: `${'k'.repeat(4096)}a` });
  const b = connection({ tenantId, accountKey: `${'k'.repeat(4096)}b` });
  expect([await connections.insert(a), await connections.insert(b)]).toEqual([{ id: a.id, version: 1 }, { id: b.id, version: 1 }]);
});

test('a version past 2^31 reads as a number the compare-and-swap accepts', async () => {
  const { connections, tenantKeys } = postgresStore(query);
  const row = connection();
  await connections.insert(row);
  await tenantKeys.insert(row.tenantId, sealed('key'));
  const past = 2 ** 31 + 5;
  await query('update integrations.connections set version = $1::bigint where id = $2', [past, row.id]);
  await query('update integrations.tenant_keys set version = $1::bigint where tenant_id = $2', [past, row.tenantId]);
  expect([(await connections.read(row.id))?.version, (await tenantKeys.read(row.tenantId))?.version]).toEqual([past, past]);
  expect(await connections.insert({ ...row, id: randomUUID() })).toEqual({ id: row.id, version: past });
  expect([await connections.replace(row.id, sealed('next'), past), await tenantKeys.replace(row.tenantId, sealed('next'), past)]).toEqual([true, true]);
  expect([(await connections.read(row.id))?.version, (await tenantKeys.read(row.tenantId))?.version]).toEqual([past + 1, past + 1]);
});

test('list answers in the order of insert, whatever the rows\' timestamps or place in the table', async () => {
  const { connections } = postgresStore(query);
  const tenantId = randomUUID();
  const rows = ['a', 'b', 'c'].map(accountKey => connection({ tenantId, accountKey }));
  for (const row of rows) await connections.insert(row);
  // The second row rewritten with a time before the first's, as a clock stepped back gives, and a new account key, so
  // that neither the table's nor an index's order is the order of insert.
  await query(`update integrations.connections set created_at = now() - interval '1 day', account_key = 'moved' where id = $1`, [rows[1]?.id ?? null]);
  expect((await connections.list(tenantId, 'owner')).map(({ id }) => id)).toEqual(rows.map(({ id }) => id));
});

test('a version read as text, as pg and postgres read a bigint, answers a number', async () => {
  const textual: Query = async (text, params) => (await query(text, params))
    .map(row => ('version' in row ? { ...row, version: String(row.version) } : row));
  const { connections, tenantKeys } = postgresStore(textual);
  const row = connection();
  expect(await connections.insert(row)).toEqual({ id: row.id, version: 1 });
  expect([(await connections.read(row.id))?.version, (await tenantKeys.insert(row.tenantId, sealed('key'))).version,
    (await tenantKeys.read(row.tenantId))?.version]).toEqual([1, 1, 1]);
});
