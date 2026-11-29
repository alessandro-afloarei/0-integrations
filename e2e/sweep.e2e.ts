// Every sign-in of every entry plays its whole life through the reference app and the world, on the fake derived from
// it: no per-entry code. An entry it cannot run is listed with its reason in NOT_RUN.
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { signInWith, type Entry, type Operation } from '0-integrations/catalogue';
import { tokenSource } from '0-integrations/oauth';
import { fakeDelivery, fakeProvider, kitValues, type RecordedCall } from '0-integrations/testing';
import { createVault } from '0-integrations/vault';
import { answerLike, GOOD_KEY, literalPaths, NOT_RUN, openApp, sampleArgs, sampled, sentFor } from './support/derive.js';
import { loopbackFetch, openWorld, type World } from './support/world.js';

const catalogue = JSON.parse(readFileSync(fileURLToPath(import.meta.resolve('0-integrations/catalogue.json')), 'utf8')) as Entry[];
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
  let world: World;
  let app: Awaited<ReturnType<typeof openApp>>;
  let connection = '';
  const call = (id: string, args: unknown) => app.send('POST', `/connections/${connection}/calls/${id}`, args);
  beforeAll(async () => {
    world = await openWorld();
    world.serve(fakeProvider(one, { key: GOOD_KEY, values, expiresIn: 30 }));
    app = await openApp(world, [one], webhook ? { [entry.id]: fakeDelivery(webhook, { url: 'https://kit.test' }).secret } : {});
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
    const row = await app.config.secrets.read(connection);
    if (row === null) throw new Error('no secret row for the connection');
    const open = (keys: typeof app.config.keys) => createVault({ tenantKeys: app.config.tenantKeys, keys }).open(row.tenantId, connection, row.sealed);
    await expect(open(app.config.keys)).resolves.toBeDefined();
    await expect(open({ ...app.config.keys, get: () => Promise.resolve(randomBytes(32)) })).rejects.toThrow();
    // Neither the secret nor a plain encoding of it: each stored value read as base64 and as hex too.
    const stored = Object.values(row.sealed).filter(value => typeof value === 'string');
    const texts = [JSON.stringify(row), ...stored.flatMap(value => ['base64', 'hex'].map(encoding => Buffer.from(value, encoding as BufferEncoding).toString('latin1')))];
    expect(texts.join('\n')).not.toMatch(/kit-good-key|kit-token|kit-refresh/u);
  });

  const [firstOperation] = operations;
  if (kind === 'oauth2' && firstOperation) {
    test('refreshes the grant on expiry, before its first call', async () => {
      const before = world.seen.length;
      await call(firstOperation[0], sampleArgs(firstOperation[1]));
      expect(world.seen.slice(before).filter(refreshes)).toHaveLength(1);
      expect((await app.config.secrets.read(connection))?.version).toBe(2);
    });
  } else if (kind === 'oauth2') test.skip('is not refreshed through the app: the sign-in has no operation to call');
  if (kind === 'token') {
    test('requests a new token once the one held is near its end', async () => {
      const secret = one.fields?.find(field => field.secret === true)?.name ?? '';
      const token = tokenSource(one, { secret: { [secret]: GOOD_KEY }, values, fetch: world.fetch });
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
      const answer: unknown = await response.json();
      expect({ status: response.status, answer }).toMatchObject({ status: 200 });
      // The operation's own requests at the world, its token and refresh requests aside: one, or one a page.
      const own = world.seen.slice(before).filter(asked => !credential(asked) && sentFor(op)(asked)).length;
      expect(op.paging === undefined ? own === 1 : own >= 2).toBe(true);
      // What the fake derived from the entry answers at each path of the result; a paged call, page one's records then
      // page two's.
      expect(answer).toEqual(answerLike(op));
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

  // The first read by the engine's own rule: its `kind`, else a GET that is no GraphQL query (a POST or a GraphQL read
  // included; a call that spends credits is a write, never retried).
  const reads = ([, op]: [string, Operation]) => (op.kind === undefined ? !('graphql' in op) && (op.method ?? 'GET') === 'GET' : op.kind === 'read');
  const read = operations.find(reads);
  const retries = one.http.retry !== undefined && one.http.retry.limit !== 0;
  if (read) {
    test(retries ? 'retries a 429 that states its wait' : 'reports a 429, declaring no retry', async () => {
      // The read's own first request is answered 429: a 200 after it is the read sent again.
      let played = false;
      world.script(asked => !credential(asked) && sentFor(read[1])(asked), (_request, response) => {
        played = true;
        response.writeHead(429, { 'retry-after': '0.01', 'content-type': 'application/json' }).end('{}');
      });
      const response = await call(read[0], sampleArgs(read[1]));
      expect(played).toBe(true);
      if (retries) expect(response.status).toBe(200);
      else expect([response.status, await response.json()]).toEqual([429, { error: 'rate_limited' }]);
    });
  } else test.skip('is not sent a 429: the sign-in has no read to call');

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
