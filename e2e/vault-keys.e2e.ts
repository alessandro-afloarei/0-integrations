import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import postgres from 'postgres';
import { afterEach, beforeEach, describe, expect, inject, onTestFinished, test, vi } from 'vitest';
import { awsKms, type AwsCredentials } from '0-integrations/aws-kms';
import { defineProvider, type Entry } from '0-integrations/catalogue';
import { integrations, type IntegrationsConfig } from '0-integrations/handler';
import { memoryKeys } from '0-integrations/testing';
import { createVault, keySource, type KeySource, type TenantKey } from '0-integrations/vault';
import { testDatabase } from './support/database.js';
import { connectOAuth, OAUTH_CLIENT, openApp, outcome, type App } from './support/derive.js';
import { loopbackFetch, openWorld } from './support/world.js';

const url = inject('databaseUrl');
const crm = defineProvider({ id: 'crm', name: 'CRM', auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.crm.test/authorize', tokenUrl: 'https://login.crm.test/token' }], scopes: { default: ['read'] },
  http: { baseUrl: 'https://api.crm.test' }, identify: { request: { path: '/me' }, id: 'id' }, webhook: { kind: 'hmac', header: 'x-signature' } });
const entries: readonly Entry[] = [crm];
const ACCESS = 'AKIDEXAMPLE', SECRET = 'wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY', REGION = 'eu-central-1', KEY = `arn:aws:kms:${REGION}:111122223333:key/1234`;
const sha256 = (text: string) => createHash('sha256').update(text).digest('hex'), hmac = (key: string | Buffer, text: string) => createHmac('sha256', key).update(text).digest();

// A KMS of its own on a socket, which checks each request's signature by AWS's specification, written apart from the library's.
async function openKms() {
  const key = randomBytes(32), asked: { action: string; context: unknown; token: string }[] = [], fails: [status: number, type: string][] = [];
  const server = createServer((request, response) => {
    let text = '';
    request.setEncoding('utf8').on('data', (part: string) => { text += part; }).on('end', () => {
      const answer = (status: number, body: object) => { response.writeHead(status, { 'content-type': 'application/x-amz-json-1.1' }).end(JSON.stringify(body)); };
      const refuse = (type: string, status = 400) => { answer(status, { __type: `com.amazonaws.kms#${type}`, message: `${KEY} of account 111122223333` }); };
      const sent = (name: string) => String(request.headers[name] ?? '').trim(), date = sent('x-amz-date'), scope = `${date.slice(0, 8)}/${REGION}/kms/aws4_request`;
      const names = (/SignedHeaders=([^,]+)/u.exec(sent('authorization'))?.[1] ?? '').split(';');
      const canonical = ['POST', '/', '', ...names.map(name => `${name}:${name === 'host' ? sent('x-real-host') : sent(name)}`), '', names.join(';'), sha256(text)].join('\n');
      const signing = scope.split('/').reduce<string | Buffer>((made, part) => hmac(made, part), `AWS4${SECRET}`);
      const expected = `AWS4-HMAC-SHA256 Credential=${ACCESS}/${scope}, SignedHeaders=${names.join(';')}, Signature=${hmac(signing, ['AWS4-HMAC-SHA256', date, scope, sha256(canonical)].join('\n')).toString('hex')}`;
      if (sent('authorization') !== expected || !['host', 'x-amz-date', 'x-amz-target'].every(name => names.includes(name))) { refuse('IncompleteSignatureException'); return; }
      const action = sent('x-amz-target').replace('TrentService.', ''), body = JSON.parse(text) as { KeyId: string; Plaintext?: string; CiphertextBlob?: string; EncryptionContext: unknown }, context = JSON.stringify(body.EncryptionContext);
      asked.push({ action, context: body.EncryptionContext, token: sent('x-amz-security-token') });
      const [status, type] = fails.shift() ?? [];
      if (status !== undefined) { refuse(type ?? '', status); return; }
      if (body.KeyId !== KEY) { refuse('NotFoundException'); return; }
      if (action === 'Encrypt') {
        const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key, iv).setAAD(Buffer.from(context));
        const made = Buffer.concat([cipher.update(Buffer.from(body.Plaintext ?? '', 'base64')), cipher.final()]);
        answer(200, { KeyId: KEY, CiphertextBlob: Buffer.concat([iv, cipher.getAuthTag(), made]).toString('base64') });
        return;
      }
      const blob = Buffer.from(body.CiphertextBlob ?? '', 'base64'), decipher = createDecipheriv('aes-256-gcm', key, blob.subarray(0, 12)).setAAD(Buffer.from(context)).setAuthTag(blob.subarray(12, 28));
      try { answer(200, { KeyId: KEY, Plaintext: Buffer.concat([decipher.update(blob.subarray(28)), decipher.final()]).toString('base64') }); } catch { refuse('InvalidCiphertextException'); }
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const at = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
  const fetch: typeof globalThis.fetch = (input, init) => { const to = new URL(input), headers = new Headers(init?.headers); headers.set('x-real-host', to.host); return loopbackFetch(at, { ...init, headers }); };
  return { key, asked, fails, fetch, close: () => new Promise<void>(resolve => { server.closeAllConnections(); server.close(() => { resolve(); }); }) };
}

describe('the keys of the secrets, on a real Postgres', { timeout: 30_000 }, () => {
  if (url === '') {
    test.skip('is not run: INTEGRATIONS_TEST_DATABASE_URL is not set, so the run has no database');
    return;
  }
  let own: Awaited<ReturnType<typeof testDatabase>>, sql: postgres.Sql, world: Awaited<ReturnType<typeof openWorld>>, app: App, kms: Awaited<ReturnType<typeof openKms>>, failures: unknown[][];
  const local = keySource({ 1: randomBytes(32) });
  const signer = (change: Partial<AwsCredentials> = {}) => () => Promise.resolve({ accessKeyId: ACCESS, secretAccessKey: SECRET, sessionToken: 'a-session', ...change });
  const inKms = (more: Partial<Parameters<typeof awsKms>[0]> = {}) => awsKms({ region: REGION, keys: { 2: KEY }, credentials: signer(), fetch: kms.fetch, ...more });
  // Another process of the app, with nothing in its memory.
  const process = (source: KeySource, more: Partial<IntegrationsConfig> = {}) => integrations({ entries, baseUrl: 'https://app.test/api', store: app.store, keys: memoryKeys(), keySource: source, oauth: { crm: { client: OAUTH_CLIENT } },
    webhooks: { onDelivery: () => Promise.resolve() }, user: () => Promise.resolve(null), returnTo: '/', onRevokeFailed: () => undefined, fetch: world.fetch, ...more });
  const open = async (source: KeySource, files: string[] = []) => {
    app = await openApp(world, entries, { databaseUrl: own.url, keySource: source });
    for (let n = 0; n < 2; n++) files.push((await outcome((await connectOAuth(app, world, crm)).done, crm)).connection ?? '');
    return files;
  };
  beforeEach(async () => {
    [own, world, kms, failures] = [await testDatabase(url), await openWorld(), await openKms(), []];
    sql = postgres(own.url, { max: 4 });
    const token = () => { const made = `token-${randomUUID()}`; return Response.json({ access_token: made, token_type: 'bearer', expires_in: 3600, refresh_token: `refresh-${randomUUID()}` }); };
    world.serve([{ url: 'https://login.crm.test/authorize', respond: request => { const asked = new URL(request.url).searchParams, back = new URL(asked.get('redirect_uri') ?? '');
      back.searchParams.set('state', asked.get('state') ?? ''); back.searchParams.set('code', 'c'); return new Response(null, { status: 302, headers: { location: back.href } }); } },
    { url: 'https://login.crm.test/token', respond: token }, { url: /\/me$/u, respond: request => { const sent = request.headers.get('authorization') ?? ''; return Response.json({ id: `account-${sha256(sent)}`, known: sent.startsWith('Bearer token-') }); } }]);
  });
  afterEach(async () => { await Promise.all([sql.end(), app.close(), world.close(), kms.close()]); await own.drop(); });

  const works = async (source: KeySource, id: string, of = process(source)) => ((await (await of.open(crm, id, app.owner))?.json('/me')) as { known: boolean } | undefined)?.known;
  const tenantKey = async () => { const [row] = await sql<{ wrapped: TenantKey }[]>`select wrapped from integrations.tenant_keys`; if (!row) throw new Error('no key'); return row.wrapped; };
  const versions = async () => (await sql<{ kind: string; version: number }[]>`select 'sealed' as kind, (sealed->>'dekVersion')::integer as version from integrations.connections
    union all select 'webhook', (webhook->>'dekVersion')::integer from integrations.connections where webhook is not null order by 1, 2`).map(({ kind, version }) => `${kind} ${String(version)}`);
  const rotate = (of: ReturnType<typeof process>, more: object = {}) => of.rotateTenantKeys({ onError: (...given) => { failures.push(given); }, ...more });
  // The change began yesterday, as far as the next run can tell.
  const later = () => sql`update integrations.tenant_keys set wrapped = jsonb_set(wrapped, '{madeAt}', to_jsonb(to_char(now() at time zone 'utc' - interval '1 day', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')))`;

  test('with the key in AWS KMS the app and the database only ever have what it wrapped, and each request is signed as AWS has it', async () => {
    const [id = ''] = await open(inKms());
    expect(await works(inKms(), id)).toBe(true);
    expect(kms.asked.map(({ action }) => action)).toEqual(['Encrypt', 'Decrypt', 'Decrypt']);
    for (const { context, token } of kms.asked) expect([context, token]).toEqual([{ tenant: app.owner.tenantId }, 'a-session']);
    expect(await tenantKey()).toMatchObject({ format: 3, kekVersion: 2, dekVersion: 1, iv: '', authTag: '' });
    const [held] = await sql<{ text: string }[]>`select (select string_agg(c::text, ' ') from integrations.connections c) || (select string_agg(k::text, ' ') from integrations.tenant_keys k) as text`;
    for (const secret of [kms.key.toString('base64'), kms.key.toString('hex'), 'token-', 'refresh-']) expect(held?.text).not.toContain(secret);
    // What was wrapped for one tenant does not unwrap as another's.
    await sql`insert into integrations.tenant_keys (tenant_id, wrapped) select 'another-tenant', wrapped from integrations.tenant_keys`;
    await expect(createVault({ tenantKeys: app.store.tenantKeys, keys: inKms() }).open('another-tenant', 'x', { ciphertext: '', iv: '', authTag: '', kekVersion: 2, dekVersion: 1, format: 2 })).rejects.toThrow('kms_failed: InvalidCiphertextException');
  });

  test('an app moves from a key of its own to KMS while it runs, and then no longer needs that key', async () => {
    const [id = ''] = await open(local), both = inKms({ local });
    expect([await works(both, id), (await tenantKey()).format]).toEqual([true, 2]);
    await expect(works(inKms(), id)).rejects.toThrow('secret_unavailable');
    expect(await process(both).rewrapAllTenantKeys()).toEqual({ rotated: 1, skipped: 0, conflicts: 0 });
    expect(await process(both).rewrapAllTenantKeys()).toEqual({ rotated: 0, skipped: 1, conflicts: 0 });
    expect([await works(inKms(), id), (await tenantKey()).format]).toEqual([true, 3]);
    await expect(works(local, id)).rejects.toThrow('secret_unavailable');
  });

  test('a KMS that is busy or down for a moment is asked again, and a refusal says what it was and nothing of the account', async () => {
    const [id = ''] = await open(inKms());
    kms.fails.push([400, 'ThrottlingException'], [500, 'KMSInternalException']);
    expect(await works(inKms(), id)).toBe(true);
    // An answer that breaks off while it is read is asked for again too.
    let broken = 0;
    expect(await works(inKms({ fetch: (...given) => (broken++ === 0 ? Promise.resolve(new Response(new ReadableStream({ start(controller) { controller.error(new TypeError('terminated')); } }))) : kms.fetch(...given)) }), id)).toBe(true);
    expect(broken).toBe(2);
    kms.asked.length = 0;
    kms.fails.push([400, 'AccessDeniedException']);
    const refused = await works(inKms(), id).catch((error: unknown) => error);
    expect([String(refused), kms.asked.length]).toEqual(['Error: kms_failed: AccessDeniedException', 1]);
    await expect(works(inKms({ credentials: signer({ secretAccessKey: 'wrong' }) }), id)).rejects.toThrow('kms_failed: IncompleteSignatureException');
    await expect(works(inKms({ fetch: () => Promise.reject(new TypeError('fetch failed')) }), id)).rejects.toThrow('kms_failed: unreachable');
    const asked: string[] = [], listen: typeof fetch = input => { asked.push((input as URL).href); return Promise.resolve(Response.json({ Plaintext: randomBytes(32).toString('base64') })); };
    for (const region of ['eu-central-1', 'us-gov-west-1', 'cn-north-1', 'eusc-de-east-1']) await inKms({ region, fetch: listen }).remote?.unwrap(2, new Uint8Array(1), 't');
    await inKms({ endpoint: 'https://vpce-1.kms.test', fetch: listen }).remote?.unwrap(2, new Uint8Array(1), 't');
    expect(asked).toEqual(['https://kms.eu-central-1.amazonaws.com/', 'https://kms.us-gov-west-1.amazonaws.com/', 'https://kms.cn-north-1.amazonaws.com.cn/', 'https://kms.eusc-de-east-1.amazonaws.eu/', 'https://vpce-1.kms.test/']);
    // None of it marks the connection.
    expect((await app.store.connections.get(id))?.status).toBe('active');
    for (const [more, code] of [[{ keys: {} }, 'keys_missing'], [{ keys: { 2: '' } }, 'key_invalid: 2'], [{ keys: { 0: KEY } }, 'key_version_invalid'], [{ keys: { 1: KEY }, local }, 'key_version_invalid'], [{ region: 'eu/../x' }, 'region_invalid']] as const) {
      expect(() => inKms(more as object), code).toThrow(new TypeError(code));
    }
  });

  test.each(['a key of the app', 'a key in KMS'])('a tenant\'s key is changed over two runs with %s, and nothing but the seal of its secrets changes', async kind => {
    const source = kind === 'a key in KMS' ? inKms() : local, [one = '', two = ''] = await open(source), before = process(source), hook = await before.webhook(one, app.owner);
    expect([await works(source, one, before), await rotate(process(source))]).toEqual([true, { started: 0, resealed: 0, ended: 0, failed: 0, done: true }]);
    await app.jobs.markNeedsReauth(two, app.owner);
    const rows = () => sql`select id, version, status, last_error, last_refreshed_at, authorized_at, updated_at from integrations.connections order by id`, was = await rows(), [copy] = await sql<{ sealed: TenantKey }[]>`select sealed from integrations.connections where id = ${one}`;

    expect(await rotate(process(source), { maxAgeMs: 0 })).toEqual({ started: 1, resealed: 3, ended: 0, failed: 0, done: true });
    expect(await versions()).toEqual(['sealed 2', 'sealed 2', 'webhook 2']);
    expect(await rows()).toEqual(was);
    expect([await works(source, one), await process(source).webhook(one, app.owner)]).toEqual([true, hook]);
    // A process that still goes by the old key reads the new seals, and what it seals itself with the old one is read by all.
    expect(await works(source, one, before)).toBe(true);
    const slow = process(source, { store: { ...app.store, tenantKeys: { ...app.store.tenantKeys, read: async id => { const row = await app.store.tenantKeys.read(id); return row?.wrapped.previous ? { ...row, wrapped: row.wrapped.previous } : row; } } } });
    await slow.webhook(two, app.owner);
    expect(await versions()).toEqual(['sealed 2', 'sealed 2', 'webhook 1', 'webhook 2']);
    expect(await process(source).webhook(two, app.owner)).toMatchObject({ secret: expect.any(String) as string });

    // The next day's run finds it, and only then is the old key gone.
    expect((await tenantKey()).previous?.dekVersion).toBe(1);
    expect(await rotate(process(source))).toEqual({ started: 0, resealed: 1, ended: 0, failed: 0, done: true });
    await later();
    expect(await rotate(process(source))).toEqual({ started: 0, resealed: 0, ended: 1, failed: 0, done: true });
    expect([(await tenantKey()).previous, (await tenantKey()).dekVersion, await versions()]).toEqual([undefined, 2, ['sealed 2', 'sealed 2', 'webhook 2', 'webhook 2']]);
    expect([await works(source, one), await process(source).webhook(one, app.owner)]).toEqual([true, hook]);
    // A copy of the database from before the change no longer opens with today's keys.
    if (!copy) throw new Error('no copy');
    await expect(createVault({ tenantKeys: app.store.tenantKeys, keys: source }).open(app.owner.tenantId, one, copy.sealed)).rejects.toThrow('secret_unavailable');
    expect(failures).toEqual([]);
  });

  test('a secret that cannot be opened, or is written meanwhile, keeps the old key, and a run that has to stop ends nothing', async () => {
    const [one = '', two = ''] = await open(local);
    await rotate(process(local), { maxAgeMs: 0 });
    await later();
    await sql`update integrations.connections set sealed = jsonb_set(sealed, '{ciphertext}', '"AAAA"') where id = ${one}`;
    expect(await rotate(process(local))).toMatchObject({ ended: 0, failed: 1, done: true });
    expect(failures.splice(0)).toEqual([[expect.objectContaining({ message: 'secret_unavailable' }), { tenantId: app.owner.tenantId, connectionId: one }]]);
    await sql`delete from integrations.connections where id = ${one}`;
    await sql`update integrations.connections set sealed = jsonb_set(sealed, '{dekVersion}', '1')`;
    expect(await rotate(process(local), { until: Date.now() - 1 })).toEqual({ started: 0, resealed: 0, ended: 0, failed: 0, done: false });
    expect((await tenantKey()).previous).toBeDefined();
    expect(await rotate(process(local))).toMatchObject({ ended: 0, failed: 1 });
    // Its time can also be over once everything is sealed anew, and the old key then stays for the next run.
    await sql`update integrations.connections set sealed = jsonb_set(sealed, '{dekVersion}', '2')`;
    const until = Date.now() + 300, late = process(local, { store: { ...app.store, connections: { ...app.store.connections, read: async id => { await vi.waitUntil(() => Date.now() >= until); return app.store.connections.read(id); } } } });
    expect(await rotate(late, { until })).toMatchObject({ ended: 0, failed: 0, done: false });
    expect((await tenantKey()).previous).toBeDefined();
    // The customer signs in again, and the change can end.
    failures.length = 0;
    await sql`delete from integrations.connections where id = ${two}`;
    const busy = process(local, { store: { ...app.store, connections: { ...app.store.connections, reseal: () => Promise.resolve(false) } } }), id = (await outcome((await connectOAuth(app, world, crm)).done, crm)).connection ?? '';
    expect(await works(local, id)).toBe(true);
    const old = await createVault({ tenantKeys: { ...app.store.tenantKeys, read: async tenant => { const row = await app.store.tenantKeys.read(tenant); return row?.wrapped.previous ? { ...row, wrapped: row.wrapped.previous } : row; } }, keys: local })
      .seal(app.owner.tenantId, id, { accessToken: 'token-x', refreshToken: null, expiresAt: null });
    await sql`update integrations.connections set sealed = ${sql.json(old)}`;
    expect(await rotate(busy)).toMatchObject({ resealed: 0, ended: 0, failed: 0, done: true });
    expect(await rotate(process(local))).toMatchObject({ resealed: 1, ended: 1, failed: 0, done: true });
  });

  test('a store that would lose the key in use is found out before anything depends on it', async () => {
    const [id = ''] = await open(local), { tenantKeys } = app.store;
    for (const lost of ['previous', 'madeAt'] as const) {
      const losing = process(local, { store: { ...app.store, tenantKeys: { ...tenantKeys, replace: (tenant, wrapped, expected) => { return tenantKeys.replace(tenant, Object.fromEntries(Object.entries(wrapped).filter(([name]) => name !== lost)) as TenantKey, expected); } } } });
      expect(await rotate(losing, { maxAgeMs: 0 })).toMatchObject({ started: 0, failed: 1, done: true });
      expect(failures.splice(0)).toEqual([[new TypeError('store_previous_key_lost'), { tenantId: app.owner.tenantId }]]);
      expect([await works(local, id), await versions()]).toEqual([true, ['sealed 1', 'sealed 1']]);
    }
    // What the trial left is no harm: with a store that keeps everything, the next run goes on from it.
    expect(await rotate(process(local))).toMatchObject({ started: 1, resealed: 2, failed: 0 });
    expect([await works(local, id), await versions(), (await tenantKey()).previous?.dekVersion]).toEqual([true, ['sealed 2', 'sealed 2'], 1]);
    for (const [change, code] of [[{ connections: { ...app.store.connections, reseal: undefined } }, 'store_reseal_missing'], [{ tenantKeys: { ...tenantKeys, list: undefined } }, 'tenant_key_list_unsupported'], [{ connections: { ...app.store.connections, all: undefined } }, 'store_all_missing']] as const) {
      await expect(rotate(process(local, { store: { ...app.store, ...change } as unknown as typeof app.store }))).rejects.toThrow(new TypeError(code));
    }
    for (const maxAgeMs of [-1, Number.NaN]) await expect(rotate(process(local), { maxAgeMs })).rejects.toThrow(new TypeError('max_age_invalid'));
  });

  test('two runs at the same moment make one new key', async () => {
    const [id = ''] = await open(local), runs = await Promise.all(Array.from({ length: 5 }, () => rotate(process(local), { maxAgeMs: 0 })));
    onTestFinished(() => { failures.length = 0; });
    expect([runs.reduce((sum, { started }) => sum + started, 0), (await tenantKey()).dekVersion, failures]).toEqual([1, 2, []]);
    expect(await works(local, id)).toBe(true);
  });
});
