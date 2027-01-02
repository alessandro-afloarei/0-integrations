import { randomBytes, randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { defineProvider } from '0-integrations/catalogue';
import type { Owner } from '0-integrations/handler';
import { catalogueSource, syncWorker, type Source } from '0-integrations/sync';
import { keySource } from '0-integrations/vault';
import { queryOf, testDatabase } from './database.js';
import { KIT_USER, keyConnect, openApp } from './derive.js';
import { openWorld } from './world.js';

type Item = Record<string, unknown>;

const crmEntry = defineProvider({ id: 'crm', name: 'CRM', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
  identify: { request: { path: '/me' }, id: 'id' },
  // No retry of the client's own: a failing answer reaches the caller at once.
  http: { baseUrl: 'https://api.crm.test', retry: { limit: 0 } },
  paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'cursor' } }, page: { kind: 'page', send: { query: 'page' }, list: 'items', more: 'more' } },
  operations: {
    'contacts.list': { path: '/contacts', paging: 'cursor', records: 'items', since: { param: 'updated_since' },
      params: { updated_since: { in: 'query', type: 'string' }, limit: { in: 'query', type: 'integer' }, org_id: { in: 'query', type: 'integer' } }, result: { items: [{ id: 'integer' }], 'next?': 'string' } },
    'notes.list': { path: '/notes', paging: 'page', records: 'items', result: { items: [{ id: 'integer' }], more: 'boolean' } },
  } });

const streams = { contacts: { operation: 'contacts.list', stable: true }, notes: { operation: 'notes.list' } } as const;

const byId = (a: Item, b: Item) => String(a.id).localeCompare(String(b.id), 'en', { numeric: true });

// A place to wait: `reached` settles once something waits there, and `go` lets it go on.
export const pause = () => {
  let go: () => void = () => undefined, arrive = go;
  const going = new Promise<void>(resolve => { go = resolve; }), reached = new Promise<void>(resolve => { arrive = resolve; });
  return { reached, go, wait: () => { arrive(); return going; } };
};

function fakeCrm() {
  const streams = new Map<string, Map<string, Item>>();
  const requests: { at: number; stream: string; query: URLSearchParams }[] = [];
  let scripted: Response | undefined;
  const crm = { pageSize: 2, requests,
    // The status every matching request is answered with, for as long as it is set.
    refuse: undefined as ((query: URLSearchParams) => number | undefined) | undefined,
    // The cursor a page of contacts ends with, instead of its own.
    next: undefined as ((query: URLSearchParams) => string | undefined) | undefined,
    // Awaited before an answer is sent, which holds what the provider had when it was asked.
    hold: undefined as ((query: URLSearchParams) => Promise<unknown>) | undefined,
    put(stream: string, record: Item) {
      const records = streams.get(stream) ?? new Map<string, Item>();
      streams.set(stream, records.set(String(record.id), { update_time: new Date().toISOString(), ...record }));
    },
    all: (stream: string) => [...streams.get(stream)?.values() ?? []].sort(byId),
    drop(stream: string, id: string | number) { streams.get(stream)?.delete(String(id)); },
    clear() { streams.clear(); requests.length = 0; crm.refuse = undefined; crm.next = undefined; crm.hold = undefined; crm.pageSize = 2; },
    failNext(status: number, headers: Record<string, string> = {}) { scripted = Response.json({}, { status, headers }); },
    // The next request is answered with these items as they are, on a page that is the last one.
    answerNext(items: Item[]) { scripted = Response.json({ items }); } };
  const respond = async (request: Request) => {
    const { pathname, searchParams: query } = new URL(request.url);
    const stream = pathname.slice(1);
    requests.push({ at: performance.now(), stream, query });
    const answer = answerTo(stream, query);
    await crm.hold?.(query);
    return answer;
  };
  const answerTo = (stream: string, query: URLSearchParams) => {
    const answer = scripted;
    scripted = undefined;
    if (answer) return answer;
    const refused = crm.refuse?.(query);
    if (refused !== undefined) return Response.json({}, { status: refused });
    const since = Date.parse(query.get('updated_since') ?? '') || 0, cursor = query.get('cursor'), limit = Number(query.get('limit') ?? crm.pageSize);
    const found = [...streams.get(stream)?.values() ?? []].filter(record => Date.parse(String(record.update_time)) >= since
      && (query.get('org_id') ?? String(record.org_id)) === String(record.org_id)).sort(byId);
    // A cursor is the last id answered, so records that come and go never shift a page; a page number has no such care.
    const left = cursor === null ? found.slice((Number(query.get('page') ?? 1) - 1) * limit) : found.filter(record => byId(record, { id: cursor }) > 0);
    const items = left.slice(0, limit), more = left.length > limit, next = crm.next?.(query) ?? (more ? String(items.at(-1)?.id) : undefined);
    return Response.json({ items, ...(stream === 'notes' ? { more } : { next }) });
  };
  return { crm, respond };
}

// Each world has a database of its own: a worker claims any stream that is due, another test file's too.
export async function openSyncWorld(url: string, observers: Pick<NonNullable<Parameters<typeof openApp>[2]>, 'onCall' | 'onEvent'> = {}) {
  const { url: databaseUrl, drop } = await testDatabase(url);
  const world = await openWorld();
  const key = randomBytes(32), app = await openApp(world, [crmEntry], { databaseUrl, keySource: keySource({ 1: key }), ...observers });
  const sql = postgres(databaseUrl, { max: 10 }), query = queryOf(sql);
  const { crm, respond } = fakeCrm();
  // An API key is an account of its own, so connecting with the same key again is a reconnect.
  world.serve([{ url: /^https:\/\/api\.crm\.test\/me$/u, respond: request => Response.json({ id: request.headers.get('authorization')?.slice(-36) }) },
    { url: /^https:\/\/api\.crm\.test\//u, respond }]);
  const source: Source = catalogueSource(crmEntry, streams);
  return { crm, source, entry: crmEntry, sql, query, app: app.jobs, store: app.store,
    // What sync-child.mjs needs to be another process of this same app.
    childEnv: { DATABASE_URL: databaseUrl, FAKE_ORIGIN: world.origin, APP_KEY: key.toString('hex'), ENTRY: JSON.stringify(crmEntry), STREAMS: JSON.stringify(streams) },
    async connect(apiKey: string = randomUUID(), owner = app.owner): Promise<{ connectionId: string; owner: Owner }> {
      const page: typeof app.page = (input, init) => app.fetch(input, { ...init, headers: [...new Headers(init?.headers), ['origin', app.url], [KIT_USER, `${owner.tenantId}:${owner.ownerId}`]] });
      const { connection } = await keyConnect({ ...app, page }, crmEntry, { apiKey });
      if (!connection) throw new Error('key connect failed');
      return { connectionId: connection, owner };
    },
    worker: (config: Partial<Parameters<typeof syncWorker>[0]> = {}) =>
      syncWorker({ app: app.jobs, store: app.store, query, sources: [source], ...config }),
    async rows(connectionId: string, stream: string): Promise<{ id: string; payload: unknown; deleted: boolean }[]> {
      const rows = await sql<{ id: string; payload: unknown; deleted: boolean }[]>`select id, payload, deleted_at is not null as deleted
        from integrations.records where connection_id = ${connectionId} and stream = ${stream}`;
      return rows.sort(byId);
    },
    async syncRow(connectionId: string, stream: string): Promise<Record<string, unknown>> {
      const [row] = await sql`select * from integrations.syncs where connection_id = ${connectionId} and stream = ${stream}`;
      if (!row) throw new Error(`no syncs row for ${stream}`);
      return row;
    },
    async close() { await Promise.all([sql.end(), app.close(), world.close()]); await drop(); } };
}
