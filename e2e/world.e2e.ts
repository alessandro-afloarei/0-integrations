import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, expect, test, vi } from 'vitest';
import { loopbackFetch, openWorld, type World } from './support/world.js';

const worlds: World[] = [];
const open = async () => { const world = await openWorld(); worlds.push(world); return world; };
afterEach(async () => { vi.restoreAllMocks(); await Promise.all(worlds.splice(0).map(world => world.close())); });

test('the asked URL, method, headers and body arrive whole, and the answer comes back', async () => {
  const world = await open();
  let asked: Request | undefined;
  world.serve([{ url: 'https://api.example.test/a/b', respond: request => { asked = request; return Response.json({ ok: true }); } }]);
  const response = await world.fetch('https://api.example.test/a/b?c=1', { method: 'POST', headers: { 'x-test': 'yes', 'content-type': 'application/json' },
    body: '{"é":1}' });
  expect(await response.json()).toEqual({ ok: true });
  expect(asked?.url).toBe('https://api.example.test/a/b?c=1');
  expect(asked?.headers.get('x-test')).toBe('yes');
  expect(world.seen).toEqual([expect.objectContaining({ method: 'POST', url: 'https://api.example.test/a/b?c=1', body: '{"é":1}' })]);
  expect(world.seen[0]?.headers).toMatchObject({ 'x-test': 'yes', 'content-type': 'application/json' });
});

test('a redirect to another origin comes back unfollowed, with its Location', async () => {
  const world = await open();
  world.serve([{ url: 'https://api.example.test/moved', respond: () => new Response(null, { status: 302, headers: { location: 'https://other.example.test/x' } }) }]);
  const response = await world.fetch('https://api.example.test/moved', { redirect: 'manual' });
  expect([response.status, response.headers.get('location')]).toEqual([302, 'https://other.example.test/x']);
  expect(world.seen.map(call => call.url)).toEqual(['https://api.example.test/moved']);
});

test('a scripted answer is used once, then the routes answer', async () => {
  const world = await open();
  world.serve([{ url: 'https://api.example.test/a', respond: () => Response.json({ from: 'route' }) }]);
  world.script(call => call.url.endsWith('/a'), (_request, response) => { response.writeHead(429, { 'retry-after': '0' }).end(); });
  expect((await world.fetch('https://api.example.test/a')).status).toBe(429);
  expect(await (await world.fetch('https://api.example.test/a')).json()).toEqual({ from: 'route' });
});

test('a redirect the caller asks to follow fails loudly, and nothing past the world is dialled', async () => {
  const world = await open();
  // A second loopback server stands in for a host outside the world.
  const outside: string[] = [];
  const server = createServer((req, res) => { outside.push(req.url ?? ''); res.end('outside'); }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const escape = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}/escaped`;
  world.serve([{ url: 'https://api.example.test/moved', respond: () => new Response(null, { status: 302, headers: { location: escape } }) }]);
  const followed = await world.fetch('https://api.example.test/moved').then(() => 'followed', (error: unknown) => String(error));
  await new Promise(resolve => { server.close(resolve); });
  expect([followed, outside]).toEqual([`Error: world: a redirect to ${escape} was asked to be followed; follow it by hand`, []]);
});

test('an origin no route names is 404, and a request without its origin is 400', async () => {
  const world = await open();
  const unknown = await world.fetch('https://unknown.example.test/a');
  expect([unknown.status, await unknown.json()]).toEqual([404, { error: 'world_no_route' }]);
  // The world's own address, as the connector dialled it, asked with no origin.
  const dial = vi.spyOn(globalThis, 'fetch');
  await world.fetch('https://unknown.example.test/b');
  const dialled = dial.mock.calls[0]?.[0] as string;
  dial.mockRestore();
  expect((await loopbackFetch(dialled)).status).toBe(400);
});

test("a route that throws resets the request, and its message reaches the test's output", async () => {
  const world = await open();
  const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  world.serve([{ url: 'https://api.example.test/boom', respond: () => { throw new Error('no answer for this query'); } }]);
  await expect(world.fetch('https://api.example.test/boom')).rejects.toThrow();
  expect(logged).toHaveBeenCalledWith('world: a route threw', new Error('no answer for this query'));
});

test('two worlds run at once, each on its own port', async () => {
  const [one, two] = await Promise.all([open(), open()]);
  one.serve([{ url: 'https://api.example.test/w', respond: () => Response.json('one') }]);
  two.serve([{ url: 'https://api.example.test/w', respond: () => Response.json('two') }]);
  const answers = await Promise.all([one, two].map(async world => (await world.fetch('https://api.example.test/w')).json()));
  expect(answers).toEqual(['one', 'two']);
});

test('a loopback URL, the app under test, goes through untouched', async () => {
  const world = await open();
  const dial = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('app'));
  expect(await (await world.fetch('http://127.0.0.1:9/x')).text()).toBe('app');
  expect([(dial.mock.calls[0]?.[0] as Request).url, dial.mock.calls[0]?.[1]]).toEqual(['http://127.0.0.1:9/x', { redirect: 'manual' }]);
  expect(world.seen).toEqual([]);
});

test("the suite's own request to a host off loopback is refused, with nothing sent", async () => {
  const dial = vi.spyOn(globalThis, 'fetch');
  // A Location a fake answered, on another host, with the state cookie the app set.
  await expect(loopbackFetch('https://kit.test/callback/linear?code=kit-code', { headers: { cookie: 'state=kit-state' } }))
    .rejects.toThrow(new Error('suite: https://kit.test is not loopback; nothing sent'));
  expect(dial).not.toHaveBeenCalled();
});

test("the suite's own request follows no redirect", async () => {
  const reached: string[] = [];
  const outside = createServer((req, res) => { reached.push(req.url ?? ''); res.end(); }).listen(0, '127.0.0.1');
  await once(outside, 'listening');
  const escape = `http://127.0.0.1:${String((outside.address() as AddressInfo).port)}/escaped`;
  const app = createServer((_req, res) => { res.writeHead(302, { location: escape }).end(); }).listen(0, '127.0.0.1');
  await once(app, 'listening');
  const answer = await loopbackFetch(`http://127.0.0.1:${String((app.address() as AddressInfo).port)}/moved`);
  await Promise.all([app, outside].map(server => new Promise(resolve => { server.close(resolve); })));
  expect([answer.status, answer.headers.get('location'), reached]).toEqual([302, escape, []]);
});

test('a body that is no UTF-8 is recorded as its exact bytes', async () => {
  const world = await open();
  world.serve([{ url: 'https://api.example.test/bin', respond: () => Response.json({ ok: true }) }]);
  const bytes = new Uint8Array([0, 255, 0xc3, 0x28, 10, 13]);
  await world.fetch('https://api.example.test/bin', { method: 'POST', body: bytes });
  expect([...world.seen[0]?.bytes ?? []]).toEqual([...bytes]);
  expect(world.seen[0]?.body).not.toBe(Buffer.from(bytes).toString('latin1'));
});
