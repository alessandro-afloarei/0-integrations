import { afterEach, beforeEach, describe, expect, inject, test } from 'vitest';
import { auditTrail } from '0-integrations/audit';
import { eventOutbox } from '0-integrations/events';
import type { Owner } from '0-integrations/handler';
import { personalData, type HeldItem } from '0-integrations/personal-data';
import { problemList } from '0-integrations/problems';
import { ConnectionChanged } from '0-integrations/errors';
import { openSyncWorld, pause } from './support/sync-world.js';

const url = inject('databaseUrl');

describe('what the library has of a person or a customer, on a real Postgres', { timeout: 30_000 }, () => {
  if (url === '') {
    test.skip('is not run: INTEGRATIONS_TEST_DATABASE_URL is not set, so the run has no database');
    return;
  }
  let world: Awaited<ReturnType<typeof openSyncWorld>>, data: ReturnType<typeof personalData>, pending: Promise<unknown>[];
  let observers: { problems: ReturnType<typeof problemList>; audit: ReturnType<typeof auditTrail>; events: ReturnType<typeof eventOutbox> } | undefined;
  const ana: Owner = { tenantId: 'acme', ownerId: 'ana' }, leo: Owner = { tenantId: 'acme', ownerId: 'leo' }, eve: Owner = { tenantId: 'other', ownerId: 'ana' };
  let ids: Record<'ana' | 'leo' | 'eve', string>;
  beforeEach(async () => {
    [pending, observers] = [[], undefined];
    world = await openSyncWorld(url, { onCall: call => { if (observers) pending.push(observers.problems.onCall(call), observers.audit.onCall(call)); },
      onEvent: event => { if (observers) pending.push(observers.problems.onEvent(event), observers.audit.onEvent(event), observers.events.add(event)); } });
    const onError = (error: unknown) => { throw error; };
    observers = { problems: problemList({ query: world.query, onError }), audit: auditTrail({ query: world.query, onError, holdMs: 0 }),
      events: eventOutbox({ query: world.query, onError, receivers: [{ url: 'https://ops.test/', secret: `whsec_${Buffer.from('a secret').toString('base64')}` }] }) };
    for (let id = 1; id <= 3; id++) world.crm.put('contacts', { id, name: `Contact ${String(id)}` });
    ids = { ana: '', leo: '', eve: '' };
    for (const [name, owner] of [['ana', ana], ['leo', leo], ['eve', eve]] as const) ids[name] = (await world.connect(`key-of-${name}-${crypto.randomUUID()}`, owner)).connectionId;
    for (const [name, owner] of [['ana', ana], ['leo', leo], ['eve', eve]] as const) await world.worker().enable(ids[name], owner, { streams: ['contacts'] });
    await world.worker().tick({ until: Date.now() + 10_000 });
    world.crm.refuse = () => 403;
    for (const [name, owner] of [['ana', ana], ['leo', leo], ['eve', eve]] as const) await (await world.app.open(world.entry, ids[name], owner, { actor: owner.ownerId }))?.json('/deals').catch(() => undefined);
    // Ana looked at something with Leo's connection.
    world.crm.refuse = undefined;
    await (await world.app.open(world.entry, ids.leo, leo, { actor: 'ana' }))?.json('/notes');
    await Promise.all(pending.splice(0));
    data = personalData({ app: world.app, query: world.query, worker: world.worker() });
  });
  afterEach(async () => { await Promise.all(pending.splice(0)); await world.close(); });

  const all = async (items: AsyncIterable<HeldItem>) => { const found: HeldItem[] = []; for await (const item of items) found.push(item); return found; };
  const counted = (items: readonly HeldItem[]) => Object.fromEntries([...new Set(items.map(({ kind }) => kind))].sort().map(kind => [kind, items.filter(item => item.kind === kind).length]));
  // How many rows of each table name a tenant, whatever the column.
  const left = async (text: string) => Object.fromEntries(await Promise.all(['connections', 'tenant_keys', 'syncs', 'records', 'problems', 'audit', 'outbox'].map(async table =>
    [table, (await world.sql.unsafe<{ count: number }[]>(`select count(*)::integer as count from integrations.${table} t where t::text like $1`, [`%${text}%`]))[0]?.count] as const)));

  test('an export has all of it and nothing of anybody else, no secret either', async () => {
    const items = await all(data.export(ana));
    expect(counted(items)).toEqual({ audit: 5, connection: 1, event: 1, problem: 1, record: 3, sync: 1 });
    expect(items[0]).toMatchObject({ kind: 'connection', data: { id: ids.ana, ...ana, provider: 'crm' } });
    expect(items.filter(({ kind }) => kind === 'record').map(item => (item.data as { payload: { name: string } }).payload.name)).toEqual(['Contact 1', 'Contact 2', 'Contact 3']);
    const text = JSON.stringify(items);
    for (const other of [ids.eve, 'ciphertext', 'sealed', 'key-of-eve', 'key-of-leo']) expect(text).not.toContain(other);
    // What she did with a colleague's connection is hers too, and nothing else about it.
    expect(items.filter(item => JSON.stringify(item).includes(ids.leo)).map(({ kind, data: entry }) => [kind, (entry as { actor?: string }).actor])).toEqual([['audit', 'ana']]);
    expect(counted(await all(data.export({ tenantId: 'acme' })))).toEqual({ audit: 9, connection: 2, event: 2, problem: 2, record: 6, sync: 2 });
    expect(await all(data.export({ tenantId: 'nobody' }))).toEqual([]);
  });

  test('a large export comes in pages, each thing once', async () => {
    await world.sql`insert into integrations.records (connection_id, stream, id, tenant_id, hash, generation) select ${ids.ana}, 'notes', 'n' || n, 'acme', 'h', 1 from generate_series(1, 1203) n`;
    await world.sql`insert into integrations.audit (tenant_id, owner_id, action) select 'acme', 'ana', 'step' from generate_series(1, 1000)`;
    const items = await all(data.export(ana)), names = items.filter(({ kind }) => kind === 'record').map(({ data: row }) => { const { stream, id } = row as { stream: string; id: string }; return `${stream} ${id}`; });
    expect([names.length, new Set(names).size, items.filter(({ kind }) => kind === 'audit').length]).toEqual([1206, 1206, 1005]);
  });

  test('a person is erased in one call, at the provider\'s side too, and a colleague and another customer keep theirs', async () => {
    expect(await data.erase(ana)).toEqual({ connections: 1, syncs: 0, records: 0, problems: expect.any(Number) as number, audit: expect.any(Number) as number, events: expect.any(Number) as number });
    await Promise.all(pending.splice(0));
    // What her own removal reported is written just after: a second call takes it along.
    await data.erase(ana);
    expect(await left(ids.ana)).toEqual({ connections: 0, tenant_keys: 0, syncs: 0, records: 0, problems: 0, audit: 0, outbox: 0 });
    expect(await all(data.export(ana))).toEqual([]);
    expect(counted(await all(data.export(leo)))).toEqual({ audit: 4, connection: 1, event: 1, problem: 1, record: 3, sync: 1 });
    expect(counted(await all(data.export(eve)))).toEqual({ audit: 4, connection: 1, event: 1, problem: 1, record: 3, sync: 1 });
    await expect((await world.app.open(world.entry, ids.leo, leo))?.json('/notes')).resolves.toBeDefined();
    expect(await data.erase(ana)).toEqual({ connections: 0, syncs: 0, records: 0, problems: 0, audit: 0, events: 0 });
  });

  test('a customer is erased, and can come back at once', async () => {
    await data.erase({ tenantId: 'acme' });
    await Promise.all(pending.splice(0));
    await data.erase({ tenantId: 'acme' });
    expect(await left('acme')).toEqual({ connections: 0, tenant_keys: 1, syncs: 0, records: 0, problems: 0, audit: 0, outbox: 0 });
    expect(counted(await all(data.export(eve)))).toMatchObject({ connection: 1, record: 3 });
    const { connectionId } = await world.connect('a-new-key', ana);
    await expect((await world.app.open(world.entry, connectionId, ana))?.json('/notes')).resolves.toBeDefined();
  });

  test('an erase that is cut off anywhere is finished by the next call, with the worker and without', async () => {
    for (const worker of [undefined, world.worker()]) {
      const { connectionId } = await world.connect(`key-of-ana-${crypto.randomUUID()}`, ana);
      await world.worker().enable(connectionId, ana, { streams: ['contacts'] });
      await world.worker().tick({ until: Date.now() + 10_000 });
      for (let at = 1, cut = true; cut; at++) {
        let calls = 0;
        cut = await personalData({ app: world.app, query: (text, params) => (++calls === at ? Promise.reject(new Error('cut off')) : world.query(text, params)), ...worker && { worker } }).erase(ana).then(() => false, (error: unknown) => { expect(error).toEqual(new Error('cut off')); return true; });
        if (at > 60) throw new Error('no end');
      }
      await Promise.all(pending.splice(0));
      await data.erase(ana);
      expect(await left(connectionId)).toEqual({ connections: 0, tenant_keys: 0, syncs: 0, records: 0, problems: 0, audit: 0, outbox: 0 });
    }
    expect(counted(await all(data.export(leo)))).toMatchObject({ connection: 1, record: 3 });
  });

  test('what is left of a connection that somebody disconnected before is theirs all the same', async () => {
    await world.app.disconnect(ids.ana, ana);
    await Promise.all(pending.splice(0));
    expect(counted(await all(data.export(ana)))).toMatchObject({ record: 3, sync: 1 });
    await data.erase(ana);
    expect(await left(ids.ana)).toEqual({ connections: 0, tenant_keys: 0, syncs: 0, records: 0, problems: 0, audit: 0, outbox: 0 });
  });

  test('an erase that is cut off after the connection was disconnected is finished by the next call, with events from before they said whose they are', async () => {
    await world.app.disconnect(ids.ana, ana);
    await Promise.all(pending.splice(0));
    const waiting = () => world.sql`insert into integrations.outbox (id, receiver, type, body) values (${crypto.randomUUID()}, 'r', 'sync.recovered', ${JSON.stringify({ data: { type: 'sync.recovered', connectionId: ids.ana, tenantId: 'acme' } })})`;
    await waiting();
    for (const table of ['records', 'problems', 'audit', 'outbox', 'syncs']) {
      const cut = personalData({ app: world.app, query: (text, params) => (text.includes(`delete from integrations.${table} `) ? Promise.reject(new Error('cut off')) : world.query(text, params)) });
      await expect(cut.erase(ana)).rejects.toThrow('cut off');
    }
    await data.erase(ana);
    expect(await left(ids.ana)).toEqual({ connections: 0, tenant_keys: 0, syncs: 0, records: 0, problems: 0, audit: 0, outbox: 0 });
  });

  test('a stream that is switched on while the person is erased leaves nothing behind, when the erase is cut off right after it too', async () => {
    for (const cutAfter of [false, true]) {
      for (let at = 1, reached = true; reached; at++) {
        const { connectionId } = await world.connect(`key-of-ana-${crypto.randomUUID()}`, ana);
        let calls = 0;
        reached = false;
        await personalData({ app: world.app, query: async (text, params) => {
          if (++calls === at) {
            reached = true;
            if (await world.worker().enable(connectionId, ana, { streams: ['contacts'] })) await world.worker().tick({ until: Date.now() + 10_000 });
          }
          if (cutAfter && calls === at + 1) throw new Error('cut off');
          return world.query(text, params);
        } }).erase(ana).catch((error: unknown) => { expect(error).toEqual(new Error('cut off')); });
        if (at > 60) throw new Error('no end');
        await Promise.all(pending.splice(0));
        await data.erase(ana);
        // Where the first was cut off, this one disconnected, and reports it just after.
        await Promise.all(pending.splice(0));
        await data.erase(ana);
        expect(await left(connectionId), `switched on at query ${String(at)}`).toEqual({ connections: 0, tenant_keys: 0, syncs: 0, records: 0, problems: 0, audit: 0, outbox: 0 });
      }
    }
  });

  test('a stream whose start was under way when the erase began, and that is written after it, goes too', async () => {
    const start = pause(), { connections } = world.store;
    const slow = world.worker({ store: { ...world.store, connections: { ...connections, get: async id => { const found = await connections.get(id); await start.wait(); return found; } } } });
    const enabling = slow.enable(ids.ana, ana, { streams: ['notes'] });
    await start.reached;
    await data.erase(ana);
    start.go();
    expect(await enabling).toBe(false);
    expect(await left(ids.ana)).toMatchObject({ connections: 0, syncs: 0, records: 0 });
  });

  test('a sign-in made while the person is erased goes too, and one who keeps signing in is said to', async () => {
    let more = 1;
    const app = { allConnections: world.app.allConnections.bind(world.app), disconnect: async (id: string, owner: Owner) => { if (more-- > 0) await world.connect(`another-${crypto.randomUUID()}`, ana); return world.app.disconnect(id, owner); } };
    expect(await personalData({ app, query: world.query, worker: world.worker() }).erase(ana)).toMatchObject({ connections: 2 });
    expect(await world.store.connections.list(ana.tenantId, ana.ownerId)).toEqual([]);
    // And one that comes while nothing but the tables is left to clear.
    let late = true;
    const slow = personalData({ app: world.app, query: async (text, params) => { if (late && text.includes('delete from integrations.outbox') && (await world.store.connections.list(ana.tenantId, ana.ownerId)).length === 0) { late = false; await world.connect('a-late-one', ana); } return world.query(text, params); } });
    expect(await slow.erase(ana)).toMatchObject({ connections: 1 });
    expect([late, await world.store.connections.list(ana.tenantId, ana.ownerId)]).toEqual([false, []]);
    await world.connect('once-more', ana);
    more = 99;
    await expect(personalData({ app, query: world.query }).erase(ana)).rejects.toThrow('erase_unfinished');
  });

  test('an event of any kind the library writes is found as theirs, and nobody else\'s', async () => {
    const hook = { ...world.entry, id: 'crm' }, outbox = observers?.events, about = { provider: hook.id, connectionId: ids.ana };
    await world.sql`truncate integrations.outbox`;
    await outbox?.add({ type: 'webhook.delivered', ...about, ...ana, events: 1, duplicates: 0 });
    await outbox?.add({ type: 'revoke.failed', ...about, ...ana, errorCode: 'unavailable' });
    await outbox?.add({ type: 'sync.recovered', ...about, ...ana, stream: 'contacts' });
    await outbox?.add({ type: 'webhook.rejected', provider: hook.id, reason: 'invalid_signature' });
    await outbox?.add({ type: 'webhook.delivered', provider: hook.id, connectionId: ids.leo, ...leo, events: 1, duplicates: 0 });
    expect((await all(data.export(ana))).filter(({ kind }) => kind === 'event')).toHaveLength(3);
    expect((await all(data.export({ tenantId: 'acme' }))).filter(({ kind }) => kind === 'event')).toHaveLength(4);
    await data.erase(ana);
    await Promise.all(pending.splice(0));
    expect((await world.sql<{ type: string }[]>`select type from integrations.outbox where type <> 'connection.disconnected' order by 1`).map(({ type }) => type)).toEqual(['webhook.delivered', 'webhook.rejected']);
  });

  test('a stream that is being read while its customer is erased leaves no record behind', async () => {
    let go: () => void = () => undefined, reached: () => void = go;
    const going = new Promise<void>(resolve => { go = resolve; }), asked = new Promise<void>(resolve => { reached = resolve; });
    await world.sql`update integrations.syncs set next_run_at = now(), last_full_at = null where connection_id = ${ids.ana}`;
    world.crm.hold = () => { reached(); return going; };
    const turn = world.worker().tick({ until: Date.now() + 5000 });
    await asked;
    const erased = data.erase(ana);
    await expect.poll(() => world.store.connections.get(ids.ana)).toBeNull();
    await erased;
    go();
    await turn;
    await Promise.all(pending.splice(0));
    await data.erase(ana);
    expect(await left(ids.ana)).toEqual({ connections: 0, tenant_keys: 0, syncs: 0, records: 0, problems: 0, audit: 0, outbox: 0 });
  });

  test('the audit trail can be kept, tables the app does not have are passed over, and a sign-in renewed meanwhile is removed all the same', async () => {
    await world.sql`drop table integrations.problems, integrations.outbox`;
    let busy = 2;
    const app = { allConnections: world.app.allConnections.bind(world.app), disconnect: (id: string, owner: Owner) => (busy-- > 0 ? Promise.reject(new ConnectionChanged()) : world.app.disconnect(id, owner)) };
    observers = undefined;
    const kept = personalData({ app, query: world.query });
    expect(await kept.erase(ana, { keepAudit: true })).toEqual({ connections: 1, syncs: 1, records: 3, problems: 0, audit: 0, events: 0 });
    expect(await world.sql`select count(*)::integer as count from integrations.audit where owner_id = 'ana' and tenant_id = 'acme'`).toEqual([{ count: 4 }]);
    expect(counted(await all(kept.export(ana)))).toEqual({ audit: 5 });
  });

  test('a person or a tenant whose id got lost on the way is nobody, and not everybody', async () => {
    const before = await left('acme');
    for (const [whose, code] of [[{}, 'tenant_invalid'], [{ tenantId: '' }, 'tenant_invalid'], [{ tenantId: null, ownerId: 'ana' }, 'tenant_invalid'], [{ tenantId: 'acme', ownerId: undefined }, 'owner_invalid'],
      [{ tenantId: 'acme', ownerId: '' }, 'owner_invalid'], [{ tenantId: 'acme', ownerId: null }, 'owner_invalid']] as const) {
      await expect(data.erase(whose as Owner)).rejects.toThrow(new TypeError(code));
      await expect(data.export(whose as Owner).next()).rejects.toThrow(new TypeError(code));
    }
    await expect(world.app.allConnections({ tenantId: '' }).next()).rejects.toThrow(new TypeError('tenant_invalid'));
    await expect(world.app.allConnections({ ownerId: 'ana' } as Owner).next()).rejects.toThrow(new TypeError('tenant_invalid'));
    await expect(world.app.allConnections({ tenantId: 'acme', ownerId: '' }).next()).rejects.toThrow(new TypeError('owner_invalid'));
    expect(await left('acme')).toEqual(before);
  });
});
