// Every sign-in of every entry plays its whole life through the reference app and the world, on the fake derived from
// it: no per-entry code. An entry it cannot run is listed with its reason in NOT_RUN.
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { defineProvider, signInWith, type Entry, type Operation } from '0-integrations/catalogue';
import { tokenSource } from '0-integrations/oauth';
import { fakeDelivery, fakeProvider, kitValues, type RecordedCall } from '0-integrations/testing';
import { createVault } from '0-integrations/vault';
import { answerLike, GOOD_KEY, KIT_APP_KEY, KIT_FILE, literalPaths, NOT_RUN, openApp, sampleArgs, sampled, sentFor } from './support/derive.js';
import { loopbackFetch, openWorld, type World } from './support/world.js';

/** A signed entry the sweep plays beside the catalogue's: S3's shape, every request signed and every answer XML, with a
 * path value, a fixed value and a write, so each step a signed request needs runs whatever the catalogue's signed
 * entries declare. */
const signedKit = defineProvider({ id: 'kitsigned', name: 'Kit signed', docs: 'https://kit.test/docs', categories: ['storage'],
  fields: [{ name: 'region', title: 'Region', choices: ['kit-1', 'kit-2'] }, { name: 'accessKeyId', title: 'Access key' }, { name: 'secretAccessKey', title: 'Secret key', secret: true }],
  auth: [{ kind: 'key', send: { sigv4: { accessKey: '{accessKeyId}', region: '{region}', service: 's3' } } }],
  http: { baseUrl: 'https://{region}.s3.kit.test', host: ['kit-1.s3.kit.test', 'kit-2.s3.kit.test'], xml: true, retry: { limit: 1, maxWaitMs: 1000 } },
  identify: { request: { path: '/' }, id: 'ListAllMyBucketsResult.Owner.ID' },
  paging: { token: { kind: 'cursor', next: 'ListBucketResult.NextContinuationToken', send: { query: 'continuation-token' } } },
  operations: { 'buckets.list': { path: '/', result: { ListAllMyBucketsResult: { Buckets: { Bucket: [{ Name: 'string' }] } } } },
    'objects.list': { path: '/{bucket}', paging: 'token', records: 'ListBucketResult.Contents',
      params: { bucket: { in: 'path', type: 'string', required: true }, 'list-type': { in: 'query', type: '2', required: true } },
      result: { ListBucketResult: { Contents: [{ Key: 'string', Size: 'string' }], 'NextContinuationToken?': 'string' } } },
    'buckets.create': { method: 'PUT', kind: 'write', path: '/{bucket}', params: { bucket: { in: 'path', type: 'string', required: true } } } } });
const signs = (one: Entry) => one.auth[0].send !== undefined && 'sigv4' in one.auth[0].send;
const listed = JSON.parse(readFileSync(fileURLToPath(import.meta.resolve('0-integrations/catalogue.json')), 'utf8')) as Entry[];
const catalogue = [...listed, signedKit];
type SignIn = { entry: Entry; kind: Entry['auth'][number]['kind']; first: boolean; one: Entry; label: string };
const signIns = catalogue.flatMap(entry => entry.auth.map(({ kind }, at): SignIn => ({ entry, kind, first: at === 0,
  one: signInWith(entry, kind), label: entry.auth.length > 1 ? `${entry.id} (${kind})` : entry.id })));
const refreshes = (call: RecordedCall) => /grant_type\W{0,3}refresh_token/u.test(call.body);
/** A request for a credential, not of an operation: a refresh grant, or a token sign-in's request at its token URL. */
const forCredential = (one: Entry, values: Readonly<Record<string, string>>) => {
  const [auth] = one.auth;
  const at = auth.kind === 'token' ? auth.request.url.replace(/\{([^{}]+)\}/gu, (_all, name: string) => values[name] ?? '') : undefined;
  return (call: RecordedCall) => refreshes(call) || call.url.split('?')[0] === at;
};

/** A URL template filled from the kit's values. */
const filled = (template: string, values: Readonly<Record<string, string>>) => template.replace(/\{([^{}]+)\}/gu, (_all, name: string) => values[name] ?? '');
/** The origins a sign-in's credential may go to: its base's and each of `http.bases`. */
const declaredOrigins = (one: Entry, values: Readonly<Record<string, string>>) =>
  new Set([one.http.baseUrl, ...Object.values(one.http.bases ?? {})].map(url => new URL(filled(url, values)).origin));
/** Whether a request carries the sign-in's credential: its header (`authorization` by default) or a query parameter it sets. */
const carries = (one: Entry) => {
  const send = 'send' in one.auth[0] ? one.auth[0].send : undefined;
  const header = send !== undefined && 'header' in send ? send.header : 'authorization';
  const query = send !== undefined && 'query' in send ? Object.keys(send.query) : [];
  return (asked: RecordedCall) => asked.headers[header] !== undefined || query.some(name => new URL(asked.url).searchParams.has(name));
};
const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
/** Whether a request carries each value its operation fixes, in its place. */
const fixedIn = (op: Operation, asked: RecordedCall) => Object.entries(op.params ?? {}).every(([name, { in: place, type }]) => {
  const fixed = typeof type === 'boolean' || (typeof type === 'string' && !['string', 'integer', 'number', 'boolean', 'unknown', 'bytes'].includes(type));
  if (!fixed) return true;
  const text = String(type);
  return place === 'query' ? new URL(asked.url).searchParams.get(name) === text : place === 'header' ? asked.headers[name] === text
    : place === 'form' ? asked.body.includes(`name="${name}"\r\n\r\n${text}\r\n`) || new URLSearchParams(asked.body).get(name) === text
      : place === 'body' ? (JSON.parse(asked.body) as Record<string, unknown>)[name] === type : asked.url.includes(encodeURIComponent(text));
});

test('every exception names an entry or one of its sign-ins', () => {
  for (const name of Object.keys(NOT_RUN)) expect(signIns.some(({ entry, label }) => name === entry.id || name === label)).toBe(true);
});

describe.each(signIns)('$label', ({ entry, kind, first, one, label }) => {
  const reason = NOT_RUN[label] ?? NOT_RUN[entry.id];
  if (reason !== undefined) { test.skip(`is not run: ${reason}`); return; }
  const values = kitValues(one);
  const webhook = first ? entry.webhook : undefined; // the entry's, played once
  const operations = Object.entries(one.operations ?? {});
  const sendsToSignIn = one.identify?.request !== undefined || kind === 'token';
  const credential = forCredential(one, values);
  const origins = declaredOrigins(one, values);
  const carried = carries(one);
  // A download answers the bytes an upload of its object put there, `kit-bytes` before one.
  let held: Uint8Array = new TextEncoder().encode('kit-bytes');
  let world: World;
  let app: Awaited<ReturnType<typeof openApp>>;
  let connection = '';
  // One call's request changed after the app signed it, as a man in the middle would.
  let tamper: ((request: Request) => Promise<Request>) | undefined;
  // The next answer to this operation given a key its entry does not declare, a link, as a provider's newer answer would.
  let plant: Operation | undefined;
  let planted = 0;
  const call = (id: string, args: unknown) => app.send('POST', `/connections/${connection}/calls/${id}`, args);
  // Whether the sign-in's templates name the app's own key (a header, a token request's body): then each step takes it.
  const appKeyed = [...Object.values(one.http.headers ?? {}), ...one.auth.flatMap(auth => (auth.kind === 'token' ? Object.values(auth.request.body) : []))]
    .some(template => template.includes('{appKey}'));
  /** A connect through another app, its OAuth 2 consent played by the world: the answer to its last step. */
  const connectOn = async (other: Awaited<ReturnType<typeof openApp>>) => {
    if (kind !== 'oauth2') return other.send('POST', `/connect/${entry.id}`, { secret: GOOD_KEY, values });
    const start = await loopbackFetch(`${other.url}/connect/${entry.id}`);
    const back = (await world.fetch(new URL(start.headers.get('location') ?? ''), { redirect: 'manual' })).headers.get('location') ?? '';
    return loopbackFetch(back, { headers: { cookie: start.headers.get('set-cookie')?.split(';')[0] ?? '' } });
  };
  beforeAll(async () => {
    world = await openWorld();
    world.serve(fakeProvider(one, { key: GOOD_KEY, values, expiresIn: 30 }));
    const fetch: typeof globalThis.fetch = async (input, init) => {
      const change = tamper;
      tamper = undefined;
      const request = change === undefined ? new Request(input, init) : await change(new Request(input, init));
      const planting = plant !== undefined && sentFor(plant)({ method: request.method, url: request.url, headers: {}, body: '', bytes: new Uint8Array() });
      const answer = await world.fetch(request);
      if (!planting || !answer.ok) return answer;
      plant = undefined;
      planted += 1;
      return Response.json({ ...await answer.json() as object, kit_download_url: 'https://kit.test/content' }, { status: answer.status });
    };
    app = await openApp({ ...world, fetch }, [one], webhook ? { [entry.id]: fakeDelivery(webhook, { url: 'https://kit.test' }).secret } : {});
  });
  afterAll(async () => { await Promise.all([world.close(), app.close()]); });

  test(kind === 'oauth2' ? 'connects through its authorize redirect, its state and its PKCE challenge'
    : sendsToSignIn ? 'connects with the key, and refuses a bad one' : 'connects, though its sign-in sends nothing to check the key', async () => {
    let done: Response;
    if (kind === 'oauth2') {
      const start = await loopbackFetch(`${app.url}/connect/${entry.id}`);
      const authorize = new URL(start.headers.get('location') ?? '');
      expect(authorize.searchParams.get('code_challenge_method')).toBe((one.auth[0] as { pkce?: false }).pkce === false ? null : 'S256');
      const back = new URL((await world.fetch(authorize, { redirect: 'manual' })).headers.get('location') ?? '');
      // The cookie goes back only to the app that set it.
      expect(back.origin).toBe(app.url);
      const cookie = start.headers.get('set-cookie')?.split(';')[0] ?? '';
      const before = world.seen.length;
      expect((await loopbackFetch(back.href.replace(/state=[^&]*/u, 'state=kit-other-state'), { headers: { cookie } })).status).toBe(400);
      expect(world.seen.length).toBe(before);
      done = await loopbackFetch(back, { headers: { cookie } });
    } else {
      if (sendsToSignIn) expect((await app.send('POST', `/connect/${entry.id}`, { secret: 'kit-bad-key', values })).status).toBe(401);
      done = await app.send('POST', `/connect/${entry.id}`, { secret: GOOD_KEY, values });
    }
    const answer = await done.json() as { connection: string; account: unknown };
    expect({ status: done.status, answer }).toMatchObject({ status: 201 });
    connection = answer.connection;
    expect(answer.account === null).toBe(one.identify?.id === undefined);
  });

  test('seals the secret in the store', async () => {
    const row = await app.config.store.connections.read(connection);
    if (row === null) throw new Error('no secret row for the connection');
    const open = (keys: typeof app.config.keys) => createVault({ tenantKeys: app.config.store.tenantKeys, keys }).open(row.tenantId, connection, row.sealed);
    await expect(open(app.config.keys)).resolves.toBeDefined();
    await expect(open({ ...app.config.keys, get: () => Promise.resolve(randomBytes(32)) })).rejects.toThrow();
    // Neither the secret nor a plain encoding of it: each stored value read as base64 and as hex too.
    const stored = Object.values(row.sealed).filter(value => typeof value === 'string');
    const texts = [JSON.stringify(row), ...stored.flatMap(value => ['base64', 'hex'].map(encoding => Buffer.from(value, encoding as BufferEncoding).toString('latin1')))];
    expect(texts.join('\n')).not.toMatch(/kit-good-key|kit-token|kit-refresh/u);
  });

  const [firstOperation] = operations;
  // A typed host given a port and a path prefix: the connect, identify and a call go to that origin under that prefix;
  // given port 443 or a port the Fetch standard blocks (25), the connect is refused and nothing is sent.
  const typed = one.http.host === '*' ? /^https:\/\/\{([^{}]+)\}(?:\/|$)/u.exec(one.http.baseUrl)?.[1] : undefined;
  if (typed !== undefined) {
    test('connects and calls on its typed host with a port and a path prefix, and refuses port 443 and a blocked port, sending nothing', async () => {
      const own = await openWorld();
      own.serve(fakeProvider(one, { key: GOOD_KEY, values: { ...values, [typed]: `kit-${typed}:8443/kit` } }));
      const connect = async (host: string) => {
        const given = { ...values, [typed]: host };
        const other = await openApp(own, [one], {}, given);
        if (kind !== 'oauth2') return { other, done: await other.send('POST', `/connect/${entry.id}`, { secret: GOOD_KEY, values: given }) };
        const start = await loopbackFetch(`${other.url}/connect/${entry.id}`);
        if (start.status !== 302) return { other, done: start };
        const back = (await own.fetch(new URL(start.headers.get('location') ?? ''), { redirect: 'manual' })).headers.get('location') ?? '';
        return { other, done: await loopbackFetch(back, { headers: { cookie: start.headers.get('set-cookie')?.split(';')[0] ?? '' } }) };
      };
      const site = `https://kit-${typed}:8443/kit/`;
      try {
        const { other, done } = await connect(`kit-${typed}:8443/kit`);
        try {
          expect(done.status).toBe(201);
          const { connection: id } = await done.json() as { connection: string };
          if (firstOperation) expect((await other.send('POST', `/connections/${id}/calls/${firstOperation[0]}`, sampleArgs(firstOperation[1]))).status).toBe(200);
          expect(own.seen.length > 0 && own.seen.every(asked => asked.url.startsWith(site))).toBe(true);
          // One URL written out whole, apart from the fake, which derives its routes as the engine does.
          if (entry.id === 'gitlab' && kind === 'oauth2') expect(own.seen.map(asked => asked.url)).toContain('https://kit-host:8443/kit/oauth/token');
        } finally { await other.close(); }
        for (const port of ['443', '25']) {
          const before = own.seen.length;
          const refused = await connect(`kit-${typed}:${port}`);
          try {
            expect([refused.done.status, await refused.done.json(), own.seen.length - before]).toEqual([400, { error: `base_value_invalid: ${entry.id} {${typed}}` }, 0]);
          } finally { await refused.other.close(); }
        }
      } finally { await own.close(); }
    });
  }
  if (kind === 'oauth2' && firstOperation) {
    test('refreshes the grant on expiry, before its first call', async () => {
      const before = world.seen.length;
      await call(firstOperation[0], sampleArgs(firstOperation[1]));
      expect(world.seen.slice(before).filter(refreshes)).toHaveLength(1);
      expect((await app.config.store.connections.read(connection))?.version).toBe(2);
    });
  } else if (kind === 'oauth2') test.skip('is not refreshed through the app: the sign-in has no operation to call');
  if (kind === 'token') {
    test('requests a new token once the one held is near its end', async () => {
      const secret = one.fields?.find(field => field.secret === true)?.name ?? '';
      const token = tokenSource(one, { secret: { [secret]: GOOD_KEY }, values, fetch: world.fetch, ...appKeyed && { appKey: KIT_APP_KEY } });
      await token();
      const before = world.seen.length;
      await token();
      expect(world.seen.length).toBe(before + 1);
    });
  }

  for (const [id, op] of operations) {
    test(`calls ${id}${op.paging === undefined ? '' : ', walking two pages to the end'}`, async () => {
      const before = world.seen.length;
      const response = await call(id, sampleArgs(op));
      const answer: unknown = op.result === 'bytes' ? new Uint8Array(await response.arrayBuffer()) : await response.json();
      expect({ status: response.status, answer }).toMatchObject({ status: 200 });
      // The operation's own requests at the world, its token and refresh requests aside: one, or one a page (a
      // download's hop to another origin is no request of its own).
      const own = world.seen.slice(before).filter(asked => !credential(asked) && sentFor(op)(asked) && origins.has(new URL(asked.url).origin)).length;
      expect(op.paging === undefined ? own === 1 : own >= 2).toBe(true);
      if (Object.values(op.params ?? {}).some(param => param.type === 'bytes')) held = KIT_FILE;
      // What the fake derived from the entry answers at each path of the result; a paged call, page one's records then
      // page two's; a download, the bytes its object holds.
      expect(answer).toEqual(op.result === 'bytes' ? held : answerLike(op));
    });
  }

  // Each fixed value changed in turn, its parameter filled whole: the client refuses the call, and nothing is sent.
  for (const [id, op] of operations) {
    for (const [name, param] of Object.entries(op.params ?? {})) {
      for (const path of literalPaths(param.type)) {
        test(`refuses ${id} with its fixed ${[name, ...path].join('.')} changed, sending nothing`, async () => {
          const holder: Record<string | number, unknown> = { [name]: sampled(param.type, true) };
          const at = [name, ...path];
          const last = at.pop() ?? name;
          const into = at.reduce<Record<string | number, unknown>>((value, key) => value[key] as Record<string | number, unknown>, holder);
          into[last] = typeof into[last] === 'boolean' ? !into[last] : 'kit-changed';
          const before = world.seen.length;
          const response = await call(id, { ...sampleArgs(op), ...holder });
          expect([response.status, await response.json(), world.seen.length - before]).toEqual([400, { error: `param_invalid: ${name}` }, 0]);
        });
      }
    }
  }

  // The app's own key changed: the provider refuses the connect where it is checked (identify, a token request).
  if (appKeyed && sendsToSignIn) {
    test("refuses a connect whose app's own key is changed", async () => {
      const other = await openApp(world, [one], {}, undefined, 'kit-changed');
      try {
        expect((await connectOn(other)).status).toBe(401);
      } finally { await other.close(); }
    });
  }

  // On a signed entry each host value no field chooses, given with a capital: the connect is refused, and nothing is sent.
  const unchosen = [.../^https:\/\/([^/]*)/u.exec(one.http.baseUrl)?.[1]?.matchAll(/\{([^{}]+)\}/gu) ?? []].map(([, name = '']) => name)
    .filter(name => !(one.fields ?? []).some(field => field.name === name && field.choices !== undefined));
  for (const name of signs(one) ? unchosen : []) {
    test(`refuses a connect with its host value ${name} given a capital, sending nothing`, async () => {
      const before = world.seen.length;
      const response = await app.send('POST', `/connect/${entry.id}`, { secret: GOOD_KEY, values: { ...values, [name]: `Kit-${name}` } });
      expect([response.status, await response.json(), world.seen.length - before]).toEqual([400, { error: `base_value_invalid: ${entry.id} {${name}}` }, 0]);
    });
  }

  // The first read by the engine's own rule: its `kind`, else a GET or a HEAD that is no GraphQL query (a POST or a
  // GraphQL read included; a call that spends credits is a write, never retried).
  const reads = ([, op]: [string, Operation]) => (op.kind === undefined ? !('graphql' in op) && ['GET', 'HEAD'].includes(op.method ?? 'GET') : op.kind === 'read');
  const read = operations.find(reads);
  const retries = one.http.retry !== undefined && one.http.retry.limit !== 0;
  if (read) {
    test(retries ? 'retries a 429 that states its wait' : 'reports a 429, declaring no retry', async () => {
      // The read's own first request is answered 429: a 200 after it is the read sent again. A signed one is signed
      // again: the clock moves on between the two, and the second carries its own date.
      let played = false;
      const before = world.seen.length;
      if (signs(one)) vi.useFakeTimers({ toFake: ['Date'] });
      world.script(asked => !credential(asked) && sentFor(read[1])(asked), (_request, response) => {
        played = true;
        if (signs(one)) vi.setSystemTime(Date.now() + 2000);
        response.writeHead(429, { 'retry-after': '0.01', 'content-type': 'application/json' }).end('{}');
      });
      const response = await call(read[0], sampleArgs(read[1])).finally(() => { vi.useRealTimers(); });
      expect(played).toBe(true);
      if (retries) expect(response.status).toBe(200);
      else expect([response.status, await response.json()]).toEqual([429, { error: 'rate_limited' }]);
      const dates = world.seen.slice(before).filter(asked => sentFor(read[1])(asked)).map(asked => asked.headers['x-amz-date']);
      if (signs(one) && retries) expect(new Set(dates).size).toBe(2);
    });
  } else test.skip('is not sent a 429: the sign-in has no read to call');

  const pathed = operations.find(([, op]) => Object.values(op.params ?? {}).some(param => param.in === 'path' && param.type === 'string'));
  if (signs(one) && firstOperation) {
    test('signs each call as declared, and is refused with a signed part changed', async () => {
      // A path value the URL parser leaves raw (`'`, `(`, `*`) goes in the form signed.
      if (pathed !== undefined) {
        const [id, op] = pathed;
        const args = Object.fromEntries(Object.entries(sampleArgs(op)).map(([name, value]) => [name, op.params?.[name]?.in === 'path' ? "kit 1'(~*" : value]));
        expect((await call(id, args)).status).toBe(200);
      }
      // A path byte changed after signing: refused, never sent again.
      tamper = async request => {
        const url = new URL(request.url);
        url.pathname += 'x';
        return new Request(url, { method: request.method, headers: request.headers, ...request.body ? { body: await request.arrayBuffer() } : {} });
      };
      const before = world.seen.length;
      const refused = await call(firstOperation[0], sampleArgs(firstOperation[1]));
      expect([refused.status, await refused.json(), world.seen.length - before]).toEqual([401, { error: 'rejected' }, 1]);
      // The secret travels in no request, raw or encoded.
      const seen = JSON.stringify(world.seen);
      for (const encoding of ['utf8', 'base64', 'hex'] as const) expect(seen).not.toContain(Buffer.from(GOOD_KEY).toString(encoding));
    });
  }

  // The first write by the same rule, answered 429 with a short stated wait: reported, and never sent again.
  const write = operations.find(entry => !reads(entry));
  if (write) {
    test(retries ? 'reports a 429 on its first write, sent once' : 'reports a 429 on its first write, declaring no retry', async () => {
      const own = (asked: RecordedCall) => !credential(asked) && sentFor(write[1])(asked);
      let played = 0;
      world.script(own, (_request, response) => {
        played += 1;
        response.writeHead(429, { 'retry-after': '0.01', 'content-type': 'application/json' }).end('{}');
      });
      const before = world.seen.length;
      const response = await call(write[0], sampleArgs(write[1]));
      expect([played, world.seen.slice(before).filter(own).length, response.status]).toEqual([1, 1, 429]);
    });
  } else test.skip('is not sent a 429 on a write: the sign-in has no write to call');

  const upload = operations.find(([, op]) => Object.values(op.params ?? {}).some(param => param.type === 'bytes'));
  const download = operations.find(([, op]) => op.result === 'bytes');
  if (upload && download) {
    test("uploads a file's bytes and downloads the same bytes back", async () => {
      const before = world.seen.length;
      plant = upload[1];
      const sent = await call(upload[0], sampleArgs(upload[1]));
      // The link planted in the upload's answer never reaches the caller.
      expect({ status: sent.status, planted, link: JSON.stringify(await sent.json()).includes('kit_download_url') })
        .toEqual({ status: 200, planted: 1, link: false });
      // Once, carrying the whole file with its type and every value the upload fixes.
      const asked = world.seen.slice(before).filter(each => !credential(each) && sentFor(upload[1])(each));
      expect(asked).toHaveLength(1);
      const [request] = asked;
      if (request === undefined) return;
      const raw = !upload[1].multipart;
      expect({ file: raw ? digest(request.bytes) === digest(KIT_FILE) : Buffer.from(request.bytes).indexOf(KIT_FILE) > 0,
        type: raw ? request.headers['content-type'] : request.headers['content-type']?.split(';')[0], fixed: fixedIn(upload[1], request) })
        .toEqual({ file: true, type: raw ? 'application/octet-stream' : 'multipart/form-data', fixed: true });
      held = KIT_FILE;
      const got = await call(download[0], sampleArgs(download[1]));
      expect([got.status, digest(new Uint8Array(await got.arrayBuffer()))]).toEqual([200, digest(KIT_FILE)]);
      // No request to a host the entry does not declare carries the credential.
      expect(world.seen.slice(before).filter(each => !origins.has(new URL(each.url).origin) && carried(each))).toEqual([]);
    });

    // Played on the entry given a retry policy, so the engine's rule is what holds, not the entry's lack of one.
    test.each([[429, 429], [503, 502]])('reports an upload answered %i, and never sends it again, though its entry retries', async (status, answered) => {
      const retrying = { ...one, http: { ...one.http, retry: { ...one.http.retry, limit: 2 } } } as typeof one;
      const other = await openApp(world, [retrying]);
      try {
        const { connection: id } = await (await connectOn(other)).json() as { connection: string };
        const before = world.seen.length;
        world.script(asked => !credential(asked) && sentFor(upload[1])(asked), (_request, response) => {
          response.writeHead(status, { 'retry-after': '0', 'content-type': 'application/json' }).end('{}');
        });
        expect((await other.send('POST', `/connections/${id}/calls/${upload[0]}`, sampleArgs(upload[1]))).status).toBe(answered);
        expect(world.seen.slice(before).filter(asked => !credential(asked) && sentFor(upload[1])(asked))).toHaveLength(1);
      } finally { await other.close(); }
    });

    test('a download the world cuts short is an error, never a short file', async () => {
      world.script(asked => !credential(asked) && sentFor(download[1])(asked), (request, response) => {
        response.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': String(KIT_FILE.length) });
        response.write(KIT_FILE.subarray(0, KIT_FILE.length / 2));
        setTimeout(() => request.socket.destroy(), 20);
      });
      const got = await call(download[0], sampleArgs(download[1]));
      await expect(got.arrayBuffer()).rejects.toThrow();
    });
  }

  if (webhook) {
    test('takes a delivery signed as declared, refuses it tampered, and reads a replay by its delivery id', async () => {
      const { request } = fakeDelivery(webhook, { url: `${app.url}/webhooks/${entry.id}`, body: { kit: true } });
      const body = new Uint8Array(await request.arrayBuffer());
      const post = (bytes: Uint8Array, headers = request.headers) => loopbackFetch(request.url, { method: 'POST', headers, body: bytes });
      // A delivery of many events (the kit writes two) is answered event by event.
      const each = webhook.deliveryId !== undefined && 'body' in webhook.deliveryId && webhook.deliveryId.each !== undefined;
      const answer = (duplicate: boolean) => ({ duplicate: each ? [duplicate, duplicate] : duplicate });
      expect(await (await post(body)).json()).toEqual(answer(false));
      // One body byte changed, or, where the body is not signed, the credential header.
      const headers = new Headers(request.headers);
      const credential = webhook.kind === 'token' ? webhook.header : webhook.kind === 'basic' ? 'authorization' : undefined;
      if (credential !== undefined) headers.set(credential, `${headers.get(credential) ?? ''}x`);
      expect((await post(credential === undefined ? body.map((byte, at) => (at === 1 ? byte ^ 1 : byte)) : body, headers)).status).toBe(401);
      expect(await (await post(body)).json()).toEqual(answer(webhook.deliveryId !== undefined));
    });
    if (webhook.challenge) {
      test('answers its challenge', async () => {
        const answer = await loopbackFetch(fakeDelivery(webhook, { url: `${app.url}/webhooks/${entry.id}`, challenge: true }).request);
        expect([answer.status, /kit-challenge|"type":1/u.test(await answer.text())]).toEqual([200, true]);
      });
    }
  }

  const { revoke } = one;
  if (revoke) {
    test('revokes the grant, and forgets the connection', async () => {
      const before = world.seen.length;
      expect((await app.send('DELETE', `/connections/${connection}`)).status).toBe(204);
      const sent = world.seen.slice(before).filter(asked => !refreshes(asked));
      expect(sent).toHaveLength(1);
      const token = 'url' in revoke ? revoke.token[0] : 'client' in revoke ? revoke.client.token : 'access';
      const expected = token === 'refresh' ? 'kit-refresh' : GOOD_KEY;
      // A Basic credential (RFC 7617) carries the token as its user or its password, compared whole; else anywhere else in
      // the request, the Basic header left out, so a pair sent unencoded is never found there.
      const basic = /^basic (\S+)$/iu.exec(sent[0]?.headers.authorization ?? '')?.[1];
      const pair = basic === undefined ? [] : /^([^:]*):(.*)$/su.exec(Buffer.from(basic, 'base64').toString('utf8'))?.slice(1) ?? [];
      const rest = JSON.stringify(sent[0], (name, value: unknown) => (basic !== undefined && name === 'authorization' ? undefined : value));
      expect(pair.includes(expected) ? expected : rest).toContain(expected);
      // An operation that answered before is now the forgotten connection's; with none, a second disconnect is.
      const again = firstOperation ? await call(firstOperation[0], sampleArgs(firstOperation[1])) : await app.send('DELETE', `/connections/${connection}`);
      expect([again.status, await again.json()]).toEqual([404, { error: 'connection_unknown' }]);
    });
  }
});
