import { lookup, type LookupAddress, type LookupOptions } from 'node:dns';
import type { IncomingMessage } from 'node:http';
import { Agent, request as dial } from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { Readable, Transform, pipeline } from 'node:stream';
import type { ReadableStream as WebStream } from 'node:stream/web';
import { ProviderHttpError } from './errors.js';

/** Addresses a typed host may never reach: unspecified, private, shared, loopback, link-local (the cloud metadata
 * address), documentation, relay, benchmarking, multicast and reserved ranges, and their IPv6 counterparts. Never add
 * `::ffff:0:0/96`: BlockList applies the IPv4 rules to IPv4-mapped addresses itself, and that IPv6 rule would match
 * every IPv4 address, refusing the whole internet. */
const BLOCKED = new BlockList();
for (const range of ['0.0.0.0/8', '10.0.0.0/8', '100.64.0.0/10', '127.0.0.0/8', '169.254.0.0/16', '172.16.0.0/12', '192.0.0.0/24',
  '192.0.2.0/24', '192.88.99.0/24', '192.168.0.0/16', '198.18.0.0/15', '198.51.100.0/24', '203.0.113.0/24', '224.0.0.0/3', '::/96',
  '64:ff9b::/96', '64:ff9b:1::/48', '100::/64', '2001::/32', '2001:db8::/32', '2002::/16', 'fc00::/7', 'fe80::/10', 'fec0::/10', 'ff00::/8']) {
  const [network = '', prefix] = range.split('/');
  BLOCKED.addSubnet(network, Number(prefix), isIP(network) === 4 ? 'ipv4' : 'ipv6');
}

/** Whether an address is one an entry's typed host may never reach; anything that is not an IP is blocked. */
export function blockedAddress(ip: string): boolean {
  const family = isIP(ip);
  return family === 0 || BLOCKED.check(ip, family === 4 ? 'ipv4' : 'ipv6');
}

/** Whether a URL's host is an address literal (brackets stripped) that is blocked; a name is checked when it resolves. */
export function blockedHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/gu, '');
  return isIP(host) !== 0 && blockedAddress(host);
}

/** The guard's own refusals, known by identity alone: an error with the same code that anything else made is none. */
const refusals = new WeakSet<object>();
/** The one refusal for an address the guard blocks: `request_failed`, detail `address_blocked`, never retried. */
export const refusal = () => {
  const error = new ProviderHttpError('request_failed', null, 'address_blocked');
  refusals.add(Object.freeze(error));
  return error;
};
/** Whether a value is one of the guard's refusals, asked of the set alone: none of the value's own code runs. */
export const refused = (value: unknown) => refusals.has(value as object);
/** The guard's own sockets: the global agent may follow `HTTPS_PROXY` (`NODE_USE_ENV_PROXY`), dialling past the lookup. */
const agent = new Agent({ keepAlive: true });

/** An answer's body as fetch streams it: a connection lost midway is `TypeError('terminated')`, an abort its reason. A
 * cancel lets go of the exchange at once, as fetch's does (an async iterator's own return would wait for a read pending
 * on a stalled connection, which would stay open), and so does the body's end: a cancel after it reaches no source. */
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
        throw signal.aborted ? signal.reason as Error : new TypeError('terminated', { cause: error });
      }
    },
    cancel: letGo,
  }, { highWaterMark: 0 });
}

/** A body's bytes passed on only up to its stated length, and failing short of it: a surplus written to a kept socket
 * would be read as another request, and Node's own check throws where no stream sees it. */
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

/** `dns.lookup` that answers only when every resolved address is allowed: the lookup `guardedFetch` dials with. */
export function guardedLookup(host: string, options: LookupOptions,
  callback: (error: Error | null, address?: string | LookupAddress[], family?: number) => void): void {
  lookup(host, { ...options, all: true }, (error, addresses) => {
    if (error) { callback(error); return; }
    const [first] = addresses;
    if (first === undefined || addresses.some(({ address }) => blockedAddress(address))) callback(refusal());
    else if (options.all === true) callback(null, addresses);
    else callback(null, first.address, first.family);
  });
}

/** A fetch over node:https that refuses, before any request byte is written, every blocked address it would dial. It
 * answers a redirect as `redirect: 'manual'` does, never following it, and streams the answer's body. */
export const guardedFetch: typeof fetch = async (input, init) => {
  const request = new Request(input, init);
  request.signal.throwIfAborted();
  const url = new URL(request.url);
  if (url.protocol !== 'https:' || blockedHost(url.hostname)) throw refusal();
  // A body of a stated length (a file's, which the engine sizes) streams as it is read; any other is read first.
  const streamed = request.body !== null && request.headers.has('content-length') ? request.body : null;
  const body = request.body === null || streamed !== null ? undefined : Buffer.from(await request.arrayBuffer());
  request.headers.set('accept-encoding', 'identity'); // this copy's: no compression is decoded, so none is accepted
  return new Promise<Response>((resolve, reject) => {
    const outgoing = dial(url, { method: request.method, headers: Object.fromEntries(request.headers), signal: request.signal,
      agent, lookup: guardedLookup as LookupFunction });
    // A body of a stated length: a 2xx is answered only once all of it was sent and its count matched, so a server that
    // accepts before the end never hides a length that differs (the call fails as fetch would); any other status is
    // answered as it arrives, whatever became of the upload, since the server refused it (a 401 is renewed on).
    const uploaded = streamed === null ? Promise.resolve() : new Promise<void>((sent, failed) => {
      pipeline(Readable.fromWeb(streamed as WebStream<Uint8Array>), exactly(Number(request.headers.get('content-length'))), outgoing,
        error => { if (error) { outgoing.destroy(error); failed(error); } else sent(); });
    });
    uploaded.catch(() => undefined);
    // A reused socket is checked again; a new one as it connects, before TLS or the request writes anything.
    outgoing.on('socket', socket => {
      const check = () => { if (blockedAddress(socket.remoteAddress ?? '')) outgoing.destroy(refusal()); };
      if (socket.connecting) socket.prependOnceListener('connect', check); else check();
    });
    // As fetch does: an abort rejects with the signal's reason, a refusal as it is, anything else as `fetch failed`.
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
      // Letting go of the exchange, the one way a cancel, the body's end and a failure each take: the answer, and the
      // request while its upload is unfinished. An answer destroyed once it has all arrived leaves its socket to that
      // request, and Node writes no more of an upload once a whole answer has arrived, so the socket would stay open.
      // Destroying the request closes the socket and ends the upload's pipeline, which cancels its source.
      const letGo = () => {
        incoming.destroy();
        if (!outgoing.writableFinished) outgoing.destroy();
      };
      let response: Response;
      try {
        response = new Response(empty ? null : bodyOf(incoming, request.signal, letGo), { status, headers });
      } catch (error) {
        letGo();
        reject(new TypeError('fetch failed', { cause: error }));
        return;
      }
      if (status < 200 || status > 299) resolve(response);
      else uploaded.then(() => { resolve(response); }, (error: unknown) => { letGo(); fail(error); });
    });
    if (streamed === null) outgoing.end(body);
  });
};
