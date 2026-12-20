import { lookup, type LookupAddress, type LookupOptions } from 'node:dns';
import type { IncomingMessage } from 'node:http';
import { Agent, request as dial } from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { Readable, Transform, pipeline } from 'node:stream';
import type { ReadableStream as WebStream } from 'node:stream/web';
import { ProviderHttpError } from './errors.js';

// Never add `::ffff:0:0/96`: BlockList applies IPv4 rules to IPv4-mapped addresses automatically.
const BLOCKED = new BlockList();
for (const range of ['0.0.0.0/8', '10.0.0.0/8', '100.64.0.0/10', '127.0.0.0/8', '169.254.0.0/16', '172.16.0.0/12', '192.0.0.0/24',
  '192.0.2.0/24', '192.88.99.0/24', '192.168.0.0/16', '198.18.0.0/15', '198.51.100.0/24', '203.0.113.0/24', '224.0.0.0/3', '::/96',
  '64:ff9b::/96', '64:ff9b:1::/48', '100::/64', '2001::/32', '2001:db8::/32', '2002::/16', 'fc00::/7', 'fe80::/10', 'fec0::/10', 'ff00::/8']) {
  const [network = '', prefix] = range.split('/');
  BLOCKED.addSubnet(network, Number(prefix), isIP(network) === 4 ? 'ipv4' : 'ipv6');
}

function blockedAddress(ip: string): boolean {
  const family = isIP(ip);
  return family === 0 || BLOCKED.check(ip, family === 4 ? 'ipv4' : 'ipv6');
}

export function blockedHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/gu, '');
  return isIP(host) !== 0 && blockedAddress(host);
}

const refusals = new WeakSet<object>();
export const refusal = () => { const error = new ProviderHttpError('request_failed', null, 'address_blocked'); refusals.add(error); return error; };
export const refused = (value: unknown) => refusals.has(value as object);
const agent = new Agent({ keepAlive: true });

function bodyOf(incoming: IncomingMessage, signal: AbortSignal, letGo: () => void): ReadableStream<Uint8Array> {
  const chunks = incoming[Symbol.asyncIterator]() as AsyncIterator<Uint8Array, undefined>;
  return new ReadableStream({
    async pull(controller) {
      try {
        const { done, value } = await chunks.next();
        if (!done) { controller.enqueue(value); return; }
        controller.close();
        letGo();
      } catch (error) {
        letGo();
        throw signal.aborted ? signal.reason as Error : new TypeError('terminated', { cause: error });
      }
    },
    cancel: letGo,
  }, { highWaterMark: 0 });
}

function exactly(length: number): Transform {
  let passed = 0;
  return new Transform({
    transform(chunk: Buffer, _encoding, done) {
      passed += chunk.length;
      done(passed > length ? new TypeError('body_length_mismatch') : null, chunk);
    },
    flush(done) { done(passed === length ? null : new TypeError('body_length_mismatch')); },
  });
}

function guardedLookup(host: string, options: LookupOptions,
  callback: (error: Error | null, address?: string | LookupAddress[], family?: number) => void): void {
  lookup(host, { ...options, all: true }, (error, addresses) => {
    if (error) { callback(error); return; }
    const [first] = addresses;
    if (first === undefined || addresses.some(({ address }) => blockedAddress(address))) callback(refusal());
    else if (options.all === true) callback(null, addresses);
    else callback(null, first.address, first.family);
  });
}

export const guardedFetch: typeof fetch = async (input, init) => {
  const request = new Request(input, init);
  const failEarly = (error: unknown): never => { void request.body?.cancel().catch(() => undefined); throw error; };
  if (request.signal.aborted) failEarly(request.signal.reason);
  const url = new URL(request.url);
  if (url.protocol !== 'https:' || blockedHost(url.hostname)) failEarly(refusal());
  const rawLength = request.headers.get('content-length')?.trim() ?? null;
  const contentLength = rawLength !== null && /^\d+$/u.test(rawLength) ? Number(rawLength) : null;
  if (rawLength !== null && (contentLength === null || !Number.isSafeInteger(contentLength))) failEarly(new TypeError('body_length_mismatch'));
  const streamed = request.body !== null && contentLength !== null ? { body: request.body, length: contentLength } : null;
  const body = request.body === null || streamed !== null ? undefined : Buffer.from(await request.arrayBuffer());
  request.headers.set('accept-encoding', 'identity');
  return new Promise<Response>((resolve, reject) => {
    const outgoing = dial(url, { method: request.method, headers: Object.fromEntries(request.headers), signal: request.signal,
      agent, lookup: guardedLookup as LookupFunction });
    const uploaded = streamed === null ? Promise.resolve() : new Promise<void>((sent, failed) => {
      pipeline(Readable.fromWeb(streamed.body as WebStream<Uint8Array>), exactly(streamed.length), outgoing,
        error => { if (error) { outgoing.destroy(error); failed(error); } else sent(); });
    });
    uploaded.catch(() => undefined);
    outgoing.on('socket', socket => {
      const check = () => { if (blockedAddress(socket.remoteAddress ?? '')) outgoing.destroy(refusal()); };
      if (socket.connecting) socket.prependOnceListener('connect', check); else check();
    });
    const fail = (error: unknown) => {
      reject(request.signal.aborted ? request.signal.reason as Error
        : error instanceof ProviderHttpError ? error : new TypeError('fetch failed', { cause: error }));
    };
    outgoing.on('error', fail);
    outgoing.on('response', incoming => {
      const headers = new Headers();
      for (let at = 0; at < incoming.rawHeaders.length; at += 2) headers.append(incoming.rawHeaders[at] ?? '', incoming.rawHeaders[at + 1] ?? '');
      const status = incoming.statusCode ?? 0;
      const empty = request.method === 'HEAD' || [204, 205, 304].includes(status);
      if (empty) incoming.resume();
      const letGo = () => { incoming.destroy(); if (!outgoing.writableFinished) outgoing.destroy(); };
      let response: Response;
      try { response = new Response(empty ? null : bodyOf(incoming, request.signal, letGo), { status, headers }); }
      catch (error) { letGo(); reject(new TypeError('fetch failed', { cause: error })); return; }
      if (status < 200 || status > 299) resolve(response);
      else uploaded.then(() => { resolve(response); }, (error: unknown) => { letGo(); fail(error); });
    });
    if (streamed === null) outgoing.end(body);
  });
};
