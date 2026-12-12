// Every sign-in of every entry plays its whole life through the library's handler, mounted in the reference app, and the
// world, on the fake derived from it: no per-entry code. An entry it cannot run is listed with its reason in NOT_RUN.
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { defineProvider, signInWith, type Entry, type Operation } from '0-integrations/catalogue';
import { lockFrom } from '0-integrations/credentials';
import { tokenSource } from '0-integrations/oauth';
import { disconnect, listConnections } from '0-integrations/screen';
import { sync } from '0-integrations/sync';
import { fakeDelivery, fakeProvider, kitValues, type RecordedCall } from '0-integrations/testing';
import { createVault } from '0-integrations/vault';
import { answerLike, callBack, connectOAuth, GOOD_KEY, keyConnect, KIT_APP_KEY, KIT_FILE, literalPaths, nearExpiry, NOT_RUN, openApp, outcome, postStart, sampleArgs, sampled,
  screened, secretOf, sentFor, startForm, type App } from './support/derive.js';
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
const load = () => JSON.parse(readFileSync(fileURLToPath(import.meta.resolve('0-integrations/catalogue.json')), 'utf8')) as Entry[];
const catalogue = [...load(), signedKit];
/** Every entry loaded a second time, apart from the first load: a value stored on one resumes on the other. */
const reloaded = new Map([...load(), JSON.parse(JSON.stringify(signedKit)) as Entry].map(each => [each.id, each]));
type SignIn = { entry: Entry; kind: Entry['auth'][number]['kind']; first: boolean; one: Entry; label: string };
const signIns = catalogue.flatMap(entry => entry.auth.map(({ kind }, at): SignIn => ({ entry, kind, first: at === 0,
  one: signInWith(entry, kind), label: entry.auth.length > 1 ? `${entry.id} (${kind})` : entry.id })));
/** Whether the sweep has seen a second `sync` of a key refused while the first holds it: once is enough. */
let busyChecked = false;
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
  let app: App;
  let connection = '';
  // One call's request changed after the app signed it, as a man in the middle would.
  let tamper: ((request: Request) => Promise<Request>) | undefined;
  // The next answer to this operation given a key its entry does not declare, a link, as a provider's newer answer would.
  let plant: Operation | undefined;
  let planted = 0;
  const call = (id: string, args: unknown) => app.send('POST', `/calls/${entry.id}/${connection}/${id}`, args);
  /** A key or token connect through the connect screen: the form's values, the first secret field the key. */
  const connectKey = (on: App, given: Readonly<Record<string, string>>, key = GOOD_KEY) => keyConnect(on, one, { ...given, ...secretOf(one, key) });
  // Whether the sign-in's templates name the app's own key (a header, a token request's body, an OAuth 2 header): then each step takes it.
  const appKeyed = [...Object.values(one.http.headers ?? {}), ...one.auth.flatMap(auth => (auth.kind === 'token' ? Object.values(auth.request.body)
    : auth.kind === 'oauth2' ? Object.values(auth.headers ?? {}) : []))]
    .some(template => template.includes('{appKey}'));
  /** A connect through another app, its OAuth 2 consent played by the world: its outcome. */
  const connectOn = async (other: App) => (kind === 'oauth2' ? outcome((await connectOAuth(other, world, one)).done, one) : connectKey(other, values));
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
    app = await openApp({ ...world, fetch }, [one], { webhookSecrets: webhook ? { [entry.id]: fakeDelivery(webhook, { url: 'https://kit.test' }).secret } : {} });
  });
  afterAll(async () => { await Promise.all([world.close(), app.close()]); });

  test(kind === 'oauth2' ? 'connects through its authorize redirect, its state and its PKCE challenge'
    : sendsToSignIn ? 'connects with the key, and refuses a bad one' : 'connects, though its sign-in sends nothing to check the key', async () => {
    let answer: Awaited<ReturnType<typeof connectOn>>;
    if (kind === 'oauth2') {
      const start = await postStart(app, one, await startForm(app, one));
      expect(start.status).toBe(303);
      const authorize = new URL(start.headers.get('location') ?? '');
      expect(authorize.searchParams.get('code_challenge_method')).toBe((one.auth[0] as { pkce?: false }).pkce === false ? null : 'S256');
      const back = new URL((await world.fetch(authorize, { redirect: 'manual' })).headers.get('location') ?? '');
      // The cookie goes back only to the app that set it.
      expect(back.origin).toBe(app.url);
      const cookie = start.headers.get('set-cookie')?.split(';')[0] ?? '';
      // Another state, then the right callback replayed: each lands on the mismatch and sends nothing, so the code is
      // exchanged once.
      const mismatch = async (url: URL) => {
        const before = world.seen.length;
        const answer = await callBack(app, one, url, cookie);
        expect([answer.status, answer.headers.get('location'), world.seen.length - before]).toEqual([303, `${app.url}/done?error=state_mismatch&provider=${entry.id}`, 0]);
      };
      const other = new URL(back);
      other.searchParams.set('state', 'kit-other-state');
      await mismatch(other);
      const done = await callBack(app, one, back, cookie);
      expect(done.headers.get('set-cookie')).toMatch(/^integrations-connect=; Max-Age=0; /u);
      answer = await outcome(done, one);
      await mismatch(back);
    } else {
      if (sendsToSignIn) expect(await connectKey(app, values, 'kit-bad-key')).toEqual({ status: 401, error: 'rejected' });
      answer = await connectKey(app, values);
    }
    expect(answer).toMatchObject({ status: kind === 'oauth2' ? 303 : 201, connection: expect.any(String) as string });
    connection = answer.connection ?? '';
    // Kept for the person who connected, with its kind; its account read back from the store, the key connect's answer too.
    const row = await app.store.connections.get(connection);
    expect([row?.tenantId, row?.ownerId, row?.kind, row?.account === null]).toEqual([app.owner.tenantId, app.owner.ownerId, kind, one.identify?.id === undefined]);
    if (kind !== 'oauth2') expect(answer.account).toEqual(row?.account);
    // The person's connections, as the connect screen reads them: this one, its account the store's.
    expect(screened(app, await listConnections(app.base, app.page))).toEqual([200, [{ id: connection, provider: entry.id, kind, account: row?.account,
      ...!sendsToSignIn && kind === 'key' && { unverified: true }, status: 'active', lastError: null, lastRefreshedAt: null }]]);
  });

  test('seals the secret in the store', async () => {
    const row = await app.store.connections.read(connection);
    if (row === null) throw new Error('no secret row for the connection');
    const open = (keys: typeof app.keySource) => createVault({ tenantKeys: app.store.tenantKeys, keys }).open(row.tenantId, connection, row.sealed);
    await expect(open(app.keySource)).resolves.toBeDefined();
    await expect(open({ ...app.keySource, get: () => Promise.resolve(randomBytes(32)) })).rejects.toThrow();
    // The connection as the store shows it holds neither the sealed secret, nor its version, nor the account's key.
    expect(Object.keys(await app.store.connections.get(connection) ?? {}).filter(name => ['sealed', 'version', 'accountKey'].includes(name))).toEqual([]);
    // Neither the secret nor a plain encoding of it: each stored value read as base64 and as hex too.
    const stored = Object.values(row.sealed).filter(value => typeof value === 'string');
    const texts = [JSON.stringify(row), ...stored.flatMap(value => ['base64', 'hex'].map(encoding => Buffer.from(value, encoding as BufferEncoding).toString('latin1')))];
    expect(texts.join('\n')).not.toMatch(/kit-good-key|kit-token|kit-refresh/u);
  });

  // The fields a person gives at an OAuth 2 start, from the entry's data: its plain fields but those only the app sets,
  // none where its host is typed whole (the suite's app pins those alone). The providers list must name exactly these; a
  // name it does not list, each field only the app sets, and each listed one set to `..`, land on their refusal, nothing
  // sent, kept or saved.
  if (kind === 'oauth2') {
    const given = one.http.host === '*' ? [] : (one.fields ?? []).filter(field => field.secret !== true && field.app !== true);
    test('lists the fields a person gives, and refuses at the start a name not listed and each listed one set to ..', async () => {
      const form = await startForm(app, one);
      expect([...form.keys()]).toEqual(given.map(field => field.name));
      const counts = async () => [world.seen.length, app.added.filter(([key]) => key.startsWith('connect:')).length,
        (await app.store.connections.list(app.owner.tenantId, app.owner.ownerId)).length];
      const before = await counts();
      const landed = async (changed: URLSearchParams) => (await postStart(app, one, changed)).headers.get('location');
      expect(await landed(new URLSearchParams([...form, ['kit-undeclared', '1']]))).toBe(`${app.url}/done?error=value_undeclared&provider=${entry.id}`);
      for (const field of (one.fields ?? []).filter(field => field.app === true)) {
        const posted = new URLSearchParams([...form, [field.name, values[field.name] ?? field.name]]);
        expect([field.name, await landed(posted)]).toEqual([field.name, `${app.url}/done?error=value_undeclared&provider=${entry.id}`]);
      }
      for (const field of given) {
        const changed = new URLSearchParams(form);
        changed.set(field.name, '..');
        // A choice refused is a refusal of the field, which the landing names after the entry.
        const refused = field.choices === undefined ? 'base_value_invalid' : 'connect_field_invalid';
        const named = field.choices === undefined ? '' : `&field=${field.name}`;
        expect([field.name, await landed(changed)]).toEqual([field.name, `${app.url}/done?error=${refused}&provider=${entry.id}${named}`]);
      }
      expect(await counts()).toEqual(before);
    });
  }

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
        const other = await openApp(own, [one], { values: given });
        if (kind !== 'oauth2') return { other, answer: await connectKey(other, given), start: null };
        const start = await postStart(other, one, await startForm(other, one));
        if (!start.headers.has('set-cookie')) return { other, answer: await outcome(start, one), start }; // refused: it lands, setting no cookie
        const back = new URL((await own.fetch(new URL(start.headers.get('location') ?? ''), { redirect: 'manual' })).headers.get('location') ?? '');
        return { other, answer: await outcome(await callBack(other, one, back, start.headers.get('set-cookie')?.split(';')[0] ?? ''), one), start };
      };
      const site = `https://kit-${typed}:8443/kit/`;
      try {
        const { other, answer } = await connect(`kit-${typed}:8443/kit`);
        try {
          const { status, connection: id = '' } = answer;
          expect([status, id === '']).toEqual([kind === 'oauth2' ? 303 : 201, false]);
          if (firstOperation) expect((await other.send('POST', `/calls/${entry.id}/${id}/${firstOperation[0]}`, sampleArgs(firstOperation[1]))).status).toBe(200);
          expect(own.seen.length > 0 && own.seen.every(asked => asked.url.startsWith(site))).toBe(true);
          // One URL written out whole, apart from the fake, which derives its routes as the engine does.
          if (entry.id === 'gitlab' && kind === 'oauth2') expect(own.seen.map(asked => asked.url)).toContain('https://kit-host:8443/kit/oauth/token');
        } finally { await other.close(); }
        for (const port of ['443', '25']) {
          const before = own.seen.length;
          const refused = await connect(`kit-${typed}:${port}`);
          try {
            // A key connect's refusal; an OAuth 2 start's landing on the app's own page, setting no cookie: the same code either way.
            expect([refused.answer, refused.start?.headers.get('location') ?? null, refused.start?.headers.get('set-cookie') ?? null, own.seen.length - before]).toEqual([
              { status: kind === 'oauth2' ? 303 : 400, error: 'base_value_invalid' },
              kind === 'oauth2' ? `${refused.other.url}/done?error=base_value_invalid&provider=${entry.id}` : null, null, 0]);
          } finally { await refused.other.close(); }
        }
      } finally { await own.close(); }
    });
  }
  if (kind === 'oauth2' && firstOperation) {
    test('refreshes the grant on expiry, before its first call', async () => {
      const before = world.seen.length;
      await nearExpiry(() => call(firstOperation[0], sampleArgs(firstOperation[1])));
      expect(world.seen.slice(before).filter(refreshes)).toHaveLength(1);
      expect((await app.store.connections.read(connection))?.version).toBe(2);
    });
  } else if (kind === 'oauth2') test.skip('is not refreshed through the app: the sign-in has no operation to call');
  if (kind === 'token') {
    test('requests a new token once the one held is near its end', async () => {
      const secret = one.fields?.find(field => field.secret === true)?.name ?? '';
      const token = tokenSource(one, { secret: { [secret]: GOOD_KEY }, values, fetch: world.fetch, ...appKeyed && { appKey: KIT_APP_KEY } });
      await token();
      const before = world.seen.length;
      await token();
      expect(world.seen.length).toBe(before);
      await nearExpiry(token);
      expect(world.seen.length).toBe(before + 1);
    });
  }

  const called = new Map<string, number>(); // each operation's own requests, as its call above sent them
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
      called.set(id, own);
      if (Object.values(op.params ?? {}).some(param => param.type === 'bytes')) held = KIT_FILE;
      // What the fake derived from the entry answers at each path of the result; a paged call, page one's records then
      // page two's; a download, the bytes its object holds.
      expect(answer).toEqual(op.result === 'bytes' ? held : answerLike(op));
    });
  }

  // Each paged operation read through `sync` in two runs on the app's own keys, as a job reads it: the first's deadline
  // passes while its first page is handled, so it stops with that page's `next`, stored as JSON; the second, on the entry
  // loaded again, reads on from the value stored to the end: every record once, the first page never asked for again.
  // Once in the sweep, a run of the same key while the first holds it is 'busy' and reads nothing. An operation that
  // declares `since` ends with the next pass's bound: a second before this one started, to the whole second (the
  // fake's `Date` less the first request's time, capped by the app's clock), which a third run sends on each of its
  // pages in the declared parameter.
  for (const [id, op] of operations.filter(([, op]) => op.paging !== undefined)) {
    test(`syncs ${id} in two runs, the second from the value the first stored, never from the start again`, async () => {
      const again = reloaded.get(entry.id);
      expect(again).not.toBe(entry);
      const lock = lockFrom(app.keys);
      const key = `${connection}:${id}`;
      const pages: { records: unknown[]; next: Record<string, unknown> | null; done: boolean }[] = [];
      const own = (before: number) => world.seen.slice(before).filter(asked => !credential(asked) && sentFor(op)(asked) && origins.has(new URL(asked.url).origin)).length;
      const run = async (on: Entry, from: unknown, until: number, handled: () => Promise<void> = () => Promise.resolve()) => {
        const api = await app.jobs.open(on, connection, app.owner);
        if (api === null) throw new Error('the connection is gone');
        const before = world.seen.length;
        try {
          const result = await sync({ client: api, operation: id, args: sampleArgs(op), from: from as null, lock, key, until, onPage: async page => {
            pages.push(JSON.parse(JSON.stringify(page)) as { records: unknown[]; next: Record<string, unknown> | null; done: boolean });
            await handled();
          } });
          return [result, own(before)];
        } finally {
          vi.restoreAllMocks();
        }
      };
      const until = Date.now() + 60_000;
      const began = Date.now();
      let answered: number | undefined;
      const first = await run(one, null, until, async () => {
        answered ??= Date.now();
        if (!busyChecked) {
          busyChecked = true;
          const other = await app.jobs.open(one, connection, app.owner);
          const before = world.seen.length;
          const second = other && await sync({ client: other, operation: id, args: sampleArgs(op), from: null, lock, key, until, onPage: () => Promise.resolve() });
          expect([second, own(before)]).toEqual(['busy', 0]);
        }
        // The deadline passes while the first page is handled, on the clock sync reads it on.
        vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 60_000);
      });
      const rest = await run(signInWith(again ?? entry, kind), pages[0]?.next, Date.now() + 600_000);
      const ended = pages.map((_page, at) => at === pages.length - 1);
      expect([pages.map(page => page.done), pages.map(page => page.next === null)]).toEqual([ended, op.since === undefined ? ended : ended.map(() => false)]);
      expect(pages.flatMap(page => page.records)).toEqual(answerLike(op));
      const last = pages.at(-1)?.next ?? null;
      expect([first, rest, pages.length]).toEqual([[{ next: pages[0]?.next, done: false }, 1], [{ next: last, done: true }, (called.get(id) ?? Number.NaN) - 1], called.get(id)]);
      if (op.since === undefined) return;
      const { param } = op.since;
      const since = String(last?.since);
      // The fake's whole-second `Date` less the first request's time, at most the time to its first page, a second early.
      const earliest = Math.floor((began - ((answered ?? began) - began)) / 1000) * 1000 - 2000;
      expect([last, Date.parse(since) >= earliest && Date.parse(since) <= Date.now() - 1000])
        .toEqual([{ page: null, call: expect.any(String) as string, since: expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/u) as string }, true]);
      const before = world.seen.length;
      const next = await run(one, last, Date.now() + 600_000);
      const sent = world.seen.slice(before).filter(call => !credential(call) && sentFor(op)(call) && origins.has(new URL(call.url).origin))
        .map(call => (op.params?.[param]?.in === 'query' ? new URL(call.url).searchParams.get(param) : (JSON.parse(call.body) as Record<string, unknown>)[param]));
      expect([next, sent]).toEqual([[{ next: expect.objectContaining({ page: null }) as unknown, done: true }, called.get(id)], sent.map(() => since)]);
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
          expect([response.status, await response.json(), world.seen.length - before]).toEqual([400, { error: 'param_invalid' }, 0]);
        });
      }
    }
  }

  // The app's own key changed: the provider refuses the connect where it is checked (identify, a token request).
  if (appKeyed && sendsToSignIn) {
    test("refuses a connect whose app's own key is changed", async () => {
      const other = await openApp(world, [one], { appKey: 'kit-changed' });
      try {
        // Refused by the provider: the key connect's 401, or the callback's landing, each naming it.
        expect(await connectOn(other)).toMatchObject({ status: kind === 'oauth2' ? 303 : 401, error: 'rejected' });
      } finally { await other.close(); }
    });
  }

  // On a signed entry each host value no field chooses, given with a capital: the connect is refused, and nothing is sent.
  const unchosen = [.../^https:\/\/([^/]*)/u.exec(one.http.baseUrl)?.[1]?.matchAll(/\{([^{}]+)\}/gu) ?? []].map(([, name = '']) => name)
    .filter(name => !(one.fields ?? []).some(field => field.name === name && field.choices !== undefined));
  for (const name of signs(one) ? unchosen : []) {
    test(`refuses a connect with its host value ${name} given a capital, sending nothing`, async () => {
      const before = world.seen.length;
      expect([await connectKey(app, { ...values, [name]: `Kit-${name}` }), world.seen.length - before]).toEqual([{ status: 400, error: 'base_value_invalid' }, 0]);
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
        const { connection: id = '' } = await connectOn(other);
        const before = world.seen.length;
        world.script(asked => !credential(asked) && sentFor(upload[1])(asked), (_request, response) => {
          response.writeHead(status, { 'retry-after': '0', 'content-type': 'application/json' }).end('{}');
        });
        expect((await other.send('POST', `/calls/${entry.id}/${id}/${upload[0]}`, sampleArgs(upload[1]))).status).toBe(answered);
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
    test('hands a delivery signed as declared to the app with the bytes sent, refuses it tampered, and reads a replay by its delivery id', async () => {
      const { request } = fakeDelivery(webhook, { url: `${app.url}/integrations/webhooks/${entry.id}`, body: { kit: true } });
      const body = new Uint8Array(await request.arrayBuffer());
      /** The answer to a post of these bytes, and the deliveries the app was handed for it. */
      const post = async (bytes: Uint8Array, headers = request.headers) => {
        const before = app.deliveries.length;
        const answer = await loopbackFetch(request.url, { method: 'POST', headers, body: bytes });
        return { status: answer.status, text: await answer.text(), delivered: app.deliveries.slice(before) };
      };
      // A delivery of many events (the kit writes two) carries each event's id; each has one where the entry declares it.
      const declared = webhook.deliveryId !== undefined;
      const each = webhook.deliveryId !== undefined && 'body' in webhook.deliveryId && webhook.deliveryId.each !== undefined;
      const first = await post(body);
      expect([first.status, first.text, first.delivered.map(({ entry: { id }, request: { rawBody }, events }) =>
        ({ id, bytes: Buffer.from(rawBody).equals(body), events: events.map(event => [event.id !== null, event.duplicate]) }))])
        .toEqual([200, '', [{ id: entry.id, bytes: true, events: Array.from({ length: each ? 2 : 1 }, () => [declared, false]) }]]);
      // One body byte changed, or, where the body is not signed, the credential header.
      const headers = new Headers(request.headers);
      const credential = webhook.kind === 'token' ? webhook.header : webhook.kind === 'basic' ? 'authorization' : undefined;
      if (credential !== undefined) headers.set(credential, `${headers.get(credential) ?? ''}x`);
      const tampered = await post(credential === undefined ? body.map((byte, at) => (at === 1 ? byte ^ 1 : byte)) : body, headers);
      expect([tampered.status, tampered.delivered.length]).toEqual([401, 0]);
      // Replayed: a duplicate where the entry declares an id, so not handed again; else handed again, as new.
      const again = await post(body);
      expect([again.status, again.delivered.map(({ events }) => events.every(event => !event.duplicate))]).toEqual([200, declared ? [] : [true]]);
    });
    if (webhook.challenge) {
      test('answers its challenge', async () => {
        const answer = await loopbackFetch(fakeDelivery(webhook, { url: `${app.url}/integrations/webhooks/${entry.id}`, challenge: true }).request);
        expect([answer.status, /kit-challenge|"type":1/u.test(await answer.text())]).toEqual([200, true]);
      });
    }
  }

  const { revoke } = one;
  if (revoke) {
    test('revokes the grant, and deletes the connection', async () => {
      const before = world.seen.length;
      expect(screened(app, await disconnect(app.base, connection, app.page))).toEqual([204, { gone: true }]);
      const sent = world.seen.slice(before).filter(asked => !refreshes(asked));
      expect(sent).toHaveLength(1);
      const token = 'url' in revoke ? revoke.token[0] : 'client' in revoke ? [revoke.client.token].flat()[0] : 'access';
      const expected = token === 'refresh' ? 'kit-refresh' : GOOD_KEY;
      // A Basic credential (RFC 7617) carries the token as its user or its password, compared whole; else anywhere else in
      // the request, the Basic header left out, so a pair sent unencoded is never found there.
      const basic = /^basic (\S+)$/iu.exec(sent[0]?.headers.authorization ?? '')?.[1];
      const pair = basic === undefined ? [] : /^([^:]*):(.*)$/su.exec(Buffer.from(basic, 'base64').toString('utf8'))?.slice(1) ?? [];
      const rest = JSON.stringify(sent[0], (name, value: unknown) => (basic !== undefined && name === 'authorization' ? undefined : value));
      expect(pair.includes(expected) ? expected : rest).toContain(expected);
      // An operation that answered before is now the forgotten connection's; with none, a second disconnect is.
      const again = firstOperation ? await call(firstOperation[0], sampleArgs(firstOperation[1])) : await app.send('DELETE', `/integrations/connections/${connection}`);
      expect([again.status, await again.json(), await app.store.connections.get(connection)]).toEqual([404, { error: 'connection_unknown' }, null]);
    });
  }
});
