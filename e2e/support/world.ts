import { once } from 'node:events';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Readable } from 'node:stream';
import { respondFrom, type RecordedCall, type Route } from '0-integrations/testing';

type Raw = (request: IncomingMessage, response: ServerResponse) => void;
export type World = {
  fetch: typeof fetch;
  serve(routes: readonly Route[]): void;
  seen: RecordedCall[];
  script(match: (call: RecordedCall) => boolean, ...answers: Raw[]): void;
  close(): Promise<void>;
};

export function loopbackFetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const request = new Request(input, init);
  const { hostname, origin } = new URL(request.url);
  if (hostname !== '127.0.0.1' && hostname !== 'localhost') return Promise.reject(new Error(`suite: ${origin} is not loopback; nothing sent`));
  return globalThis.fetch(request, { redirect: 'manual' });
}

// The one way out of loopback, for a case that reads a real account: only the host it names, no redirect followed.
export function realFetch(host: RegExp): typeof fetch {
  return (input, init) => {
    const request = new Request(input, init);
    const { hostname, origin } = new URL(request.url);
    return host.test(hostname) ? globalThis.fetch(request, { redirect: 'manual' }) : Promise.reject(new Error(`suite: ${origin} is not this case's host; nothing sent`));
  };
}

const HOP = new Set(['host', 'connection', 'keep-alive', 'content-length', 'transfer-encoding', 'x-world-origin']);

export async function openWorld(): Promise<World & { origin: string }> {
  let routes: readonly Route[] = [];
  const seen: RecordedCall[] = [];
  const scripts: [match: (call: RecordedCall) => boolean, answers: Raw[]][] = [];
  const server = createServer((req, res) => void (async () => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const origin = req.headers['x-world-origin'];
    if (typeof origin !== 'string') { res.writeHead(400).end(); return; }
    const headers = Object.entries(req.headers).filter(([name]) => !HOP.has(name)).map(([name, value]) => [name, String(value)] as [string, string]);
    const method = req.method ?? 'GET';
    const body = Buffer.concat(chunks);
    const request = new Request(origin + (req.url ?? ''), { method, headers, ...(['GET', 'HEAD'].includes(method) ? {} : { body }) });
    const call = { method, url: request.url, headers: Object.fromEntries(request.headers), body: body.toString('utf8'), bytes: new Uint8Array(body) };
    seen.push(call);
    const raw = scripts.find(([match, answers]) => answers.length > 0 && match(call))?.[1].shift();
    if (raw) { raw(req, res); return; }
    const answer = await respondFrom(routes)(request) ?? Response.json({ error: 'world_no_route' }, { status: 404 });
    res.writeHead(answer.status, [...answer.headers].flat());
    if (answer.body) Readable.fromWeb(answer.body).pipe(res);
    else res.end();
  })().catch((error: unknown) => {
    console.error('world: a route threw', error);
    res.destroy(error as Error);
  }));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const at = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
  return {
    origin: at,
    seen,
    serve(given) { routes = given; },
    script(match, ...answers) { scripts.push([match, answers]); },
    async fetch(input, init) {
      const request = new Request(input, init);
      const url = new URL(request.url);
      const loopback = url.hostname === '127.0.0.1' || url.hostname === 'localhost';
      const stated = request.body !== null && request.headers.has('content-length');
      const body = ['GET', 'HEAD'].includes(request.method) || stated ? undefined : await request.arrayBuffer();
      const answer = await (loopback ? loopbackFetch(input, init)
        : globalThis.fetch(at + url.pathname + url.search, { method: request.method, headers: [...request.headers, ['x-world-origin', url.origin]],
          redirect: 'manual', signal: request.signal, ...(stated ? { body: request.body, duplex: 'half' } : body ? { body } : {}) }));
      const location = answer.headers.get('location');
      if (request.redirect !== 'manual' && answer.status >= 300 && answer.status < 400 && location !== null) {
        throw new Error(`world: a redirect to ${location} was asked to be followed; follow it by hand`);
      }
      return answer;
    },
    close() {
      server.closeAllConnections();
      return new Promise(resolve => { server.close(() => { resolve(); }); });
    },
  };
}
