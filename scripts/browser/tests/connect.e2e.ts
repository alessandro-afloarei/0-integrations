import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { test } from '@e2e-dev/web';
import { expect } from 'e2e';
import postgres from 'postgres';
import { signInWith } from '0-integrations/catalogue';
import { exa } from '0-integrations/catalogue/exa';
import { linear } from '0-integrations/catalogue/linear';
import { integrations } from '0-integrations/handler';
import { postgresKeys, postgresStore, type Query } from '0-integrations/postgres';
import { keySource } from '0-integrations/vault';
import { bridge } from './app.js';

test('a saved key stays unverified and a late reconnect cannot restore a removed account', async ({ app, screen, browser }) => {
  const database = process.env.INTEGRATIONS_TEST_DATABASE_URL;
  assert.ok(database);
  const sql = postgres(database, { max: 2 });
  const query: Query = (text, params) => sql.unsafe(text, params);
  const rows = async () => [...await sql`select provider, unverified, version::int from integrations.connections order by provider`];
  const server = createServer().listen(0, '127.0.0.1');
  const held = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  try {
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const origin = 'http://127.0.0.1:' + String(address.port);
    const api = integrations({
      entries: [exa, signInWith(linear, 'key')], baseUrl: origin + '/api/integrations', returnTo: '/',
      user: () => Promise.resolve({ tenantId: 'test', ownerId: 'member' }), keySource: keySource({ 1: randomBytes(32) }),
      store: postgresStore(query), keys: postgresKeys(query), onRevokeFailed: error => { throw error; },
      fetch: async input => {
        assert.equal(new Request(input).url, 'https://api.linear.app/graphql');
        return Response.json({ data: { viewer: { id: 'alice', name: 'Acme' } } });
      },
    });
    let saves = 0;
    server.on('request', bridge(origin, async request => {
      const { pathname } = new URL(request.url);
      if (pathname === '/') return new Response('<!doctype html><body><script src="/bundle.js"></script>', { headers: { 'content-type': 'text/html' } });
      if (pathname === '/bundle.js') return new Response(readFileSync('bundle.js'), { headers: { 'content-type': 'text/javascript' } });
      const response = await api.handler(request);
      if (pathname.endsWith('/connect/linear') && ++saves === 2) {
        held.resolve();
        await release.promise;
      }
      return response;
    }, console.error));

    await app.open(origin);
    await screen.getByLabel('API key', { exact: true }).fill('test');
    await screen.getByRole('button', 'Connect Exa').tap();
    await expect(screen.getByText('Exa key saved. The provider has not verified it.')).toBeVisible();
    await browser.reload();
    await expect(screen.getByText('Key not verified')).toBeVisible();
    const saved = { provider: 'exa', unverified: true, version: 1 };
    assert.deepEqual(await rows(), [saved]);

    const key = screen.getByLabel('Personal API key');
    const connect = screen.getByRole('button', 'Connect Linear');
    const remove = screen.getByRole('button', 'Disconnect Linear · Acme');
    await key.fill('first');
    await connect.tap();
    await expect(remove).toBeVisible();
    await key.fill('second');
    await connect.tap();
    await held.promise;
    await expect(connect).toBeDisabled();
    assert.deepEqual(await rows(), [saved, { provider: 'linear', unverified: false, version: 2 }]);
    await remove.tap();
    await expect(screen.getByRole('button', 'Keep Linear · Acme')).toBeVisible();
    await remove.tap();
    await expect(remove).toHaveCount(0);
    release.resolve();
    await expect(screen.getByText('This connection is already gone.')).toBeVisible();
    await expect(screen.getByRole('listitem')).toHaveCount(1);
    await expect(screen.getByText('Key not verified')).toBeVisible();
    assert.deepEqual(await rows(), [saved]);
  } finally {
    release.resolve();
    server.close();
    server.closeAllConnections();
    await sql.end();
  }
});
