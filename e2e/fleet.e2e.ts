import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { afterEach, beforeEach, describe, expect, inject, test, vi } from 'vitest';
import { defineProvider, type Entry } from '0-integrations/catalogue';
import { integrations, type Owner } from '0-integrations/handler';
import { memoryKeys } from '0-integrations/testing';
import type { Connection } from '0-integrations/vault';
import { testDatabase } from './support/database.js';
import { connectOAuth, KIT_USER, keyConnect, OAUTH_CLIENT, openApp, outcome, type App } from './support/derive.js';
import { openWorld } from './support/world.js';

const url = inject('databaseUrl');
const apiKey = [{ name: 'apiKey', title: 'API key', secret: true }] as const, me = { request: { path: '/me' }, id: 'id' } as const;
const crm = defineProvider({ id: 'crm', name: 'CRM', auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.crm.test/authorize', tokenUrl: 'https://login.crm.test/token' }], scopes: { default: ['read'] },
  http: { baseUrl: 'https://api.crm.test' }, identify: me });
const desk = defineProvider({ id: 'desk', name: 'Desk', fields: apiKey, auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.desk.test' }, identify: me });
const shop = defineProvider({ id: 'shop', name: 'Shop', fields: apiKey, auth: [{ kind: 'token', request: { url: 'https://login.shop.test/token', body: { key: '{apiKey}' } } }],
  http: { baseUrl: 'https://api.shop.test' }, identify: me });
const plain = defineProvider({ id: 'plain', name: 'Plain', fields: apiKey, auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.plain.test' } });
const entries: readonly Entry[] = [crm, desk, shop, plain];

describe('every customer\'s connections, on a real Postgres', { timeout: 30_000 }, () => {
  if (url === '') {
    test.skip('is not run: INTEGRATIONS_TEST_DATABASE_URL is not set, so the run has no database');
    return;
  }
  let own: Awaited<ReturnType<typeof testDatabase>>, sql: postgres.Sql, world: Awaited<ReturnType<typeof openWorld>>, app: App, failures: [unknown, string][];
  // How each provider answers for the credentials whose text holds this, and what it was asked.
  let refuse: Map<string, number>, renewals: string[], checks: string[], lifetime: number | undefined;
  beforeEach(async () => {
    own = await testDatabase(url);
    sql = postgres(own.url, { max: 4 });
    world = await openWorld();
    app = await openApp(world, entries, { databaseUrl: own.url });
    failures = [];
    refuse = new Map();
    [renewals, checks, lifetime] = [[], [], 3600];
    const statusFor = (text: string) => [...refuse].find(([part]) => text.includes(part))?.[1];
    const token = async (request: Request) => {
      const text = await request.text(), given = new URLSearchParams(text), refresh = given.get('refresh_token'), status = statusFor(text);
      if (refresh !== null) renewals.push(refresh);
      if (status !== undefined) return Response.json({ error: status === 400 ? 'invalid_grant' : 'server_error' }, { status });
      const name = refresh?.split('.')[0] ?? given.get('code') ?? 'shop', next = `${name}.${randomUUID()}`;
      return Response.json({ access_token: next, token_type: 'bearer', ...lifetime !== undefined && { expires_in: lifetime, refresh_token: next } });
    };
    world.serve([{ url: 'https://login.crm.test/authorize', respond: request => { const asked = new URL(request.url).searchParams, back = new URL(asked.get('redirect_uri') ?? '');
      back.searchParams.set('state', asked.get('state') ?? ''); back.searchParams.set('code', randomUUID().slice(0, 8)); return new Response(null, { status: 302, headers: { location: back.href } }); } },
    { url: /^https:\/\/login\.(?:crm|shop)\.test\/token$/u, respond: token },
    { url: /\/me$/u, respond: request => { const sent = request.headers.get('authorization') ?? '', status = statusFor(sent); checks.push(sent.slice('Bearer '.length));
      return status === undefined ? Response.json({ id: sent.slice(-36) }) : Response.json({}, { status }); } }]);
  });
  afterEach(async () => { vi.restoreAllMocks(); await Promise.all([sql.end(), app.close(), world.close()]); await own.drop(); });

  const signIn = async () => (await outcome((await connectOAuth(app, world, crm)).done, crm)).connection ?? '';
  const withKey = async (entry: Entry, key: string, owner = app.owner) => {
    const page: typeof app.page = (input, init) => app.fetch(input, { ...init, headers: [...new Headers(init?.headers), ['origin', app.url], [KIT_USER, `${owner.tenantId}:${owner.ownerId}`]] });
    return (await keyConnect({ ...app, page }, entry, { apiKey: key })).connection ?? '';
  };
  const idle = (days: number) => sql`update integrations.connections set last_refreshed_at = now() - ${days} * interval '1 day'`;
  const row = async (id: string) => (await sql<{ status: string; error: string | null; fresh: boolean | null }[]>`select status, last_error as error, last_refreshed_at > now() - interval '1 minute' as fresh
    from integrations.connections where id = ${id}`)[0];
  const keep = (options: Partial<Parameters<typeof app.jobs.keepAlive>[0]> = {}) => app.jobs.keepAlive({ onError: (error, connection) => { failures.push([error, connection.id]); }, ...options });

  test('a daily run renews the sign-ins nobody used for a week, asks about every key, and marks what has ended for the customer', async () => {
    const [used, unused, ended] = [await signIn(), await signIn(), await signIn()], [good, bad] = [await withKey(desk, `good-${randomUUID()}`), await withKey(desk, `bad-${randomUUID()}`)];
    const [exchanged, gone, unasked] = [await withKey(shop, `fine-${randomUUID()}`), await withKey(shop, `gone-${randomUUID()}`), await withKey(plain, 'any')];
    await idle(8);
    await sql`update integrations.connections set last_refreshed_at = now() - interval '6 days' where id = ${used}`;
    // The sign-in that has ended is the one the provider refuses to renew.
    await keep({ idleMs: 0, until: 0 });
    const api = await app.jobs.open(crm, ended, app.owner);
    await api?.json('/me');
    refuse.set(`refresh_token=${(checks.at(-1) ?? '').split('.')[0] ?? ''}`, 400);
    refuse.set('bad-', 401);
    refuse.set('gone-', 401);
    renewals.length = checks.length = 0;

    expect(await keep()).toEqual({ renewed: 1, accepted: 2, ended: 3, failed: 0, skipped: 2, done: true, next: null });
    expect([renewals.length, checks.map(key => key.split('-')[0]).sort()]).toEqual([2, ['bad', 'good']]);
    expect(Object.fromEntries(await Promise.all(Object.entries({ used, unused, ended, good, bad, exchanged, gone, unasked }).map(async ([name, id]) => [name, await row(id)] as const)))).toEqual({
      used: { status: 'active', error: null, fresh: false }, unused: { status: 'active', error: null, fresh: true }, ended: { status: 'needs_reauth', error: 'grant_revoked', fresh: false },
      good: { status: 'active', error: null, fresh: false }, bad: { status: 'needs_reauth', error: 'rejected', fresh: false }, exchanged: { status: 'active', error: null, fresh: false },
      gone: { status: 'needs_reauth', error: 'rejected', fresh: false }, unasked: { status: 'active', error: null, fresh: false } });
    expect(app.events.filter(event => event.type === 'connection.needs_reauth').map(event => event.connectionId).sort()).toEqual([ended, bad, gone].sort());
    // The renewed sign-in works, and the next day there is nothing left to renew.
    await expect((await app.jobs.open(crm, unused, app.owner))?.json('/me')).resolves.toMatchObject({ id: expect.any(String) as string });
    expect(await keep()).toEqual({ renewed: 0, accepted: 2, ended: 0, failed: 0, skipped: 6, done: true, next: null });
    expect(failures).toEqual([]);
  });

  test('a provider that is down ends nothing, and each connection it kept from being looked at is told of', async () => {
    const [grant, key] = [await signIn(), await withKey(desk, `key-${randomUUID()}`)];
    await idle(30);
    refuse.set('refresh_token=', 503);
    refuse.set('key-', 503);
    expect(await keep()).toMatchObject({ renewed: 0, accepted: 0, ended: 0, failed: 2 });
    expect(failures.map(([error, id]) => [(error as { code?: string }).code, id]).sort()).toEqual([['unavailable', grant], ['unavailable', key]].sort());
    expect([await row(grant), await row(key)]).toMatchObject([{ status: 'active' }, { status: 'active' }]);
  });

  test('a sign-in with nothing to renew it with is left as it is, and so is one of a provider the app no longer offers', async () => {
    lifetime = undefined;
    const lasting = await signIn(), key = await withKey(desk, `key-${randomUUID()}`);
    await idle(400);
    checks.length = 0;
    expect(await keep()).toMatchObject({ renewed: 0, accepted: 1, ended: 0, failed: 0, skipped: 1 });
    expect([await row(lasting), renewals]).toMatchObject([{ status: 'active' }, []]);
    const fewer = integrations({ entries: [plain], baseUrl: 'https://app.test/api', store: app.store, keys: memoryKeys(), keySource: app.keySource,
      user: () => Promise.resolve(null), returnTo: '/', onRevokeFailed: () => undefined, fetch: world.fetch });
    expect(await fewer.keepAlive({ onError: (error, connection) => { failures.push([error, connection.id]); } })).toEqual({ renewed: 0, accepted: 0, ended: 0, failed: 0, skipped: 2, done: true, next: null });
    expect([await row(key), failures]).toMatchObject([{ status: 'active' }, []]);
  });

  test('a run that has to stop goes on where it was, and everyone\'s connections are gone through once', async () => {
    const owners: Owner[] = [app.owner, { tenantId: 'tenant-b', ownerId: 'b' }, { tenantId: 'tenant-c', ownerId: 'c' }], made: string[] = [];
    for (let n = 0; n < 9; n++) made.push(await withKey(desk, `key-${randomUUID()}`, owners[n % 3]));
    // More than one page of the store.
    await sql`insert into integrations.connections (id, tenant_id, owner_id, provider, kind, "values", sealed) select 'filler-' || n, 'tenant-d', 'd', 'elsewhere', 'key', '{}', '{}' from generate_series(1, 150) n`;
    const all: Connection[] = [];
    for await (const connection of app.jobs.allConnections()) all.push(connection);
    expect(all).toHaveLength(159);
    expect(new Set(all.map(({ id }) => id)).size).toBe(159);
    expect(new Set(all.map(({ tenantId }) => tenantId)).size).toBe(4);
    expect(all.some(connection => 'sealed' in connection)).toBe(false);

    checks.length = 0;
    const seen: string[] = [];
    let after: string | null = null, done = false, accepted = 0;
    // A clock that moves on each time it is read, so that a run has time for some twenty connections, or for none.
    let time = Date.now();
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => time++);
    for (let runs = 0; !done; runs++) {
      const run = await keep({ after, concurrency: 1, until: time + runs % 3 * 20 });
      accepted += run.accepted;
      if (run.next !== null) seen.push(run.next);
      [after, done] = [run.next, run.done];
      if (runs > 1000) throw new Error('no end');
    }
    clock.mockRestore();
    expect([accepted, checks.length, new Set(checks).size]).toEqual([9, 9, 9]);
    expect(seen.length).toBeGreaterThan(2);
    expect(made.every(id => all.some(connection => connection.id === id))).toBe(true);
    // One that had no time at all has not come to the end.
    expect(await keep({ until: Date.now() - 1 })).toEqual({ renewed: 0, accepted: 0, ended: 0, failed: 0, skipped: 0, done: false, next: null });
  });

  test('two runs at once renew a sign-in once', async () => {
    await signIn();
    await idle(30);
    const [one, two] = await Promise.all([keep(), keep()]);
    expect([renewals.length, one.renewed + two.renewed, one.failed + two.failed, one.ended + two.ended]).toEqual([1, 2, 0, 0]);
  });

  test('a run that read its page before another one renewed the sign-in leaves it alone, though the provider gave the same token again', async () => {
    const id = await signIn();
    await idle(30);
    // The second run has its page already, and looks at the connection only once the first is through.
    const old = await app.store.connections.get(id);
    await keep();
    expect(renewals).toHaveLength(1);
    const late = integrations({ entries, baseUrl: 'https://app.test/api', store: { ...app.store, connections: { ...app.store.connections, all: after => Promise.resolve(after === null && old ? [old] : []) } }, keys: memoryKeys(),
      keySource: app.keySource, oauth: { crm: { client: OAUTH_CLIENT } }, user: () => Promise.resolve(null), returnTo: '/', onRevokeFailed: () => undefined, fetch: world.fetch });
    expect(await late.keepAlive({ onError: (error, connection) => { failures.push([error, connection.id]); } })).toMatchObject({ renewed: 0, skipped: 1, failed: 0 });
    expect([renewals.length, failures]).toEqual([1, []]);
  });

  test('one the provider refuses counts as ended only once it is marked, and not where the customer has given another key meanwhile', async () => {
    const [grant, key] = [await signIn(), await withKey(desk, `bad-${randomUUID()}`)];
    await idle(30);
    refuse.set('bad-', 401);
    refuse.set('refresh_token=', 400);
    const lost = new Error('connection lost'), run = (setStatus: NonNullable<typeof app.store.connections.setStatus>) => integrations({ entries, baseUrl: 'https://app.test/api',
      store: { ...app.store, connections: { ...app.store.connections, setStatus } }, keys: memoryKeys(), keySource: app.keySource, oauth: { crm: { client: OAUTH_CLIENT } }, user: () => Promise.resolve(null), returnTo: '/',
      onRevokeFailed: () => undefined, fetch: world.fetch }).keepAlive({ onError: (error, connection) => { failures.push([error, connection.id]); } });
    expect(await run(() => Promise.reject(lost))).toMatchObject({ ended: 0, failed: 2 });
    expect(failures.splice(0).sort()).toEqual([[lost, grant], [lost, key]].sort());
    expect([await row(grant), await row(key)]).toMatchObject([{ status: 'active' }, { status: 'active' }]);
    await sql`delete from integrations.connections where id = ${grant}`;
    expect(await run(() => Promise.resolve(false))).toMatchObject({ ended: 0, failed: 0, skipped: 1 });
    expect(await keep()).toMatchObject({ ended: 1 });
  });

  test('what it is asked for is checked, and a store that cannot go through them all says so', async () => {
    for (const idleMs of [-1, Number.NaN]) await expect(keep({ idleMs })).rejects.toThrow(new TypeError('idle_invalid'));
    await expect(keep({ until: Number.NaN })).rejects.toThrow(new TypeError('until_invalid'));
    for (const concurrency of [0, 1.5, Number.NaN]) await expect(keep({ concurrency })).rejects.toThrow(new TypeError('concurrency_invalid'));
    const connections = { ...app.store.connections };
    delete connections.all;
    const narrow = integrations({ entries: [plain], baseUrl: 'https://app.test/api', store: { ...app.store, connections }, keys: memoryKeys(), keySource: app.keySource, user: () => Promise.resolve(null), returnTo: '/', onRevokeFailed: () => undefined });
    await expect(narrow.allConnections().next()).rejects.toThrow(new TypeError('store_all_missing'));
    await expect(narrow.keepAlive({ onError: () => undefined })).rejects.toThrow(new TypeError('store_all_missing'));
  });
});
