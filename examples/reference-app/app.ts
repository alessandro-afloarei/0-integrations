// The smallest Node app on the library's handler: the handler mounted at its base URL through a Node bridge, and the one
// route the library leaves to an app, calling an operation of a connection for the person who owns it.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { pipeline, Readable } from 'node:stream';
import type { ReadableStream as WebStream } from 'node:stream/web';
import { errorResponse, integrations, type IntegrationsConfig } from '0-integrations/handler';
import { readCappedBody } from '0-integrations/webhooks';

type Listener = (req: IncomingMessage, res: ServerResponse) => void;
/** Every record of a paged operation, as one list. */
async function every(records: AsyncIterable<unknown>): Promise<unknown[]> {
  const list: unknown[] = [];
  for await (const record of records) list.push(record);
  return list;
}
const refused = (status: number, error: string) => Response.json({ error }, { status, headers: { 'cache-control': 'no-store' } });

/** A Web handler as a Node request listener. The URL is the app's own origin with the request's path, never its `Host`,
 * and a target that would read as another authority (`//host`) is refused, 400; the body goes on as the stream it is, so
 * a webhook's bytes arrive as sent; the answer streams back, and a body left unread closes the connection, so an upload
 * past a cap stops. A thrown error goes to `onError`, the answer a bare 500. */
export function bridge(origin: string, handle: (request: Request) => Promise<Response>, onError: (error: unknown) => void): Listener {
  return (req, res) => void (async () => {
    if (/^[/\\]{2}/u.test(req.url ?? '')) { res.writeHead(400, { connection: 'close' }).end(); return; }
    const { pathname, search } = new URL(req.url ?? '/', origin); // an absolute target keeps its path alone
    const headers = Object.entries({ ...req.headers, 'content-type': req.headersDistinct['content-type']?.join(', ') }).flatMap(([name, value]) => (value === undefined ? [] : [[name, String(value)] as [string, string]]));
    const body = req.method === 'GET' || req.method === 'HEAD' ? null : Readable.toWeb(req) as ReadableStream<Uint8Array>;
    const response = await handle(new Request(origin + pathname + search, { method: req.method ?? 'GET', headers, body, duplex: 'half' }));
    res.writeHead(response.status, [...response.headers, ...req.complete ? [] : [['connection', 'close']]].flat());
    if (response.body === null) res.end();
    else pipeline(Readable.fromWeb(response.body as WebStream<Uint8Array>), res, error => { if (error) res.destroy(error); });
  })().catch((error: unknown) => {
    onError(error);
    if (res.headersSent) res.destroy();
    else res.writeHead(500, { connection: 'close' }).end();
  });
}

/** The handler at `config.baseUrl`, and `POST /calls/:provider/:connection/:operation` with a JSON body of the
 * operation's arguments, for the person signed in. `onError` hears what no route answers; the library's errors carry no
 * secret. */
export function referenceApp(config: IntegrationsConfig, onError: (error: unknown) => void = console.error): Listener {
  const app = integrations(config);
  const { origin } = new URL(config.baseUrl);
  const entries = new Map(config.entries.map(entry => [entry.id, entry]));

  async function call(request: Request, provider: string, connection: string, op: string): Promise<Response> {
    // It acts with a person's connection: only from the app's own page, as the handler's own changes are.
    if (request.headers.get('origin') !== origin) return refused(403, 'origin_refused');
    const owner = await config.user(request);
    if (!owner) return refused(401, 'unauthenticated');
    const entry = entries.get(provider);
    // A declared operation only: never the client's raw methods, which reach any path with the credential.
    const declared = entry && Object.hasOwn(entry.operations ?? {}, op) ? entry.operations?.[op] : undefined;
    if (!entry || !declared) return refused(404, 'operation_unknown');
    const api = await app.open(entry, connection, owner) as Record<string, unknown> | null;
    if (!api) return refused(404, 'connection_unknown');
    const raw = await readCappedBody(request, 1024 * 1024);
    if (raw === null) return refused(413, 'body_too_large');
    let args: unknown;
    try { args = JSON.parse(raw.length === 0 ? '{}' : Buffer.from(raw).toString('utf8')); } catch { args = null; }
    if (typeof args !== 'object' || args === null || Array.isArray(args)) return refused(400, 'invalid_json');
    const given = args as Record<string, unknown>;
    // A 'bytes' argument comes as its base64 text and goes on as a Blob of those bytes.
    for (const [name, { type }] of Object.entries(declared.params ?? {})) {
      if (type === 'bytes' && typeof given[name] === 'string') given[name] = new Blob([Buffer.from(given[name], 'base64')], { type: 'application/octet-stream' });
    }
    const method = op.split('.').reduce<unknown>((at, name) => (at as Record<string, unknown>)[name], api) as (args: unknown) => unknown;
    let result: unknown;
    try {
      // The operation's call alone: the store was read by `open`, above, so its errors are thrown, never answered.
      result = declared.paging === undefined ? await method(given) : await every(method(given) as AsyncIterable<unknown>);
    } catch (error) { return errorResponse(error); }
    if (declared.result !== 'bytes') return Response.json(result);
    const download = result as Response | null;
    if (download === null) return refused(404, 'not_found');
    // A body the platform decoded keeps the provider's length, which counts the encoded bytes: sent chunked instead.
    const length = (download.headers.get('content-encoding') ?? 'identity') === 'identity' ? download.headers.get('content-length') : null;
    return new Response(download.body, { headers: { 'content-type': download.headers.get('content-type') ?? 'application/octet-stream',
      ...length !== null && { 'content-length': length } } });
  }

  return bridge(origin, request => {
    const [, area, provider = '', connection = '', op = '', ...rest] = new URL(request.url).pathname.split('/');
    return area === 'calls' && request.method === 'POST' && rest.length === 0 ? call(request, provider, connection, op) : app.handler(request);
  }, onError);
}
