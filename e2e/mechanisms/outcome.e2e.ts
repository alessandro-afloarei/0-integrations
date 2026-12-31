import { once } from 'node:events';
import { createServer, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, onTestFinished, test } from 'vitest';
import { defineProvider } from '0-integrations/catalogue';
import { client } from '0-integrations/client';
import { ProviderHttpError, type Outcome } from '0-integrations/errors';
import { loopbackFetch } from '../support/world.js';

const crm = defineProvider({ id: 'crm', name: 'CRM', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.crm.test', retry: { limit: 1, maxWaitMs: 10 } },
  // The provider knows a write again by its key.
  operations: { 'contacts.add': { method: 'POST', path: '/contacts', once: { name: 'x-once' }, params: { name: { in: 'body', type: 'string', required: true } }, result: { id: 'string' } },
    'contacts.create': { method: 'POST', path: '/contacts', params: { name: { in: 'body', type: 'string', required: true } }, result: { id: 'string' } } } });

// A provider on a socket of its own, which counts the contacts it made, whatever it answers.
async function openCrm() {
  const made: unknown[] = [], ends: Record<string, (response: ServerResponse) => void> = {
    done: response => { made.push(1); response.writeHead(201, { 'x-request-id': 'req_1' }).end('{"id":"c1"}'); },
    'done, and never answers': () => { made.push(1); },
    'done, and hangs up': response => { made.push(1); response.destroy(); },
    'done, and hangs up in its answer': response => { made.push(1); response.writeHead(201, { 'content-length': '100', 'x-request-id': 'req_cut' }); response.write('{"id":', () => { response.destroy(); }); },
    'done, and fails after': response => { made.push(1); response.writeHead(500, { 'x-request-id': 'req_500' }).end('{}'); },
    'done, and answers what nobody can read': response => { made.push(1); response.writeHead(201, { 'x-request-id': 'req_odd' }).end('{"id":7}'); },
    'done, and sends elsewhere': response => { made.push(1); response.writeHead(303, { location: '/contacts/c1' }).end(); },
    'hangs up with nothing done': response => { response.destroy(); },
    'says no': response => { response.writeHead(422, { 'x-request-id': 'req_422' }).end('{}'); },
    'says slow down': response => { response.writeHead(429).end('{}'); },
  };
  const server = createServer((request, response) => { request.resume().on('end', () => { ends[String(request.headers['x-end'])]?.(response); }); });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  const close = () => new Promise<void>(resolve => { server.closeAllConnections(); server.close(() => { resolve(); }); });
  return { made, port, close, create: (end: string, signal?: AbortSignal) => client(crm, { token: 'k', timeoutMs: 300, headers: { 'x-end': end },
    fetch: input => { const { url, method, headers, signal: ended } = input as Request; return (input as Request).text().then(body => loopbackFetch(`http://127.0.0.1:${String(port)}${new URL(url).pathname}`, { method, headers, body, signal: ended })); } })
    .contacts.create({ name: 'Ana' }, signal && { signal }) };
}
const outcomeOf = (call: Promise<unknown>) => call.then(() => 'done' as const, (error: unknown) => {
  if (!(error instanceof ProviderHttpError)) throw error;
  return { outcome: error.outcome, requestId: error.requestId };
});

test('a write that may have been made is never said to be refused or not sent, whichever way its answer is lost', async () => {
  const provider = await openCrm();
  onTestFinished(provider.close);
  const expected: Record<string, 'done' | { outcome: Outcome; requestId: string | null; made: number }> = {
    done: 'done',
    'done, and never answers': { outcome: 'unknown', requestId: null, made: 1 },
    'done, and hangs up': { outcome: 'unknown', requestId: null, made: 1 },
    'done, and hangs up in its answer': { outcome: 'unknown', requestId: 'req_cut', made: 1 },
    'done, and fails after': { outcome: 'unknown', requestId: 'req_500', made: 1 },
    'done, and answers what nobody can read': { outcome: 'unknown', requestId: 'req_odd', made: 1 },
    'done, and sends elsewhere': { outcome: 'unknown', requestId: null, made: 1 },
    'hangs up with nothing done': { outcome: 'unknown', requestId: null, made: 0 },
    'says no': { outcome: 'refused', requestId: 'req_422', made: 0 },
    'says slow down': { outcome: 'refused', requestId: null, made: 0 },
  };
  for (const [end, result] of Object.entries(expected)) {
    provider.made.length = 0;
    const got = await outcomeOf(provider.create(end));
    expect([end, got === 'done' ? got : { ...got, made: provider.made.length }]).toEqual([end, result]);
  }

  // Given up on while the provider works on it, and before it was sent.
  provider.made.length = 0;
  expect(await outcomeOf(provider.create('done, and never answers', AbortSignal.timeout(100)))).toEqual({ outcome: 'unknown', requestId: null });
  expect(await outcomeOf(provider.create('done', AbortSignal.abort()))).toEqual({ outcome: 'not_sent', requestId: null });
  expect(provider.made).toHaveLength(1);
});

test('a write to a provider that is down was not sent', async () => {
  const provider = await openCrm();
  await provider.close();
  expect(await outcomeOf(provider.create('done'))).toEqual({ outcome: 'not_sent', requestId: null });
});

test('a write with a key is made once, though its answer was lost and it was sent again', async () => {
  const made = new Map<string, string>(), sent: string[] = [];
  const server = createServer((request, response) => {
    request.resume().on('end', () => {
      const key = String(request.headers['x-once']), known = made.get(key);
      sent.push(key);
      if (known === undefined) { made.set(key, `c${String(made.size + 1)}`); response.destroy(); return; }
      response.writeHead(201).end(JSON.stringify({ id: known }));
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  onTestFinished(() => new Promise<void>(resolve => { server.closeAllConnections(); server.close(() => { resolve(); }); }));
  const { port } = server.address() as AddressInfo;
  const api = client(crm, { token: 'k', fetch: async input => { const { url, method, headers } = input as Request; return loopbackFetch(`http://127.0.0.1:${String(port)}${new URL(url).pathname}`, { method, headers, body: await (input as Request).text() }); } });
  expect(await api.contacts.add({ name: 'Ana' }, { idempotencyKey: 'signup-1' })).toEqual({ id: 'c1' });
  // The app itself, later, after a restart.
  expect(await api.contacts.add({ name: 'Ana' }, { idempotencyKey: 'signup-1' })).toEqual({ id: 'c1' });
  await expect(api.contacts.add({ name: 'Ana' })).rejects.toMatchObject({ outcome: 'unknown' });
  expect([made.get('signup-1'), sent]).toEqual(['c1', ['signup-1', 'signup-1', 'signup-1', 'undefined']]);
});
