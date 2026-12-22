import { once } from 'node:events';
import { createServer, type AddressInfo } from 'node:net';
import { expect, test } from 'vitest';
import { signInWith } from '0-integrations/catalogue';
import { gitlab } from '0-integrations/catalogue/gitlab';
import { client, guardedFetch } from '0-integrations/client';
import { finishConnect } from '0-integrations/connect';
import { fakeProvider } from '0-integrations/testing';
import { openWorld } from '../support/world.js';

const key = signInWith(gitlab, 'key');

test('guardedFetch checks Content-Length before dialing and accepts leading zeros', async () => {
  const url = 'https://localhost/upload';
  await expect(guardedFetch(url, { method: 'POST', headers: { 'content-length': '1' } })).rejects.toThrow('body_length_mismatch');
  await expect(guardedFetch(url, { method: 'POST', headers: { 'content-length': '01' }, body: 'a' }))
    .rejects.toMatchObject({ detail: 'address_blocked' });
});

test("GitLab on `localhost`, with no fetch, is `address_blocked`, never a failed fetch", async () => {
  await expect(client(key, { token: 'k', values: { host: 'localhost' } }).json('/user'))
    .rejects.toMatchObject({ code: 'request_failed', detail: 'address_blocked' });
});

test('GitLab on `127.0.0.1` is refused before its token is read', async () => {
  let read = false;
  const token = () => { read = true; return Promise.resolve('k'); };
  await expect(client(key, { token, values: { host: '127.0.0.1' } }).json('/user'))
    .rejects.toMatchObject({ code: 'request_failed', detail: 'address_blocked' });
  expect(read).toBe(false);
});

test('GitLab on another port under a relative URL, through the app\'s own fetch: identify and a call land on that origin and prefix, and a redirect to the same name on 443 is not followed', async () => {
  const world = await openWorld();
  try {
    const values = { host: 'kit-host:8443/kit' };
    world.serve(fakeProvider(key, { key: 'kit-good-key', values }));
    await expect(finishConnect(key, { secret: { accessToken: 'kit-good-key' }, values, fetch: world.fetch })).resolves.toMatchObject({ account: { id: 'kit-account' } });
    const api = client(key, { token: 'kit-good-key', values, fetch: world.fetch });
    await expect(api.json('/user')).resolves.toMatchObject({ id: 'kit-account' });
    world.script(() => true, (_request, response) => { response.writeHead(302, { location: 'https://kit-host/kit/api/v4/user' }).end(); });
    await expect(api.json('/user')).rejects.toMatchObject({ code: 'request_failed', status: 302 });
    expect(world.seen.map(call => [call.url, call.headers['private-token']])).toEqual(Array.from({ length: 3 },
      () => ['https://kit-host:8443/kit/api/v4/user', 'kit-good-key']));
  } finally { await world.close(); }
});

test('with no fetch of the app\'s, a ported typed host is looked up by its name alone and dials nothing blocked: `localhost:<port>` is `address_blocked` by the lookup, `127.0.0.1:<port>` before the token is read, and the server on that port sees no connection', async () => {
  let connections = 0;
  const server = createServer(socket => { connections++; socket.destroy(); }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const port = String((server.address() as AddressInfo).port);
    let reads = 0;
    const token = () => { reads++; return Promise.resolve('k'); };
    await expect(client(key, { token, values: { host: `localhost:${port}` } }).json('/user'))
      .rejects.toMatchObject({ code: 'request_failed', detail: 'address_blocked' });
    await expect(client(key, { token, values: { host: `127.0.0.1:${port}/kit` } }).json('/user'))
      .rejects.toMatchObject({ code: 'request_failed', detail: 'address_blocked' });
    expect({ reads, connections }).toEqual({ reads: 1, connections: 0 });
  } finally { server.close(); }
});
