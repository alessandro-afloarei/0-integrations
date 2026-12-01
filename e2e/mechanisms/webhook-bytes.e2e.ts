// A webhook is verified over the bytes sent, never JSON read back, within its timestamp's tolerance, and a body past
// the app's cap is not read; a delivery of many events is deduped event by event, and a numeric id that is no safe
// integer is none, never a rounded one; a delivery signed with an RSA key is verified with the key set the app holds.
import { createHmac } from 'node:crypto';
import { request as send } from 'node:http';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { defineProvider } from '0-integrations/catalogue';
import { fakeDelivery } from '0-integrations/testing';
import { deliveryId, eventIds } from '0-integrations/webhooks';
import { openApp, type App } from '../support/derive.js';
import { loopbackFetch, openWorld, type World } from '../support/world.js';

const hooked = defineProvider({ id: 'hooked', name: 'Hooked', fields: [{ name: 'apiKey', title: 'API key', secret: true }],
  auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.hooked.test' }, webhook: { kind: 'hmac', header: 'x-sig' } });
const stamped = defineProvider({ ...hooked, id: 'stamped', webhook: { kind: 'hmac', header: 'x-sig', signed: '{timestamp}.{body}',
  timestamp: { header: 'x-ts', toleranceSeconds: 60 } } });
const batched = defineProvider({ ...hooked, id: 'batched', name: 'Batched', webhook: { kind: 'hmac', header: 'x-sig', deliveryId: { each: true, body: ['id'] } } });
const numbered = defineProvider({ ...hooked, id: 'numbered', name: 'Numbered', webhook: { kind: 'hmac', header: 'x-sig', deliveryId: { body: ['id'] } } });
/** Qonto's shape: the timestamp is signed and its age is never compared; `deduped` adds a body id. */
const unchecked = defineProvider({ ...hooked, id: 'unchecked', name: 'Unchecked', webhook: { kind: 'hmac', header: 'x-qonto-signature', part: 'v1',
  timestamp: { part: 't', unchecked: true }, signed: '{timestamp}.{body}' } });
const deduped = defineProvider({ ...unchecked, id: 'deduped', name: 'Deduped', webhook: { ...unchecked.webhook, deliveryId: { body: ['id'] } } });
/** Orb's shape: `v1=` pieces split on a space; `listed` is a bare list split on `,`. */
const rotated = defineProvider({ ...hooked, id: 'rotated', name: 'Rotated', webhook: { kind: 'hmac', header: 'x-orb-signature', part: 'v1', between: ' ',
  signed: 'v1:{timestamp}:{body}', timestamp: { header: 'x-orb-timestamp', unit: 'iso8601' } } });
const listed = defineProvider({ ...hooked, id: 'listed', name: 'Listed', webhook: { kind: 'hmac', header: 'x-sig', between: ',' } });
/** Klaviyo's shape: the hex HMAC of the body followed by its HTTP-date timestamp. */
const dated = defineProvider({ ...hooked, id: 'dated', name: 'Dated', webhook: { kind: 'hmac', header: 'x-sig', signed: '{body}{timestamp}',
  timestamp: { header: 'x-ts', unit: 'httpDate' } } });
/** Toggl Track's shape: the HMAC of the body alone, its time in the body, a minute's tolerance. */
const timed = defineProvider({ ...hooked, id: 'timed', name: 'Timed', webhook: { kind: 'hmac', header: 'x-sig',
  timestamp: { path: 'timestamp', unit: 'iso8601', toleranceSeconds: 60 } } });
/** ShipStation's shape: RSA-SHA256 of `<ISO 8601 time>.<body>`, the key the one of the app's key set the header names. */
const keyset = defineProvider({ ...hooked, id: 'keyset', name: 'Keyset', webhook: { kind: 'publicKey', header: 'x-rsa-sig', algorithm: 'rsa-sha256',
  signed: '{timestamp}.{body}', timestamp: { header: 'x-rsa-ts', unit: 'iso8601' }, keyId: 'x-rsa-key-id' } });
/** The kit's key set, as an app holds it once fetched: the kit key under `kit-key`, a decoy beside it. */
const KEY_SET = fakeDelivery(keyset.webhook, { url: 'https://kit.test' }).secret;
const SECRET = 'kit-webhook-secret';
let world: World;
let app: App;
beforeEach(async () => {
  world = await openWorld();
  app = await openApp(world, [hooked, stamped, batched, numbered, unchecked, deduped, rotated, listed, timed, keyset, dated],
    { webhookSecrets: { hooked: SECRET, stamped: SECRET, batched: SECRET, numbered: SECRET, unchecked: 'test-secret', deduped: SECRET, rotated: SECRET, listed: SECRET,
      timed: SECRET, keyset: KEY_SET, dated: SECRET } });
});
afterEach(() => Promise.all([app.close(), world.close()]));
/** Each delivery the app was handed: whether its bytes are these, and its events. */
const delivered = (raw: Buffer) => app.deliveries.map(({ request: { rawBody }, events }) => ({ bytes: raw.equals(rawBody), events }));

/** Posts `parts` one at a time, each after the last was written, until the app closes the connection; answers once the
 * app answered, with `closed`, the bytes sent by the time the connection closed. */
function post(url: string, headers: Record<string, string | string[]>, parts: Iterable<Buffer>) {
  return new Promise<{ status: number; body: string; sent: number; closed: Promise<number> }>((resolve, reject) => {
    let sent = 0;
    const outgoing = send(url, { method: 'POST', headers }, response => {
      let body = '';
      response.on('data', (chunk: Buffer) => { body += chunk.toString(); }).on('end', () => { resolve({ status: response.statusCode ?? 0, body, sent, closed }); });
    });
    const closed = new Promise<number>(done => { outgoing.on('close', () => { done(sent); }); });
    outgoing.on('error', reject);
    const iterator = parts[Symbol.iterator]();
    const next = () => {
      const part = iterator.next();
      if (part.done || outgoing.destroyed) { outgoing.end(); return; }
      sent += part.value.length;
      outgoing.write(part.value, () => { setTimeout(next, 1); });
    };
    next();
  });
}

test('a body JSON would rewrite, sent in chunks, is verified as sent', async () => {
  const raw = Buffer.from('{"b": 1,  "a":"é"}\r\n\n');
  const signature = createHmac('sha256', SECRET).update(raw).digest('hex');
  const parts = [raw.subarray(0, 5), raw.subarray(5, 12), raw.subarray(12)];
  const taken = await post(`${app.url}/integrations/webhooks/hooked`, { 'x-sig': signature, 'content-type': 'application/json' }, parts);
  expect([taken.status, taken.body, delivered(raw)]).toEqual([200, '', [{ bytes: true, events: [{ id: null, duplicate: false }] }]]);
});

test('a body over 1 MiB is 413, and the app stops reading it', async () => {
  const total = 16 * 1024 * 1024;
  const parts = Array.from({ length: total / 65536 }, () => Buffer.alloc(65536, 0x61));
  const refused = await post(`${app.url}/integrations/webhooks/hooked`, { 'x-sig': 'x' }, parts);
  // The app closes the connection: a server that read the rest to keep it open would take all 16 MiB.
  expect([refused.status, await refused.closed < total]).toEqual([413, true]);
});

test('a delivery signed past its tolerance is refused; one signed now is taken', async () => {
  const sent = async (at: number) => (await loopbackFetch(fakeDelivery(stamped.webhook, { url: `${app.url}/integrations/webhooks/stamped`, at }).request)).status;
  expect([await sent(Date.now() - 61_000), await sent(Date.now())]).toEqual([401, 200]);
});

test('an HTTP-date timestamp signed after the body is taken now and refused ten minutes old', async () => {
  const body = '{"type":"profile.created"}';
  const sent = async (at: number) => {
    const timestamp = new Date(at).toUTCString();
    const signature = createHmac('sha256', SECRET).update(body + timestamp).digest('hex');
    return (await loopbackFetch(`${app.url}/integrations/webhooks/dated`, { method: 'POST', body, headers: { 'content-type': 'application/json', 'x-ts': timestamp, 'x-sig': signature } })).status;
  };
  expect([await sent(Date.now()), await sent(Date.now() - 600_000)]).toEqual([200, 401]);
});

test('a body time is read from the bytes the socket carried, after the signature: signed but a minute old is refused, signed now taken, tampered refused', async () => {
  // Spaces JSON would drop, sent in chunks: a route that re-encoded the body would fail the signature before the time.
  const delivery = (at: number, tamper = false) => {
    const raw = Buffer.from(`{"kit": 1,  "timestamp":"${new Date(at).toISOString().replace('Z', '207Z')}"}`);
    const headers = { 'x-sig': createHmac('sha256', SECRET).update(raw).digest('hex'), 'content-type': 'application/json' };
    if (tamper) raw[7] = '2'.charCodeAt(0);
    return post(`${app.url}/integrations/webhooks/timed`, headers, [raw.subarray(0, 9), raw.subarray(9, 30), raw.subarray(30)]);
  };
  const answers = await Promise.all([delivery(Date.now() - 61_000), delivery(Date.now()), delivery(Date.now(), true)]);
  expect(answers.map(answer => answer.status)).toEqual([401, 200, 401]);
});

test('a list of events is verified from its raw bytes, and a replay is a duplicate event by event, an event with no id never', async () => {
  const raw = Buffer.from('[{"id":"e-1","type":"a"}, {"id":12}, {"type":"no id"}]');
  const headers = { 'x-sig': createHmac('sha256', SECRET).update(raw).digest('hex'), 'content-type': 'application/json' };
  expect(eventIds(batched.webhook, { method: 'POST', url: `${app.url}/integrations/webhooks/batched`, headers: new Headers(headers), rawBody: raw })).toEqual(['e-1', '12', null]);
  const first = await post(`${app.url}/integrations/webhooks/batched`, headers, [raw.subarray(0, 9), raw.subarray(9)]);
  const again = await post(`${app.url}/integrations/webhooks/batched`, headers, [raw]);
  expect([first.status, again.status, delivered(raw)]).toEqual([200, 200, [
    { bytes: true, events: [{ id: 'e-1', duplicate: false }, { id: '12', duplicate: false }, { id: null, duplicate: false }] },
    { bytes: true, events: [{ id: 'e-1', duplicate: true }, { id: '12', duplicate: true }, { id: null, duplicate: false }] }]]);
});

test('two ids past 2^53 that one number would round together are no delivery id: neither delivery is a duplicate', async () => {
  const answers = [];
  for (const raw of ['{"id":9007199254740993}', '{"id":9007199254740992}'].map(text => Buffer.from(text))) {
    const headers = { 'x-sig': createHmac('sha256', SECRET).update(raw).digest('hex'), 'content-type': 'application/json' };
    expect(deliveryId(numbered.webhook, { method: 'POST', url: `${app.url}/integrations/webhooks/numbered`, headers: new Headers(headers), rawBody: raw })).toBeNull();
    answers.push((await post(`${app.url}/integrations/webhooks/numbered`, headers, [raw])).status);
  }
  expect([answers, app.deliveries.map(({ events }) => events)]).toEqual([[200, 200], [[{ id: null, duplicate: false }], [{ id: null, duplicate: false }]]]);
});

test("Qonto's page vector, two years old, is taken from its raw bytes; a changed body byte or `t` is refused", async () => {
  const vector = Buffer.from('{"test":"data"}');
  const header = 't=1704110400,v1=56aff06dc227db80d6568a5070f912c601c31f20451745d257cbc0b5dfa93805';
  const status = async (signature: string, raw: Buffer) =>
    (await post(`${app.url}/integrations/webhooks/unchecked`, { 'x-qonto-signature': signature, 'content-type': 'application/json' }, [raw])).status;
  expect([await status(header, vector), await status(header, Buffer.from('{"test":"date"}')),
    await status(header.replace('t=1704110400', 't=1704110401'), vector)]).toEqual([200, 401, 401]);
});

test('an unchecked timestamp takes the same bytes twice; the delivery id dedupes the second', async () => {
  const raw = Buffer.from('{"id":"evt-1"}');
  const t = '1704110400';
  const headers = { 'x-qonto-signature': `t=${t},v1=${createHmac('sha256', SECRET).update(`${t}.`).update(raw).digest('hex')}`, 'content-type': 'application/json' };
  const id = () => deliveryId(deduped.webhook, { method: 'POST', url: `${app.url}/integrations/webhooks/deduped`, headers: new Headers(headers), rawBody: raw });
  const first = await post(`${app.url}/integrations/webhooks/deduped`, headers, [raw]);
  const again = await post(`${app.url}/integrations/webhooks/deduped`, headers, [raw]);
  // Handed to the app once.
  expect([id(), id(), first.status, again.status, again.body, delivered(raw)])
    .toEqual(['evt-1', 'evt-1', 200, 200, '', [{ bytes: true, events: [{ id: 'evt-1', duplicate: false }] }]]);
});

test('a header of several signatures is taken when any one matches, first or last, also sent as two header lines; only wrong ones are refused', async () => {
  const raw = Buffer.from('{"event":"rotated"}');
  const at = new Date().toISOString();
  const right = createHmac('sha256', SECRET).update(`v1:${at}:`).update(raw).digest('hex');
  const plain = createHmac('sha256', SECRET).update(raw).digest('hex');
  const wrong = 'f'.repeat(64);
  const status = async (id: string, headers: Record<string, string | string[]>) =>
    (await post(`${app.url}/integrations/webhooks/${id}`, { ...headers, 'content-type': 'application/json' }, [raw])).status;
  expect([
    await status('rotated', { 'x-orb-signature': `v1=${wrong} v1=${right}`, 'x-orb-timestamp': at }),
    await status('rotated', { 'x-orb-signature': `v1=${right} v1=${wrong}`, 'x-orb-timestamp': at }),
    await status('rotated', { 'x-orb-signature': `v1=${wrong} v1=${wrong}`, 'x-orb-timestamp': at }),
    await status('listed', { 'x-sig': `${wrong},${plain}` }),
    await status('listed', { 'x-sig': [wrong, plain] }),
    await status('listed', { 'x-sig': [wrong, wrong] }),
  ]).toEqual([200, 200, 401, 200, 200, 401]);
});

test("a delivery signed with the provider's RSA key over its ISO time and the body, sent with a length and chunked, is verified with the app's key set; a changed body byte or an id the set lacks is refused", async () => {
  const { request } = fakeDelivery(keyset.webhook, { url: `${app.url}/integrations/webhooks/keyset`, body: { id: 'evt-1', note: 'é' } });
  const raw = Buffer.from(await request.arrayBuffer());
  const headers = Object.fromEntries(request.headers);
  // A 2048-bit signature is 344 characters of base64, carried whole; the set holds a decoy of another type.
  expect([headers['x-rsa-sig']?.length, headers['x-rsa-key-id'], (JSON.parse(KEY_SET) as { keys: unknown[] }).keys.length]).toEqual([344, 'kit-key', 2]);
  const changed = Buffer.from(raw);
  changed[2] = (changed[2] ?? 0) ^ 1;
  const status = async (sent: Record<string, string>, parts: Buffer[]) => (await post(`${app.url}/integrations/webhooks/keyset`, sent, parts)).status;
  expect([
    await status({ ...headers, 'content-length': String(raw.length) }, [raw]),
    await status(headers, [raw.subarray(0, 7), raw.subarray(7, 20), raw.subarray(20)]),
    await status({ ...headers, 'content-length': String(raw.length) }, [changed]),
    await status(headers, [changed.subarray(0, 7), changed.subarray(7)]),
    await status({ ...headers, 'x-rsa-key-id': 'kit-other' }, [raw]),
    await status({ ...headers, 'x-rsa-key-id': 'kit-decoy' }, [raw]),
  ]).toEqual([200, 200, 401, 401, 401, 401]);
  // Past the app's cap, the body is not read and nothing is verified.
  expect(await status(headers, Array.from({ length: 32 }, () => Buffer.alloc(65536, 0x61)))).toBe(413);
});
