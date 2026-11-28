import { afterEach, expect, test, vi } from 'vitest';
import { openWorld, type World } from './support/world.js';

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

test('an origin no route names is 404, and a request without its origin is 400', async () => {
  const world = await open();
  const unknown = await world.fetch('https://unknown.example.test/a');
  expect([unknown.status, await unknown.json()]).toEqual([404, { error: 'world_no_route' }]);
  // The world's own address, as the connector dialled it, asked with no origin.
  const dial = vi.spyOn(globalThis, 'fetch');
  await world.fetch('https://unknown.example.test/b');
  const dialled = dial.mock.calls[0]?.[0] as string;
  dial.mockRestore();
  expect((await fetch(dialled)).status).toBe(400);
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
  expect(dial).toHaveBeenCalledWith('http://127.0.0.1:9/x', undefined);
  expect(world.seen).toEqual([]);
});
