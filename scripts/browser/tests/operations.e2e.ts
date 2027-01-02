import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import postgres from 'postgres';
import { auditTrail } from '0-integrations/audit';
import { defineProvider } from '0-integrations/catalogue';
import { integrations } from '0-integrations/handler';
import { operationsHandler } from '0-integrations/operations';
import { postgresKeys, postgresStore, type Query } from '0-integrations/postgres';
import { problemList } from '0-integrations/problems';
import { catalogueSource, syncWorker } from '0-integrations/sync';
import { keySource } from '0-integrations/vault';
import { bridge } from './app.js';

const crm = defineProvider({ id: 'crm', name: 'Acme CRM', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.crm.test', retry: { limit: 0 } },
  identify: { request: { path: '/me' }, id: 'id', name: 'name' }, paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'cursor' } } },
  operations: { 'contacts.list': { path: '/contacts', paging: 'cursor', records: 'items', result: { items: [{ id: 'string' }], 'next?': 'string' } } } });

test('the support team sees what is broken, opens the connection, lets a held deletion through, and finds who did what', async ({ app, screen, browser }) => {
  const database = process.env.INTEGRATIONS_TEST_DATABASE_URL;
  assert.ok(database);
  const sql = postgres(database, { max: 4 });
  const query: Query = (text, params) => sql.unsafe(text, params);
  const server = createServer().listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const origin = 'http://127.0.0.1:' + String(address.port), onError = (error: unknown) => { throw error; };
    let contacts = Array.from({ length: 40 }, (_, at) => ({ id: String(at) })), refuse = false;
    const problems = problemList({ query, onError }), audit = auditTrail({ query, onError, holdMs: 0 }), owner = { tenantId: 'Globex', ownerId: 'ana' }, other = { tenantId: 'Initech', ownerId: 'peter' };
    let signedIn = owner;
    const store = postgresStore(query);
    const api = integrations({ entries: [crm], baseUrl: origin + '/api/integrations', returnTo: '/', user: () => Promise.resolve(signedIn), keySource: keySource({ 1: randomBytes(32) }), store, keys: postgresKeys(query),
      onRevokeFailed: onError, onEvent: async event => { await Promise.all([problems.onEvent(event), audit.onEvent(event)]); }, onCall: async call => { await Promise.all([problems.onCall(call), audit.onCall(call)]); },
      fetch: async input => {
        const request = new Request(input), { pathname } = new URL(request.url);
        if (pathname === '/me') return Response.json({ id: request.headers.get('authorization'), name: signedIn.tenantId + ' main account' });
        return refuse ? Response.json({}, { status: 403 }) : Response.json({ items: contacts });
      } });
    const worker = syncWorker({ app: api, store, query, sources: [catalogueSource(crm, { contacts: { operation: 'contacts.list', stable: true } })], onEvent: problems.onEvent });
    const operations = operationsHandler({ baseUrl: origin + '/api/operations', query, operator: () => Promise.resolve({ name: 'mia' }), problems, worker, audit, entries: [crm] });
    const connect = async (who: typeof owner) => {
      signedIn = who;
      const answer = await api.handler(new Request(origin + '/api/integrations/connect/crm', { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify({ secret: { apiKey: 'key of ' + who.tenantId } }) }));
      return (await answer.json() as { connection: string }).connection;
    };
    const [id, theirs] = [await connect(owner), await connect(other)];
    const run = async () => { await sql`update integrations.syncs set next_run_at = now(), last_full_at = null`; await worker.tick({ until: Date.now() + 10_000 }); };
    await worker.enable(id, owner);
    await run();
    contacts = contacts.slice(0, 5);
    await run();
    refuse = true;
    await (await api.open(crm, theirs, other, { actor: 'assistant:claude' }))?.json('/deals').catch(() => undefined);
    refuse = false;

    server.on('request', bridge(origin, async request => {
      const { pathname } = new URL(request.url);
      if (pathname === '/') return new Response('<!doctype html><meta charset="utf-8"><title>Operations</title><body><script src="/operations.js"></script>', { headers: { 'content-type': 'text/html' } });
      if (pathname === '/operations.js') return new Response(readFileSync('operations.js'), { headers: { 'content-type': 'text/javascript' } });
      return operations(request);
    }, console.error));
    await app.open(origin);

    await expect(screen.getByText('A large deletion waits for a yes')).toBeVisible();
    await expect(screen.getByText('The account may not read or write this')).toBeVisible();
    await expect(screen.getByText('The customer', { exact: true })).toBeVisible();
    await screen.getByRole('button', 'Open Acme CRM · Globex main account, Globex').tap();
    await expect(screen.getByRole('heading', 'Acme CRM · Globex main account')).toBeVisible();
    await expect(screen.getByText('Deletion on hold')).toBeVisible();

    // Nothing is deleted before the second, named step.
    await screen.getByRole('button', 'Delete 35 here too').tap();
    await expect(screen.getByText('35 records are gone at the service. Delete them here too?')).toBeVisible();
    await screen.getByRole('button', 'Not now').tap();
    await expect(screen.getByText('35 records are gone at the service. Delete them here too?')).toHaveCount(0);
    assert.deepEqual([...await sql`select state, confirmed_generation from integrations.syncs`], [{ state: 'held', confirmed_generation: null }]);
    await screen.getByRole('button', 'Delete 35 here too').tap();
    await screen.getByRole('button', 'Delete 35 here too').tap();
    await expect(screen.getByText('The records will be deleted.')).toBeVisible();
    await worker.tick({ until: Date.now() + 10_000 });
    assert.deepEqual([...await sql`select count(*)::int as live from integrations.records where deleted_at is null`], [{ live: 5 }]);
    await screen.getByRole('button', 'Read now').tap();
    await expect(screen.getByText('Asked to read now.')).toBeVisible();
    await expect(screen.getByRole('cell', 'Confirmed a deletion contacts')).toBeVisible();
    assert.deepEqual((await sql`select action, actor from integrations.audit where actor = 'mia' order by id`).map(row => [row.action, row.actor]), [['sync.deletions_confirmed', 'mia'], ['sync.asked', 'mia']]);

    await screen.getByRole('button', 'Back').tap();
    await expect(screen.getByText('A large deletion waits for a yes')).toHaveCount(0);
    await screen.getByRole('button', 'Connections').tap();
    await screen.getByLabel('Search', { exact: true }).fill('initech');
    await screen.getByRole('button', 'Search').tap();
    await expect(screen.getByRole('button', 'Open Acme CRM · Initech main account, Initech')).toBeVisible();
    await expect(screen.getByRole('button', 'Open Acme CRM · Globex main account, Globex')).toHaveCount(0);
    await screen.getByRole('button', 'Open Acme CRM · Initech main account, Initech').tap();
    await screen.getByRole('button', 'Take off the list: The account may not read or write this').tap();
    await expect(screen.getByText('Taken off the list.')).toBeVisible();
    assert.deepEqual([...await sql`select cause from integrations.problems where closed_at is null`], []);

    await screen.getByRole('button', 'Log', { exact: true }).tap();
    await expect(screen.getByText('assistant:claude')).toBeVisible();
    await expect(screen.getByText('Failed: rejected')).toBeVisible();
    await browser.reload();
    await expect(screen.getByText('Nothing is broken right now.')).toBeVisible();
  } finally {
    server.close();
    server.closeAllConnections();
    await sql.end();
  }
});
