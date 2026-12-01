import { createHmac, createPublicKey, generateKeyPairSync, sign, timingSafeEqual, verify, constants, type KeyObject } from 'node:crypto';
import { rootCertificates } from 'node:tls';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Webhook } from './catalogue.js';
import { agentmail } from './catalogue/agentmail.js';
import { airtable } from './catalogue/airtable.js';
import { breakcold } from './catalogue/breakcold.js';
import { chatwork } from './catalogue/chatwork.js';
import { close } from './catalogue/close.js';
import { discord } from './catalogue/discord.js';
import { fellow } from './catalogue/fellow.js';
import { fireflies } from './catalogue/fireflies.js';
import { front } from './catalogue/front.js';
import { gitlab } from './catalogue/gitlab.js';
import { google } from './catalogue/google.js';
import { intercom } from './catalogue/intercom.js';
import { lexware } from './catalogue/lexware.js';
import { mailjet } from './catalogue/mailjet.js';
import { recallai } from './catalogue/recallai.js';
import { linear } from './catalogue/linear.js';
import { nylas } from './catalogue/nylas.js';
import { pagerduty } from './catalogue/pagerduty.js';
import { pipedrive } from './catalogue/pipedrive.js';
import { rocketreach } from './catalogue/rocketreach.js';
import { sentry } from './catalogue/sentry.js';
import { slack } from './catalogue/slack.js';
import { stripe } from './catalogue/stripe.js';
import { tidycal } from './catalogue/tidycal.js';
import { todoist } from './catalogue/todoist.js';
import { toggl } from './catalogue/toggl.js';
import { zendesk } from './catalogue/zendesk.js';
import { challengeAnswer, deliveryId, eventIds, readCappedBody, verifyWebhook, type WebhookRequest } from './webhooks.js';

// The real comparison, HMAC and verify, watched: the Basic test reads what reached the comparison, a list of pieces counts
// digests, a key's refusal counts the signatures checked.
vi.mock('node:crypto', async original => {
  const crypto = await original<typeof import('node:crypto')>();
  return { ...crypto, timingSafeEqual: vi.fn(crypto.timingSafeEqual), createHmac: vi.fn(crypto.createHmac), verify: vi.fn(crypto.verify) };
});

const now = 1730000000;
const secret = 'webhook-secret';
const body = Buffer.from('{"event":"created"}');

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(now * 1000); });
afterEach(() => vi.useRealTimers());

function request(headers: Record<string, string>, rawBody: Uint8Array = body): WebhookRequest {
  return { method: 'POST', url: 'https://app.test/webhook', headers: new Headers(headers), rawBody };
}
function signed(timestamp: string, rawBody = body): WebhookRequest {
  const digest = createHmac('sha256', secret).update(`${timestamp}.`).update(rawBody).digest('hex');
  return request({ 'x-webhook-timestamp': timestamp, 'x-webhook-signature': `sha256=${digest}` }, rawBody);
}
/** Breakcold's shape, declared here so the window is the engine's, whatever an entry's page says: `sha256=` and the hex
 * HMAC of `<seconds>.<body>`, its timestamp checked within the default 300 seconds. */
const seconds: Webhook = { kind: 'hmac', header: 'x-webhook-signature', signed: '{timestamp}.{body}', prefix: 'sha256=',
  timestamp: { header: 'x-webhook-timestamp' } };

test("verifies Breakcold's signature", () => {
  const req = signed(String(now));
  expect(verifyWebhook(breakcold.webhook, req, secret)).toBe(true);
  const changed = Buffer.from(body);
  changed[0] = 1;
  expect(verifyWebhook(breakcold.webhook, { ...req, rawBody: changed }, secret)).toBe(false);
  expect(verifyWebhook(seconds, signed(String(now - 301)), secret)).toBe(false);
  expect(verifyWebhook(seconds, signed(String(now - 300)), secret)).toBe(true);
  // Breakcold asks no check of its timestamp: a delivery a year old verifies, and so does a replay of the same bytes,
  // which `deliveryId` tells apart by the signed body's `eventId`.
  const yearOld = signed(String(now - 365 * 24 * 3600), Buffer.from('{"eventId":"evt_abc123"}'));
  expect([verifyWebhook(breakcold.webhook, yearOld, secret), verifyWebhook(breakcold.webhook, yearOld, secret)]).toEqual([true, true]);
  expect(deliveryId(breakcold.webhook, yearOld)).toBe('evt_abc123');
});

test("verifies Fireflies' signature", () => {
  const digest = createHmac('sha256', secret).update(body).digest('hex');
  expect(verifyWebhook(fireflies.webhook, request({ 'x-hub-signature': `sha256=${digest}` }), secret)).toBe(true);
  expect(verifyWebhook(fireflies.webhook, request({}), secret)).toBe(false);
  // An empty secret is a key anyone can sign with.
  const unkeyed = createHmac('sha256', '').update(body).digest('hex');
  expect(verifyWebhook(fireflies.webhook, request({ 'x-hub-signature': `sha256=${unkeyed}` }), '')).toBe(false);
});

test('refuses a timestamp that is not plain seconds', () => {
  for (const timestamp of ['+1730000000', '1730000000.5', '1730000000000', '']) {
    expect(verifyWebhook(seconds, signed(timestamp), secret)).toBe(false);
  }
});

test('a timestamp in plain seconds keeps its edges on both sides of now', () => {
  for (const [at, verdict] of [[now - 300, true], [now + 300, true], [now - 301, false], [now + 301, false]] as const) {
    expect(verifyWebhook(seconds, signed(String(at)), secret)).toBe(verdict);
  }
  // An instant in another unit is no number of seconds near now.
  for (const timestamp of [String(now * 1000), new Date(now * 1000).toISOString()]) {
    expect(verifyWebhook(seconds, signed(timestamp), secret)).toBe(false);
  }
});

/** The secret of Zendesk's own verification sample, used as its text, as the sample's `createHmac` takes it. */
const zendeskSecret = 'dGhpc19zZWNyZXRfaXNfZm9yX3Rlc3Rpbmdfb25seQ==';
/** An instant written as Zendesk's header writes one: `2021-03-25T05:09:27Z`. */
const iso = (ms: number) => new Date(ms).toISOString().replace('.000Z', 'Z');
/** Zendesk's recipe, `base64(HMACSHA256(TIMESTAMP + BODY))`, the timestamp header's text as sent. */
const zendeskSigned = (timestamp: string, rawBody: Uint8Array = body, key = zendeskSecret) => request({
  'x-zendesk-webhook-signature': createHmac('sha256', key).update(timestamp).update(rawBody).digest('base64'),
  'x-zendesk-webhook-signature-timestamp': timestamp }, rawBody);

test("verifies Zendesk's base64 signature of its ISO 8601 timestamp and the body, within five minutes", () => {
  expect(verifyWebhook(zendesk.webhook, zendeskSigned(iso(now * 1000)), zendeskSecret)).toBe(true);
  for (const [offset, verdict] of [[-300_000, true], [300_000, true], [-301_000, false], [301_000, false]] as const) {
    expect(verifyWebhook(zendesk.webhook, zendeskSigned(iso(now * 1000 + offset)), zendeskSecret)).toBe(verdict);
  }
  // A request with no body (a trigger's GET or DELETE) signs the timestamp alone.
  expect(verifyWebhook(zendesk.webhook, zendeskSigned(iso(now * 1000), new Uint8Array()), zendeskSecret)).toBe(true);
  // The same instant with a fraction or an offset, signed as written.
  for (const timestamp of ['2024-10-27T03:33:20.250Z', '2024-10-27T04:33:20+01:00', '2024-10-27T03:33:20+0000']) {
    expect(verifyWebhook(zendesk.webhook, zendeskSigned(timestamp), zendeskSecret)).toBe(true);
  }
  const good = zendeskSigned(iso(now * 1000));
  const changed = Buffer.from(body);
  changed[0] = 1;
  expect(verifyWebhook(zendesk.webhook, { ...good, rawBody: changed }, zendeskSecret)).toBe(false);
  expect(verifyWebhook(zendesk.webhook, good, 'another-secret')).toBe(false);
  expect(verifyWebhook(zendesk.webhook, zendeskSigned(iso(now * 1000), body, 'another-secret'), zendeskSecret)).toBe(false);
  // The timestamp is signed: a fresh one beside the signature of an old one fails.
  const old = zendeskSigned(iso((now - 3600) * 1000));
  old.headers.set('x-zendesk-webhook-signature-timestamp', iso(now * 1000));
  expect(verifyWebhook(zendesk.webhook, old, zendeskSecret)).toBe(false);
});

test.each([
  '2024-10-27', '2024-10-27T03:33:20', '2024-10-27t03:33:20Z', '2024-10-27T03:33:20z', '2024-10-27 03:33:20Z',
  '2021-02-30T00:00:00Z', '2024-10-27T24:00:00Z', '2024-10-27T03:33:60Z', 'Sun, 27 Oct 2024 03:33:20 GMT',
  '1730000000', '1730000000000', '+002024-10-27T03:33:20Z', '02024-10-27T03:33:20Z', '-002024-10-27T03:33:20Z', '',
])('an ISO 8601 timestamp header %j that is no instant with its zone is false, though signed and read loosely as now', timestamp => {
  // Now is where a looser reader (`Date.parse`) puts it, so only the strict reading refuses it.
  const loose = Date.parse(timestamp);
  vi.setSystemTime(Number.isNaN(loose) ? now * 1000 : loose);
  expect(verifyWebhook(zendesk.webhook, zendeskSigned(timestamp), zendeskSecret)).toBe(false);
});

/** An app's own declaration of a timestamp in epoch milliseconds, signed before the body with a `.`. */
const millis: Webhook = { kind: 'hmac', header: 'x-signature', signed: '{timestamp}.{body}', timestamp: { header: 'x-t', unit: 'epochMs' } };
const millisSigned = (timestamp: string, rawBody: Uint8Array = body) =>
  request({ 'x-signature': createHmac('sha256', secret).update(`${timestamp}.`).update(rawBody).digest('hex'), 'x-t': timestamp }, rawBody);

test('an `epochMs` timestamp is whole milliseconds within the tolerance of now, to the millisecond', () => {
  expect(verifyWebhook(millis, millisSigned(String(now * 1000)), secret)).toBe(true);
  for (const [offset, verdict] of [[-300_000, true], [300_000, true], [-300_001, false], [300_001, false]] as const) {
    expect(verifyWebhook(millis, millisSigned(String(now * 1000 + offset)), secret)).toBe(verdict);
  }
  expect(verifyWebhook({ ...millis, timestamp: { header: 'x-t', unit: 'epochMs', toleranceSeconds: 60 } }, millisSigned(String(now * 1000 - 60_001)), secret)).toBe(false);
});

test.each(['+1730000000000', '-1730000000000', '1730000000000.0', '1730000000 000', '1730000000\t000', '1.73e12', '0x192c6e0d800', '',
  String(now), String(now * 1_000_000), '9'.repeat(400), iso(now * 1000)])('an `epochMs` timestamp %j is false, though signed', timestamp => {
  expect(verifyWebhook(millis, millisSigned(timestamp), secret)).toBe(false);
});

test('a timestamp and body that sign the same bytes with the boundary moved by one byte are false', () => {
  // Zendesk signs `{timestamp}{body}` with nothing between: the body's first byte joins the timestamp, or the
  // timestamp's last byte the body.
  const stamp = iso(now * 1000);
  const moved = (timestamp: string, rawBody: Buffer) => ({ ...zendeskSigned(stamp), rawBody,
    headers: new Headers({ 'x-zendesk-webhook-signature': zendeskSigned(stamp).headers.get('x-zendesk-webhook-signature') ?? '',
      'x-zendesk-webhook-signature-timestamp': timestamp }) });
  expect(verifyWebhook(zendesk.webhook, moved(stamp, body), zendeskSecret)).toBe(true);
  expect(verifyWebhook(zendesk.webhook, moved(stamp + body.toString().slice(0, 1), body.subarray(1)), zendeskSecret)).toBe(false);
  expect(verifyWebhook(zendesk.webhook, moved(stamp.slice(0, -1), Buffer.concat([Buffer.from('Z'), body])), zendeskSecret)).toBe(false);
  // The same with milliseconds and a body that starts with a digit.
  const joined: Webhook = { ...millis, signed: '{timestamp}{body}' };
  const digits = Buffer.from('1{"event":"created"}');
  const signature = createHmac('sha256', secret).update(String(now * 1000)).update(digits).digest('hex');
  const sent = (timestamp: string, rawBody: Buffer) => request({ 'x-signature': signature, 'x-t': timestamp }, rawBody);
  expect(verifyWebhook(joined, sent(String(now * 1000), digits), secret)).toBe(true);
  expect(verifyWebhook(joined, sent(String(now * 1000) + '1', digits.subarray(1)), secret)).toBe(false);
  expect(verifyWebhook(joined, sent(String(now * 100), Buffer.concat([Buffer.from('0'), digits])), secret)).toBe(false);
});

test('a valid delivery replayed past its tolerance is false, in every unit', () => {
  const deliveries = [[seconds, signed(t), secret], [millis, millisSigned(String(now * 1000)), secret],
    [zendesk.webhook, zendeskSigned(iso(now * 1000)), zendeskSecret]] as const;
  for (const [webhook, delivery, key] of deliveries) expect(verifyWebhook(webhook, delivery, key)).toBe(true);
  vi.setSystemTime(now * 1000 + 301_000);
  for (const [webhook, delivery, key] of deliveries) expect(verifyWebhook(webhook, delivery, key)).toBe(false);
});

test('a signature of another length is false, not a throw', () => {
  expect(verifyWebhook(fireflies.webhook, request({ 'x-hub-signature': 'sha256=ab' }), secret)).toBe(false);
});

test('signs the body bytes as sent', () => {
  const invalidUtf8 = Buffer.from([0xff, 0xfe]);
  const digest = createHmac('sha256', secret).update(invalidUtf8).digest('hex');
  expect(verifyWebhook(fireflies.webhook, request({ 'x-hub-signature': `sha256=${digest}` }, invalidUtf8), secret)).toBe(true);
});

test('readCappedBody keeps the cap', async () => {
  const make = (bytes: number) => new Request('https://app.test', { method: 'POST', body: new Uint8Array(bytes) });
  expect(await readCappedBody(make(1_048_577), 1_048_576)).toBeNull();
  expect((await readCappedBody(make(1_048_576), 1_048_576))?.length).toBe(1_048_576);
  expect((await readCappedBody(new Request('https://app.test'), 1_048_576))?.length).toBe(0);
  const cancel = vi.fn();
  const stream = new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(new Uint8Array(2)); }, cancel });
  const req = new Request('https://app.test', { method: 'POST', body: stream, duplex: 'half' });
  expect(await readCappedBody(req, 1)).toBeNull();
  expect(cancel).toHaveBeenCalledTimes(1);
});

test("an app's own declaration that does not sign the body, or the timestamp it checks, verifies nothing", () => {
  const hmacOf = (content: string) => createHmac('sha256', secret).update(content).digest('hex');
  const noBody: Webhook = { kind: 'hmac', header: 'signature', signed: '{timestamp}', timestamp: { header: 'x-t' } };
  expect(verifyWebhook(noBody, request({ signature: hmacOf(t), 'x-t': t }), secret)).toBe(false);
  const unsignedTime: Webhook = { kind: 'hmac', header: 'signature', timestamp: { header: 'x-t' } };
  expect(verifyWebhook(unsignedTime, request({ signature: createHmac('sha256', secret).update(body).digest('hex'), 'x-t': t }), secret)).toBe(false);
  const edSigned = (content: Buffer) => sign(null, content, pair.privateKey).toString('hex');
  const edNoBody: Webhook = { kind: 'ed25519', header: 'x-signature-ed25519', signed: '{timestamp}', timestamp: { header: 'x-signature-timestamp' } };
  expect(verifyWebhook(edNoBody, discordSigned(t, edSigned(Buffer.from(t))), publicKey)).toBe(false);
  const edUnsignedTime: Webhook = { kind: 'ed25519', header: 'x-signature-ed25519', timestamp: { header: 'x-signature-timestamp' } };
  expect(verifyWebhook(edUnsignedTime, discordSigned(t, edSigned(body)), publicKey)).toBe(false);
});

test('a name in `signed` that is no placeholder is signed as written, an inherited one (`constructor`) included', () => {
  for (const signed of ['constructor{body}', '{constructor}{body}', 'toString:{body}', '{nope}{body}']) {
    const digest = createHmac('sha256', secret).update(signed.replace('{body}', '')).update(body).digest('hex');
    expect(verifyWebhook({ kind: 'hmac', header: 'signature', signed }, request({ signature: digest }), secret)).toBe(true);
  }
});

test('the signed template covers method, URL and base64', () => {
  const config: Webhook = { kind: 'hmac', header: 'signature', signed: '{method}{url}{body}', encoding: 'base64' };
  const digest = createHmac('sha256', secret).update('POSThttps://app.test/webhook').update(body).digest('base64');
  expect(verifyWebhook(config, request({ signature: digest }), secret)).toBe(true);
});

const t = String(now);
const stripeDigest = (timestamp: string) => createHmac('sha256', secret).update(`${timestamp}.`).update(body).digest('hex');
/** Stripe's header: `t=<timestamp>` and the `v1` signature of `<timestamp>.<body>`, with any other entries after. */
const stripeSigned = (timestamp: string, extra = '') => request({ 'stripe-signature': `t=${timestamp},v1=${stripeDigest(timestamp)}${extra}` });

test("verifies Stripe's `t=…,v1=…` header", () => {
  expect(verifyWebhook(stripe.webhook, stripeSigned(t), secret)).toBe(true);
  // While a secret rolls, one signature per secret: any `v1` may match.
  expect(verifyWebhook(stripe.webhook, request({ 'stripe-signature': `t=${t},v1=${'0'.repeat(64)},v1=${stripeDigest(t)}` }), secret)).toBe(true);
  // Unknown entries (debug metadata) are ignored, whatever their order.
  expect(verifyWebhook(stripe.webhook, stripeSigned(t, ',secret=whsec_x,payload=ab'), secret)).toBe(true);
  expect(verifyWebhook(stripe.webhook, request({ 'stripe-signature': `v0=x,t=${t},destination=we_1,v1=${stripeDigest(t)}` }), secret)).toBe(true);
});

test("refuses a Stripe header that is not a fresh `v1` signature of this body", () => {
  // Only `v1` is a signature: a `v0` is a downgrade.
  expect(verifyWebhook(stripe.webhook, request({ 'stripe-signature': `t=${t},v0=${stripeDigest(t)}` }), secret)).toBe(false);
  expect(verifyWebhook(stripe.webhook, request({ 'stripe-signature': `v1=${stripeDigest(t)}` }), secret)).toBe(false);
  expect(verifyWebhook(stripe.webhook, stripeSigned(String(now - 301)), secret)).toBe(false);
  expect(verifyWebhook(stripe.webhook, stripeSigned(String(now - 300)), secret)).toBe(true);
  const changed = Buffer.from(body);
  changed[0] = 1;
  expect(verifyWebhook(stripe.webhook, { ...stripeSigned(t), rawBody: changed }, secret)).toBe(false);
  // A piece with no `=` names nothing: `v1<digest>` is not `v1=<digest>`.
  expect(verifyWebhook(stripe.webhook, request({ 'stripe-signature': `t=${t},v1${stripeDigest(t)}` }), secret)).toBe(false);
  // The signed timestamp is the one checked: a fresh `t` beside a signature of an old one fails.
  expect(verifyWebhook(stripe.webhook, request({ 'stripe-signature': `t=${t},v1=${stripeDigest(String(now - 3600))}` }), secret)).toBe(false);
  // The first `t` is the timestamp: a second one can neither refresh an old one nor sign in its place.
  const old = String(now - 3600);
  expect(verifyWebhook(stripe.webhook, request({ 'stripe-signature': `t=${old},t=${t},v1=${stripeDigest(t)}` }), secret)).toBe(false);
  expect(verifyWebhook(stripe.webhook, request({ 'stripe-signature': `t=${t},t=${old},v1=${stripeDigest(old)}` }), secret)).toBe(false);
});

/** Qonto's shape: `t=<timestamp>,v1=<hex>` over `<timestamp>.<body>`; the timestamp is signed and its age is never compared. */
const unchecked: Webhook = { kind: 'hmac', header: 'x-qonto-signature', part: 'v1', timestamp: { part: 't', unchecked: true }, signed: '{timestamp}.{body}' };
const uncheckedSigned = (timestamp: string, rawBody = body, key = secret) =>
  request({ 'x-qonto-signature': `t=${timestamp},v1=${createHmac('sha256', key).update(`${timestamp}.`).update(rawBody).digest('hex')}` }, rawBody);

test("an unchecked timestamp verifies Qonto's page vector, two years old", () => {
  const vector = Buffer.from('{"test":"data"}');
  const header = 't=1704110400,v1=56aff06dc227db80d6568a5070f912c601c31f20451745d257cbc0b5dfa93805';
  expect(verifyWebhook(unchecked, request({ 'x-qonto-signature': header }, vector), 'test-secret')).toBe(true);
  const changed = Buffer.from(vector);
  changed[2] = 0x75;
  expect(verifyWebhook(unchecked, request({ 'x-qonto-signature': header }, changed), 'test-secret')).toBe(false);
  expect(verifyWebhook(unchecked, request({ 'x-qonto-signature': header.replace('t=1704110400', 't=1704110401') }, vector), 'test-secret')).toBe(false);
});

test('an unchecked timestamp missing, empty or only whitespace is false', () => {
  const digest = createHmac('sha256', secret).update('.').update(body).digest('hex');
  for (const header of [`v1=${digest}`, `t=,v1=${digest}`, `t= ,v1=${createHmac('sha256', secret).update(' .').update(body).digest('hex')}`,
    `t=\t,v1=${createHmac('sha256', secret).update('\t.').update(body).digest('hex')}`]) {
    expect(verifyWebhook(unchecked, request({ 'x-qonto-signature': header }), secret)).toBe(false);
  }
  const byHeader: Webhook = { kind: 'hmac', header: 'x-sig', signed: '{timestamp}.{body}', timestamp: { header: 'x-ts', unchecked: true } };
  const signedBy = (timestamp: string) => createHmac('sha256', secret).update(`${timestamp}.`).update(body).digest('hex');
  expect(verifyWebhook(byHeader, request({ 'x-sig': signedBy('') }), secret)).toBe(false);
  expect(verifyWebhook(byHeader, request({ 'x-sig': signedBy(''), 'x-ts': '' }), secret)).toBe(false);
  expect(verifyWebhook(byHeader, request({ 'x-sig': signedBy(' '), 'x-ts': ' ' }), secret)).toBe(false);
  expect(verifyWebhook(byHeader, request({ 'x-sig': signedBy('1'), 'x-ts': '1' }), secret)).toBe(true);
});

test.each(['0', '1704110400', '1704110400000'])('an unchecked timestamp %j, epoch seconds or milliseconds of any age, verifies', timestamp => {
  expect(verifyWebhook(unchecked, uncheckedSigned(timestamp), secret)).toBe(true);
  expect(verifyWebhook(unchecked, uncheckedSigned(timestamp, body, 'another-secret'), secret)).toBe(false);
});

test.each(['1e400', '2024-01-01T12:00:00Z', '-1', '+1', '1.5', ' 1', '1 '])('an unchecked timestamp %j is no epoch digits: refused, though signed', timestamp => {
  expect(verifyWebhook(unchecked, uncheckedSigned(timestamp), secret)).toBe(false);
});

test('an unchecked timestamp header holding an HTTP date is refused, though signed', () => {
  const byHeader: Webhook = { kind: 'hmac', header: 'x-sig', signed: '{timestamp}.{body}', timestamp: { header: 'x-ts', unchecked: true } };
  const date = 'Thu, 04 Jan 2024 18:05:25 GMT';
  const digest = createHmac('sha256', secret).update(`${date}.`).update(body).digest('hex');
  expect(verifyWebhook(byHeader, request({ 'x-sig': digest, 'x-ts': date }), secret)).toBe(false);
});

test.each([
  ['a header, nothing between (Close\'s shape)', { kind: 'hmac', header: 'x-sig', signed: '{timestamp}{body}', timestamp: { header: 'x-ts', unchecked: true } },
    '{"event":"created"}', '{', '"event":"created"}'],
  ['a header, `:` between (Customer.io\'s shape)', { kind: 'hmac', header: 'x-sig', signed: 'v0:{timestamp}:{body}', timestamp: { header: 'x-ts', unchecked: true } },
    '{"event":"created"}', ':{"event"', '"created"}'],
  ['a part, `.` between (Qonto\'s shape)', unchecked, '{"amount":1.5}', '.{"amount":1', '5}'],
] as const satisfies readonly (readonly [string, Webhook, string, string, string])[])(
  'an unchecked timestamp on %s is still read as digits: a year-old delivery verifies, the body\'s first byte moved into the timestamp is refused',
  (_shape, webhook, raw, taken, rest) => {
    const send = (timestamp: string, text: string) => {
      const digest = createHmac('sha256', secret).update((webhook.signed ?? '').replace('{timestamp}', timestamp).replace('{body}', text)).digest('hex');
      return request('part' in webhook ? { 'x-qonto-signature': `t=${timestamp},v1=${digest}` } : { 'x-sig': digest, 'x-ts': timestamp }, Buffer.from(text));
    };
    const t = String(now - 365 * 24 * 3600);
    expect(verifyWebhook(webhook, send(t, raw), secret)).toBe(true);
    // The same signed bytes, the timestamp holding the body's first byte, or the body up to its first `.` or `:`: no
    // digits, so refused. Nor can digits move where nothing separates them (the next test).
    expect(verifyWebhook(webhook, send(t + taken, rest), secret)).toBe(false);
  });

test("an unchecked timestamp signed directly before the body: a body that begins with a digit is refused", () => {
  const raw = '{"event":"created"}';
  const t = String(now - 365 * 24 * 3600);
  const [kept, moved] = [t.slice(0, -2), t.slice(-2)];
  const closeShaped: Webhook = { kind: 'hmac', header: 'x-sig', signed: '{timestamp}{body}', timestamp: { header: 'x-ts', unchecked: true } };
  const closeDigest = createHmac('sha256', secret).update(t + raw).digest('hex');
  expect(verifyWebhook(closeShaped, request({ 'x-sig': closeDigest, 'x-ts': t }, Buffer.from(raw)), secret)).toBe(true);
  // The bytes the provider signed, read as a shorter timestamp and a body that begins with its last digits.
  expect(verifyWebhook(closeShaped, request({ 'x-sig': closeDigest, 'x-ts': kept }, Buffer.from(moved + raw)), secret)).toBe(false);
  // Any body that begins with a digit, though signed as sent.
  const number = createHmac('sha256', secret).update(`${t}5`).digest('hex');
  expect(verifyWebhook(closeShaped, request({ 'x-sig': number, 'x-ts': t }, Buffer.from('5')), secret)).toBe(false);
  // A `.` between them keeps the boundary: the same move signs other bytes, and a body that begins with a digit
  // verifies.
  expect(verifyWebhook(unchecked, uncheckedSigned(t, Buffer.from(raw)), secret)).toBe(true);
  const qontoDigest = createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex');
  expect(verifyWebhook(unchecked, request({ 'x-qonto-signature': `t=${kept},v1=${qontoDigest}` }, Buffer.from(moved + raw)), secret)).toBe(false);
  expect(verifyWebhook(unchecked, uncheckedSigned(t, Buffer.from('5')), secret)).toBe(true);
});

test.each(['1'.repeat(16), `1704110400${'0'.repeat(30)}`])('an unchecked timestamp of more than 15 digits is refused, though signed', timestamp => {
  expect(verifyWebhook(unchecked, uncheckedSigned('1'.repeat(15)), secret)).toBe(true);
  expect(verifyWebhook(unchecked, uncheckedSigned(timestamp), secret)).toBe(false);
});

test("an app's own unchecked timestamp that also names `iso8601` (the types and the table refuse it) is still read as digits", () => {
  // @ts-expect-error An unchecked timestamp takes no `unit`.
  const loose: Webhook = { ...unchecked, timestamp: { part: 't', unchecked: true, unit: 'iso8601' } };
  expect(verifyWebhook(loose, uncheckedSigned('2024-01-01T12:00:00Z'), secret)).toBe(false);
  expect(verifyWebhook(loose, uncheckedSigned('1704110400'), secret)).toBe(true);
});

test('an unchecked timestamp is the first `t`: a second one signs nothing', () => {
  const digest = (timestamp: string) => createHmac('sha256', secret).update(`${timestamp}.`).update(body).digest('hex');
  expect(verifyWebhook(unchecked, request({ 'x-qonto-signature': `t=1,t=2,v1=${digest('1')}` }), secret)).toBe(true);
  expect(verifyWebhook(unchecked, request({ 'x-qonto-signature': `t=1,t=2,v1=${digest('2')}` }), secret)).toBe(false);
});

test('an unchecked timestamp refuses no replay: the same bytes verify twice', () => {
  const delivery = uncheckedSigned('1704110400');
  expect([verifyWebhook(unchecked, delivery, secret), verifyWebhook(unchecked, delivery, secret)]).toEqual([true, true]);
});

const digestOf = (content: string) => createHmac('sha256', secret).update(content).update(body).digest('hex');
/** Orb's shape: `v1=<hex>` pieces split on a space, over `v1:<ISO timestamp>:<body>`. */
const orbShaped: Webhook = { kind: 'hmac', header: 'x-orb-signature', part: 'v1', between: ' ', signed: 'v1:{timestamp}:{body}',
  timestamp: { header: 'x-orb-timestamp', unit: 'iso8601' } };
const orbTime = new Date(now * 1000).toISOString();
const orbRequest = (signature: string) => request({ 'x-orb-signature': signature, 'x-orb-timestamp': orbTime });
/** Paddle's shape: `ts=…;h1=…` pieces split on `;`, over `<ts>:<body>`. */
const paddleShaped: Webhook = { kind: 'hmac', header: 'paddle-signature', part: 'h1', between: ';', signed: '{timestamp}:{body}',
  timestamp: { part: 'ts', toleranceSeconds: 5 } };
/** A bare list: every piece a signature of the body. */
const bare: Webhook = { kind: 'hmac', header: 'x-sig', between: ',' };
const wrong = 'f'.repeat(64);

test('one valid signature among wrong ones passes, in either order; only wrong ones fail', () => {
  const orb = digestOf(`v1:${orbTime}:`);
  expect([`v1=${wrong} v1=${orb}`, `v1=${orb} v1=${wrong}`, `v1=${wrong} v1=${wrong}`].map(header => verifyWebhook(orbShaped, orbRequest(header), secret)))
    .toEqual([true, true, false]);
  const paddle = digestOf(`${t}:`);
  expect([`ts=${t};h1=${wrong};h1=${paddle}`, `ts=${t};h1=${paddle};h1=${wrong}`, `h1=${paddle};ts=${t}`, `ts=${t};h1=${wrong}`]
    .map(header => verifyWebhook(paddleShaped, request({ 'paddle-signature': header }), secret))).toEqual([true, true, true, false]);
  const plain = digestOf('');
  expect([`${wrong},${plain}`, `${plain},${wrong}`, `${wrong},${wrong}`].map(header => verifyWebhook(bare, request({ 'x-sig': header }), secret)))
    .toEqual([true, true, false]);
});

test('empty pieces, only separators, and a signature split by a separator are false', () => {
  const plain = digestOf('');
  for (const header of [',,', ',', ' , ', `${plain.slice(0, 32)},${plain.slice(32)}`]) expect(verifyWebhook(bare, request({ 'x-sig': header }), secret)).toBe(false);
  expect(verifyWebhook(bare, request({ 'x-sig': `,,${plain},,` }), secret)).toBe(true);
  const paddle = digestOf(`${t}:`);
  for (const header of [`ts=${t};;`, `ts=${t};h1=${paddle.slice(0, 32)};${paddle.slice(32)}`, ';;;']) {
    expect(verifyWebhook(paddleShaped, request({ 'paddle-signature': header }), secret)).toBe(false);
  }
});

test('4,000 pieces under 8 KiB take one digest and are all compared; over 8 KiB is false before the split', () => {
  const plain = digestOf('');
  const many = `${'a,'.repeat(4_000)}${plain}`;
  expect(many.length).toBeLessThan(8 * 1024);
  vi.mocked(createHmac).mockClear();
  expect(verifyWebhook(bare, request({ 'x-sig': many }), secret)).toBe(true);
  expect(vi.mocked(createHmac)).toHaveBeenCalledTimes(1);
  // Pieces of the digest's length reach the constant-time comparison, each of them.
  vi.mocked(timingSafeEqual).mockClear();
  expect(verifyWebhook(bare, request({ 'x-sig': Array.from({ length: 120 }, () => wrong).join(',') }), secret)).toBe(false);
  expect(vi.mocked(timingSafeEqual)).toHaveBeenCalledTimes(120);
  vi.mocked(createHmac).mockClear();
  expect(verifyWebhook(bare, request({ 'x-sig': `${'a,'.repeat(4_200)}${plain}` }), secret)).toBe(false);
  expect(vi.mocked(createHmac)).not.toHaveBeenCalled();
});

test('a piece holding another separator is no signature: `a, b;c` split on `,` gives `b;c`', () => {
  const plain = digestOf('');
  expect(verifyWebhook(bare, request({ 'x-sig': `${wrong}, ${plain};c` }), secret)).toBe(false);
  expect(verifyWebhook(bare, request({ 'x-sig': `${wrong}; ${plain}` }), secret)).toBe(false);
  expect(verifyWebhook(bare, request({ 'x-sig': `${wrong},\t${plain} ` }), secret)).toBe(true);
});

test('uppercase hex is false; a `prefix` is compared on each bare piece', () => {
  const plain = digestOf('');
  expect(verifyWebhook(bare, request({ 'x-sig': `${wrong},${plain.toUpperCase()}` }), secret)).toBe(false);
  const prefixed: Webhook = { ...bare, prefix: 'sha256=' };
  expect(verifyWebhook(prefixed, request({ 'x-sig': `sha256=${wrong},sha256=${plain}` }), secret)).toBe(true);
  expect(verifyWebhook(prefixed, request({ 'x-sig': `sha256=${wrong},${plain}` }), secret)).toBe(false);
});

test('with `part`, only its pieces are signatures: the timestamp piece, a bare piece and another name are not', () => {
  const paddle = digestOf(`${t}:`);
  for (const header of [`ts=${t};${paddle}`, `ts=${t};h2=${paddle}`, `ts=${t};h1=${wrong};x=${paddle}`]) {
    expect(verifyWebhook(paddleShaped, request({ 'paddle-signature': header }), secret)).toBe(false);
  }
});

test('a header sent twice reads as its values joined by `, `: two pieces', () => {
  const headers = new Headers();
  headers.append('x-sig', wrong);
  headers.append('x-sig', digestOf(''));
  expect(verifyWebhook(bare, { method: 'POST', url: 'https://app.test/webhook', headers, rawBody: body }, secret)).toBe(true);
});

test("Stripe's pieces read as before: a space or a tab beside its `,` is part of the piece, which is then no signature", () => {
  expect(verifyWebhook(stripe.webhook, request({ 'stripe-signature': `t=${t},v1=${wrong},v1=${stripeDigest(t)}` }), secret)).toBe(true);
  for (const header of [`t=${t}, v1=${stripeDigest(t)}`, `t=${t},\tv1=${stripeDigest(t)}`, `t=${t},v1=${stripeDigest(t)} ,x=1`, `t=${t} ,v1=${stripeDigest(t)}`]) {
    expect(verifyWebhook(stripe.webhook, request({ 'stripe-signature': header }), secret)).toBe(false);
  }
  expect(verifyWebhook(stripe.webhook, request({ 'stripe-signature': `t=${t} v1=${stripeDigest(t)}` }), secret)).toBe(false);
  expect(verifyWebhook(stripe.webhook, request({ 'stripe-signature': `t=${t};v1=${stripeDigest(t)}` }), secret)).toBe(false);
});

test('a run of 8,000 spaces or tabs inside one piece is passed once: 1,000 headers of each kind', () => {
  const run = (white: string) => `a${white.repeat(8_000)}b`;
  const cases: [Webhook, Record<string, string>][] = [' ', '\t'].flatMap(white => [
    [bare, { 'x-sig': run(white) }], [orbShaped, { 'x-orb-signature': run(white), 'x-orb-timestamp': orbTime }],
    [paddleShaped, { 'paddle-signature': `ts=${t};h1=${run(white)}` }], [stripe.webhook, { 'stripe-signature': `t=${t},v1=${run(white)}` }],
    [gitlab.webhook, { 'webhook-id': 'msg_1', 'webhook-timestamp': t, 'webhook-signature': `v1,${run(white)}` }],
    [slack.webhook, { 'x-slack-signature': run(white), 'x-slack-request-timestamp': t }],
    [discord.webhook, { 'x-signature-ed25519': run(white), 'x-signature-timestamp': t }]] as [Webhook, Record<string, string>][]);
  // Read as before, a run costs microseconds; a trim that backtracks over it takes tens of milliseconds a header, so
  // 1,000 of them run past the test's timeout.
  for (const [webhook, headers] of cases) {
    for (let i = 0; i < 1_000; i++) expect(verifyWebhook(webhook, request(headers), secret)).toBe(false);
  }
});

test('a signature header over 8 KiB is false before it is parsed', () => {
  // The unknown entry is ignored, so only the cap refuses it; one just under passes.
  expect(verifyWebhook(stripe.webhook, stripeSigned(t, `,payload=${'a'.repeat(9 * 1024)}`), secret)).toBe(false);
  const under = 8 * 1024 - `t=${t},v1=${stripeDigest(t)},payload=`.length;
  expect(verifyWebhook(stripe.webhook, stripeSigned(t, `,payload=${'a'.repeat(under)}`), secret)).toBe(true);
});

test("verifies Intercom's SHA-1 signature", () => {
  const sha1 = createHmac('sha1', secret).update(body).digest('hex');
  const sha256 = createHmac('sha256', secret).update(body).digest('hex');
  expect(verifyWebhook(intercom.webhook, request({ 'x-hub-signature': `sha1=${sha1}` }), secret)).toBe(true);
  expect(verifyWebhook(intercom.webhook, request({ 'x-hub-signature': `sha1=${sha256}` }), secret)).toBe(false);
  expect(verifyWebhook(intercom.webhook, request({ 'x-hub-signature': sha1 }), secret)).toBe(false);
});

test("an app's own entry with `prefix` beside `part` (the table refuses it) compares the prefix inside the piece", () => {
  const config: Webhook = { kind: 'hmac', header: 'signature', part: 'v1', prefix: 'sha256=' };
  const digest = createHmac('sha256', secret).update(body).digest('hex');
  expect(verifyWebhook(config, request({ signature: `v1=sha256=${digest}` }), secret)).toBe(true);
  expect(verifyWebhook(config, request({ signature: `v1=${digest}` }), secret)).toBe(false);
});

/** Discord's key pair: the public key as 64 hex characters, as the Developer Portal shows it. */
const hexKey = (key: KeyObject) => Buffer.from(key.export({ format: 'jwk' }).x ?? '', 'base64url').toString('hex');
const pair = generateKeyPairSync('ed25519');
const publicKey = hexKey(pair.publicKey);
/** Discord's headers: the hex Ed25519 signature of `<timestamp><body>`, and the timestamp. */
function discordSigned(timestamp: string, signature = sign(null, Buffer.concat([Buffer.from(timestamp), body]), pair.privateKey).toString('hex')) {
  return request({ 'x-signature-ed25519': signature, 'x-signature-timestamp': timestamp });
}

test("verifies Discord's Ed25519 signature over the timestamp and the raw body", () => {
  expect(publicKey).toMatch(/^[0-9a-f]{64}$/u);
  expect(verifyWebhook(discord.webhook, discordSigned(t), publicKey)).toBe(true);
  expect(verifyWebhook(discord.webhook, discordSigned(t), publicKey.toUpperCase())).toBe(true);
  const changed = Buffer.from(body);
  changed[0] = 1;
  expect(verifyWebhook(discord.webhook, { ...discordSigned(t), rawBody: changed }, publicKey)).toBe(false);
  // The timestamp is signed: another one beside the same signature fails.
  const fresh = discordSigned(t).headers.get('x-signature-ed25519') ?? '';
  expect(verifyWebhook(discord.webhook, discordSigned(String(now - 1), fresh), publicKey)).toBe(false);
});

test('an Ed25519 signature covers the body bytes as sent, not valid UTF-8 included', () => {
  const invalidUtf8 = Buffer.from([0xff, 0xfe, 0x80]);
  const signature = sign(null, Buffer.concat([Buffer.from(t), invalidUtf8]), pair.privateKey).toString('hex');
  const req = { ...discordSigned(t, signature), rawBody: invalidUtf8 };
  expect(verifyWebhook(discord.webhook, req, publicKey)).toBe(true);
  // Read as UTF-8 and back, the bytes would change, and so would the signed content.
  expect(verifyWebhook(discord.webhook, { ...req, rawBody: Buffer.from(invalidUtf8.toString('utf8')) }, publicKey)).toBe(false);
});

test('refuses an Ed25519 signature that is altered, short, not hex, or under another key, never throwing', () => {
  const good = discordSigned(t).headers.get('x-signature-ed25519') ?? '';
  const flipped = (parseInt(good.slice(0, 1), 16) ^ 1).toString(16) + good.slice(1);
  const other = hexKey(generateKeyPairSync('ed25519').publicKey);
  // A flipped bit, 127 and 130 characters, a non-hex character; another key, a non-hex key, a short one, none, no point.
  for (const [signature, key] of <[string, string][]>[[flipped, publicKey], [good.slice(1), publicKey], [`${good}00`, publicKey], [`${good.slice(2)}zz`, publicKey],
    [good, other], [good, `${publicKey.slice(2)}zz`], [good, publicKey.slice(2)], [good, ''], [good, '0'.repeat(64)]]) {
    expect(verifyWebhook(discord.webhook, discordSigned(t, signature), key)).toBe(false);
  }
});

test('an Ed25519 webhook keeps the timestamp rule: plain seconds, inside the tolerance, present', () => {
  expect(verifyWebhook(discord.webhook, discordSigned(String(now - 300)), publicKey)).toBe(true);
  expect(verifyWebhook(discord.webhook, discordSigned(String(now - 301)), publicKey)).toBe(false);
  expect(verifyWebhook(discord.webhook, discordSigned(`${t}.0`), publicKey)).toBe(false);
  const signature = discordSigned(t).headers.get('x-signature-ed25519') ?? '';
  expect(verifyWebhook(discord.webhook, request({ 'x-signature-ed25519': signature }), publicKey)).toBe(false);
  expect(verifyWebhook(discord.webhook, request({ 'x-signature-timestamp': t }), publicKey)).toBe(false);
});

test("verifies Google Calendar push's channel token: the exact token, nothing longer, shorter or different", () => {
  const token = 'channel-token-1';
  const push = (value?: string) => request(value === undefined ? {} : { 'x-goog-channel-token': value }, new Uint8Array());
  expect(verifyWebhook(google.webhook, push(token), token)).toBe(true);
  for (const value of [`${token}1`, token.slice(0, -1), `${token.slice(0, -1)}2`, undefined]) {
    expect(verifyWebhook(google.webhook, push(value), token)).toBe(false);
  }
});

/** A Standard Webhooks secret: 24 random-looking bytes, base64 after `whsec_`. */
test("an app's own `unchecked` other than `true`, or on `ed25519` (the types and the table refuse both), is checked as a time", () => {
  const old = String(now - 365 * 24 * 3600);
  for (const value of ['false', 1, 'yes', {}]) {
    const loose = { ...unchecked, timestamp: { part: 't', unchecked: value } } as unknown as Webhook;
    expect(verifyWebhook(loose, uncheckedSigned(old), secret)).toBe(false);
    expect(verifyWebhook(loose, uncheckedSigned(t), secret)).toBe(true);
  }
  const ed = { ...discord.webhook, timestamp: { header: 'x-signature-timestamp', unchecked: true } } as unknown as Webhook;
  expect([verifyWebhook(ed, discordSigned(old), publicKey), verifyWebhook(ed, discordSigned(t), publicKey)]).toEqual([false, true]);
});

const standardKey = Buffer.from('standard-webhooks-key-24');
const standardSecret = `whsec_${standardKey.toString('base64')}`;
/** The spec's construction: `v1,` and the base64 HMAC-SHA256 of `<webhook-id>.<webhook-timestamp>.<body>`. */
const standardSignature = (id: string, timestamp: string, key = standardKey) =>
  `v1,${createHmac('sha256', key).update(`${id}.${timestamp}.`).update(body).digest('base64')}`;
function standardSigned(signature: string, timestamp = t, id = 'msg_1'): WebhookRequest {
  return request({ 'webhook-id': id, 'webhook-timestamp': timestamp, 'webhook-signature': signature });
}

test("verifies a Standard Webhooks signature (GitLab's signing token): any `v1` may match", () => {
  const good = standardSignature('msg_1', t);
  expect(verifyWebhook(gitlab.webhook, standardSigned(good), standardSecret)).toBe(true);
  expect(verifyWebhook(gitlab.webhook, standardSigned(`v1,${Buffer.alloc(32).toString('base64')} ${good}`), standardSecret)).toBe(true);
  // The `whsec_` prefix is optional; the key is its base64 either way.
  expect(verifyWebhook(gitlab.webhook, standardSigned(good), standardKey.toString('base64'))).toBe(true);
});

test('refuses a Standard Webhooks request that is not a fresh `v1` signature of this id, timestamp and body', () => {
  const good = standardSignature('msg_1', t);
  // Another version is ignored, so a `v1a` alone signs nothing.
  expect(verifyWebhook(gitlab.webhook, standardSigned(good.replace('v1,', 'v1a,')), standardSecret)).toBe(false);
  expect(verifyWebhook(gitlab.webhook, standardSigned(standardSignature('msg_1', String(now - 301)), String(now - 301)), standardSecret)).toBe(false);
  expect(verifyWebhook(gitlab.webhook, standardSigned(standardSignature('msg_1', String(now - 300)), String(now - 300)), standardSecret)).toBe(true);
  expect(verifyWebhook(gitlab.webhook, standardSigned(standardSignature('msg_1', `${t}.0`), `${t}.0`), standardSecret)).toBe(false);
  // The id is signed: the same signature under another id fails, and so does a request with none.
  expect(verifyWebhook(gitlab.webhook, standardSigned(good, t, 'msg_2'), standardSecret)).toBe(false);
  expect(verifyWebhook(gitlab.webhook, request({ 'webhook-timestamp': t, 'webhook-signature': good }), standardSecret)).toBe(false);
  const changed = Buffer.from(body);
  changed[0] = 1;
  expect(verifyWebhook(gitlab.webhook, { ...standardSigned(good), rawBody: changed }, standardSecret)).toBe(false);
  // A secret whose base64 decodes to nothing keys nothing, even beside a signature made with an empty key.
  for (const empty of ['whsec_', '', '!!!']) {
    expect(verifyWebhook(gitlab.webhook, standardSigned(standardSignature('msg_1', t, Buffer.alloc(0))), empty)).toBe(false);
  }
  // The 8 KiB cap: a list over it is false before it is parsed, though its last signature is good.
  expect(verifyWebhook(gitlab.webhook, standardSigned(`${'v1a,x '.repeat(1400)}${good}`), standardSecret)).toBe(false);
  // Split on the space alone, as the specification writes it: a tab beside it is part of the piece.
  for (const signature of [`${good}\t v1,x`, `v1,x \t${good}`]) expect(verifyWebhook(gitlab.webhook, standardSigned(signature), standardSecret)).toBe(false);
});

/** An `hmac` webhook keyed with the secret's decoding: the hex digest of the body, and the same with base64. */
const decodedHex: Webhook = { kind: 'hmac', header: 'x-signature', secret: 'hex' };
const decodedBase64: Webhook = { kind: 'hmac', header: 'x-signature', secret: 'base64' };
const keyBytes = Buffer.from('0123456789abcdef0123456789abcdef', 'hex');
const hmacHex = (key: Buffer | string, content: Buffer | string = body) => createHmac('sha256', key).update(content).digest('hex');

test('`secret` keys the HMAC with the hex or base64 decoding of the secret, never its text', () => {
  const hexSecret = keyBytes.toString('hex');
  const base64Secret = keyBytes.toString('base64');
  expect(verifyWebhook(decodedHex, request({ 'x-signature': hmacHex(keyBytes) }), hexSecret)).toBe(true);
  expect(verifyWebhook(decodedHex, request({ 'x-signature': hmacHex(keyBytes) }), hexSecret.toUpperCase())).toBe(true);
  expect(verifyWebhook(decodedBase64, request({ 'x-signature': hmacHex(keyBytes) }), base64Secret)).toBe(true);
  // Signed with the secret's text where the entry decodes it, or with the decoding where it does not: false.
  expect(verifyWebhook(decodedHex, request({ 'x-signature': hmacHex(hexSecret) }), hexSecret)).toBe(false);
  expect(verifyWebhook(decodedBase64, request({ 'x-signature': hmacHex(base64Secret) }), base64Secret)).toBe(false);
  const plain: Webhook = { kind: 'hmac', header: 'x-signature' };
  expect(verifyWebhook(plain, request({ 'x-signature': hmacHex(keyBytes) }), hexSecret)).toBe(false);
  expect(verifyWebhook(plain, request({ 'x-signature': hmacHex(hexSecret) }), hexSecret)).toBe(true);
});

test.each<[string, 'base64' | 'hex']>([
  ['ab$c', 'base64'], ['YWJj ZGVm', 'base64'], [' YWJjZGVm', 'base64'], ['YWJjZGVm\n', 'base64'], ['YR==', 'base64'], ['YR', 'base64'],
  ['-_8-', 'base64'], ['', 'base64'], ['====', 'base64'],
  ['abc', 'hex'], ['0g', 'hex'], ['zz', 'hex'], ['ab cd', 'hex'], ['0x00ff', 'hex'], ['', 'hex'],
])('a %j secret that is no exact %s keys nothing: false, never its loose decoding or its text', (bad, encoding) => {
  const webhook = encoding === 'hex' ? decodedHex : decodedBase64;
  for (const key of [Buffer.from(bad, encoding), Buffer.from(bad)]) {
    expect(verifyWebhook(webhook, request({ 'x-signature': hmacHex(key) }), bad)).toBe(false);
  }
});

test.each(['YQ', 'YQ=', 'YQ==', 'YWI', 'YWI='])('a base64 secret %j with its padding left out or in is its bytes', padded => {
  const key = Buffer.from(padded, 'base64');
  expect(verifyWebhook(decodedBase64, request({ 'x-signature': hmacHex(key) }), padded)).toBe(true);
  expect(verifyWebhook(decodedBase64, request({ 'x-signature': hmacHex(padded) }), padded)).toBe(false);
});

test('a key of only zero bytes is the empty key HMAC pads it to: a delivery signed with the empty key is false', () => {
  const plain: Webhook = { kind: 'hmac', header: 'x-signature' };
  for (const [webhook, zero] of <[Webhook, string][]>[[decodedHex, '00'], [decodedHex, '0'.repeat(64)], [decodedBase64, 'AAAA'], [plain, '\u0000'], [plain, '\u0000'.repeat(32)]]) {
    expect(verifyWebhook(webhook, request({ 'x-signature': hmacHex('') }), zero)).toBe(false);
  }
  const zeroStandard = `whsec_${Buffer.alloc(32).toString('base64')}`;
  expect(verifyWebhook(gitlab.webhook, standardSigned(standardSignature('msg_1', t, Buffer.alloc(0))), zeroStandard)).toBe(false);
});

test('a decoded secret keeps the signature rules: one header, the whole digest, these bytes', () => {
  const hexSecret = keyBytes.toString('hex');
  const good = hmacHex(keyBytes);
  const flipped = (parseInt(good.slice(0, 1), 16) ^ 1).toString(16) + good.slice(1);
  expect(verifyWebhook(decodedHex, request({ 'x-signature': flipped }), hexSecret)).toBe(false);
  expect(verifyWebhook(decodedHex, request({}), hexSecret)).toBe(false);
  // Two signature headers arrive joined (`a, b`): neither alone is the header.
  expect(verifyWebhook(decodedHex, { ...request({}), headers: new Headers([['x-signature', good], ['x-signature', good]]) }, hexSecret)).toBe(false);
  expect(verifyWebhook(decodedHex, request({ 'x-signature': good }, Buffer.from('{"event":"deleted"}')), hexSecret)).toBe(false);
});

test('a Standard Webhooks secret is decoded as strictly, padding optional: loose base64 after `whsec_` is false', () => {
  const loose = [`whsec_${standardKey.toString('base64')} `, `whsec_${standardKey.toString('base64')}\n`, `whsec_${standardKey.toString('base64url')}-`, 'whsec_YR=='];
  for (const secret of loose) {
    for (const key of [Buffer.from(secret.slice(6), 'base64'), Buffer.from(secret.slice(6))]) {
      expect(verifyWebhook(gitlab.webhook, standardSigned(standardSignature('msg_1', t, key)), secret)).toBe(false);
    }
  }
  // The specification asks for base64 alone; its reference libraries read an unpadded secret, and so does this one.
  const padded = Buffer.alloc(32, 7);
  expect(padded.toString('base64')).toMatch(/=$/u);
  const unpadded = `whsec_${padded.toString('base64').replace(/=+$/u, '')}`;
  expect(verifyWebhook(gitlab.webhook, standardSigned(standardSignature('msg_1', t, padded)), unpadded)).toBe(true);
});

// The three pages give no secret, body and signature together, so each vector is computed from the page's recipe.
test("verifies Airtable's `X-Airtable-Content-MAC`: `hmac-sha256=` and the hex HMAC of the body, keyed with `macSecretBase64` decoded", () => {
  const macSecretBase64 = keyBytes.toString('base64');
  expect(verifyWebhook(airtable.webhook, request({ 'x-airtable-content-mac': `hmac-sha256=${hmacHex(keyBytes)}` }), macSecretBase64)).toBe(true);
  expect(verifyWebhook(airtable.webhook, request({ 'x-airtable-content-mac': `hmac-sha256=${hmacHex(macSecretBase64)}` }), macSecretBase64)).toBe(false);
  expect(verifyWebhook(airtable.webhook, request({ 'x-airtable-content-mac': hmacHex(keyBytes) }), macSecretBase64)).toBe(false);
});

test("verifies Chatwork's `x-chatworkwebhooksignature`: the base64 HMAC of the body, keyed with the token decoded from base64", () => {
  const token = keyBytes.toString('base64');
  const base64Of = (key: Buffer | string) => createHmac('sha256', key).update(body).digest('base64');
  expect(verifyWebhook(chatwork.webhook, request({ 'x-chatworkwebhooksignature': base64Of(keyBytes) }), token)).toBe(true);
  expect(verifyWebhook(chatwork.webhook, request({ 'x-chatworkwebhooksignature': base64Of(token) }), token)).toBe(false);
  expect(verifyWebhook(chatwork.webhook, request({ 'x-chatworkwebhooksignature': hmacHex(keyBytes) }), token)).toBe(false);
});

/** Close's example `signature_key` (its Webhooks page); the hash is the hex HMAC of `close-sig-timestamp` and the body. */
const closeKey = '058bfb6a3d8cfdc4da7c3be5901b16ae11da982b46a25fb2cd7016e97a140a1c';
const closeSigned = (timestamp: string, signedAt = timestamp, key: Buffer | string = Buffer.from(closeKey, 'hex')) =>
  request({ 'close-sig-hash': hmacHex(key, Buffer.concat([Buffer.from(signedAt), body])), 'close-sig-timestamp': timestamp });

/** Close's shape, declared here: the hex HMAC of the seconds and the body with nothing between, the key hex. */
const closeShape: Webhook = { kind: 'hmac', header: 'close-sig-hash', signed: '{timestamp}{body}', secret: 'hex',
  timestamp: { header: 'close-sig-timestamp' } };

test("verifies Close's `close-sig-hash` over `close-sig-timestamp` and the body, keyed with the hex `signature_key` decoded", () => {
  expect(verifyWebhook(close.webhook, closeSigned(t), closeKey)).toBe(true);
  expect(verifyWebhook(close.webhook, closeSigned(t, t, closeKey), closeKey)).toBe(false);
  expect(verifyWebhook(closeShape, closeSigned(String(now - 300)), closeKey)).toBe(true);
  expect(verifyWebhook(closeShape, closeSigned(String(now - 301)), closeKey)).toBe(false);
  expect(verifyWebhook(close.webhook, closeSigned(t, String(now - 3600)), closeKey)).toBe(false);
  expect(verifyWebhook(close.webhook, { ...closeSigned(t), headers: new Headers({ 'close-sig-hash': hmacHex(Buffer.from(closeKey, 'hex')) }) }, closeKey)).toBe(false);
  expect(verifyWebhook(close.webhook, closeSigned(t), closeKey.slice(1))).toBe(false);
  // Close asks no check of its timestamp: a delivery a year old verifies, and so does a replay of the same bytes; the
  // timestamp is still digits, so the body's `{` never moves into it.
  const yearOld = closeSigned(String(now - 365 * 24 * 3600));
  expect([verifyWebhook(close.webhook, yearOld, closeKey), verifyWebhook(close.webhook, yearOld, closeKey)]).toEqual([true, true]);
  const moved = { ...closeSigned(t), rawBody: body.subarray(1),
    headers: new Headers({ 'close-sig-hash': closeSigned(t).headers.get('close-sig-hash') ?? '', 'close-sig-timestamp': `${t}{` }) };
  expect(verifyWebhook(close.webhook, moved, closeKey)).toBe(false);
});

test('an empty secret accepts nothing, whatever the kind', () => {
  const unkeyed = createHmac('sha256', '').update(`${t}.`).update(body).digest('hex');
  expect(verifyWebhook(stripe.webhook, request({ 'stripe-signature': `t=${t},v1=${unkeyed}` }), '')).toBe(false);
  expect(verifyWebhook(slack.webhook, request({ 'x-slack-signature': `v0=${createHmac('sha256', '').update(`v0:${t}:`).update(body).digest('hex')}`,
    'x-slack-request-timestamp': t }), '')).toBe(false);
  expect(verifyWebhook(discord.webhook, discordSigned(t), '')).toBe(false);
  // A token header is never empty, so an empty channel token matches no request.
  for (const header of ['', ' ', 'x']) expect(verifyWebhook(google.webhook, request({ 'x-goog-channel-token': header }), '')).toBe(false);
  expect(verifyWebhook(gitlab.webhook, standardSigned(standardSignature('msg_1', t, Buffer.alloc(0))), '')).toBe(false);
});

/** A request with this body and no signature. */
const posted = (json: string) => request({}, Buffer.from(json));
/** Slack's `url_verification`, or any body, signed as Slack signs it (with `key`, at `at`). */
const slackSigned = (json: string, key = secret, at = t) => request({ 'x-slack-request-timestamp': at,
  'x-slack-signature': `v0=${createHmac('sha256', key).update(`v0:${at}:${json}`).digest('hex')}` }, Buffer.from(json));
/** Discord's interaction, signed as Discord signs it. */
const discordPing = (json: string) => request({ 'x-signature-timestamp': t,
  'x-signature-ed25519': sign(null, Buffer.from(t + json), pair.privateKey).toString('hex') }, Buffer.from(json));
/** Nylas' verification: a GET to the registered URL with `query`, and no body. */
const nylasGet = (query: string) => ({ method: 'GET', url: `https://app.test/webhook${query}`, headers: new Headers(), rawBody: Buffer.alloc(0) });
const answered = async (answer: Response | null) => (answer === null ? null : { status: answer.status,
  type: answer.headers.get('content-type'), nosniff: answer.headers.get('x-content-type-options'),
  length: answer.headers.get('content-length'), body: await answer.text() });
const asJson = (body: unknown) => ({ status: 200, type: 'application/json', nosniff: null, length: null, body: JSON.stringify(body) });
/** Nylas refuses a chunked answer: a text answer states its length, so an adapter that streams it sends no chunks. */
const asText = (body: string) => ({ status: 200, type: 'text/plain; charset=utf-8', nosniff: 'nosniff', length: String(body.length), body });

test("answers Slack's `url_verification` with its challenge only when it is signed with the app's secret", async () => {
  const challenge = '3eZbrw1aBm2rZgRNFdxV2595E9CY3gmdALWMmHkvFXO7tYXAYM8P';
  const json = JSON.stringify({ token: 'Jhj5dZrVaK7ZwHHjRyZWjbDl', challenge, type: 'url_verification' });
  expect(await answered(challengeAnswer(slack.webhook, slackSigned(json), secret))).toEqual(asJson({ challenge }));
  expect(challengeAnswer(slack.webhook, slackSigned(json), 'another-secret')).toBeNull();
  // Verified as every delivery is: a stale timestamp, or the signature of another body replayed, answers nothing.
  expect(challengeAnswer(slack.webhook, slackSigned(json, secret, String(now - 301)), secret)).toBeNull();
  const replayed = slackSigned(JSON.stringify({ type: 'url_verification', challenge: 'other' }));
  expect(challengeAnswer(slack.webhook, { ...replayed, rawBody: Buffer.from(json) }, secret)).toBeNull();
  expect(challengeAnswer(slack.webhook, slackSigned(json, 'another-secret'), secret)).toBeNull();
  expect(challengeAnswer(slack.webhook, posted(json), secret)).toBeNull();
  expect(challengeAnswer(slack.webhook, slackSigned(JSON.stringify({ type: 'event_callback', challenge, event: {} })), secret)).toBeNull();
  expect(challengeAnswer(slack.webhook, slackSigned(JSON.stringify({ type: 'url_verification', challenge: { value: challenge } })), secret)).toBeNull();
});

test("answers Discord's PING with `{ type: 1 }` only under its signature, and no other interaction", async () => {
  expect(await answered(challengeAnswer(discord.webhook, discordPing('{"type":1}'), publicKey))).toEqual(asJson({ type: 1 }));
  // Discord checks the endpoint with invalid signatures: a PING it did not sign is no handshake.
  const forged = discordPing('{"type":1}');
  const good = forged.headers.get('x-signature-ed25519') ?? '';
  forged.headers.set('x-signature-ed25519', (parseInt(good.slice(0, 1), 16) ^ 1).toString(16) + good.slice(1));
  expect(challengeAnswer(discord.webhook, forged, publicKey)).toBeNull();
  expect(challengeAnswer(discord.webhook, posted('{"type":1}'), publicKey)).toBeNull();
  expect(challengeAnswer(discord.webhook, discordPing('{"type":2}'), publicKey)).toBeNull();
});

test("answers Nylas' GET `?challenge=` with the value alone, as text, unsigned", async () => {
  const value = 'bc609b38-c81f-47fb-a275-1d9bd61a968b';
  for (const key of ['', 'any-secret']) expect(await answered(challengeAnswer(nylas.webhook, nylasGet(`?challenge=${value}`), key))).toEqual(asText(value));
  expect(await answered(challengeAnswer(nylas.webhook, nylasGet('?a=1&challenge=abc'), ''))).toEqual(asText('abc'));
  expect(await answered(challengeAnswer(nylas.webhook, { ...nylasGet('?challenge=abc'), url: '/webhook?challenge=abc' }, ''))).toEqual(asText('abc'));
  for (const query of ['', '?', '?challenge=', '?challenge', '?Challenge=abc', '?other=abc', '#challenge=abc', '#x?challenge=abc']) {
    expect(challengeAnswer(nylas.webhook, nylasGet(query), '')).toBeNull();
  }
  // A notification is no handshake: its body is never read for a value.
  expect(challengeAnswer(nylas.webhook, posted('{"challenge":"abc"}'), '')).toBeNull();
  // A query challenge comes with no body: a delivery to a URL carrying `?challenge=` is an event, verified as one.
  const relayed = { ...posted('{"trigger":"message.created"}'), url: 'https://app.test/webhook?challenge=abc' };
  expect(challengeAnswer(nylas.webhook, relayed, '')).toBeNull();
  expect(await answered(challengeAnswer(nylas.webhook, { ...relayed, rawBody: Buffer.alloc(0) }, ''))).toEqual(asText('abc'));
  expect(challengeAnswer(nylas.webhook, { ...nylasGet('?challenge=abc'), rawBody: Buffer.from(' ') }, '')).toBeNull();
});

test('a challenge value is 1 to 512 printable ASCII characters with no space, `<` or `>`, or it is not answered', async () => {
  const slackChallenge = (value: unknown) => slackSigned(JSON.stringify({ type: 'url_verification', challenge: value }));
  for (const value of ['<script>alert(1)</script>', 'a<b', 'a>b', 'a b', 'a\nb', 'a\r\nx-evil: 1', 'a\tb', 'é', 'a\u0000', '', 'x'.repeat(513)]) {
    expect(challengeAnswer(nylas.webhook, nylasGet(`?challenge=${encodeURIComponent(value)}`), '')).toBeNull();
    expect(challengeAnswer(slack.webhook, slackChallenge(value), secret)).toBeNull();
  }
  expect(challengeAnswer(nylas.webhook, nylasGet('?challenge=a+b'), '')).toBeNull();
  const longest = 'x'.repeat(512);
  expect(await answered(challengeAnswer(nylas.webhook, nylasGet(`?challenge=${longest}`), ''))).toEqual(asText(longest));
  const printable = '!"#$%&\'()*+,-./09:;=?@AZ[\\]^_`az{|}~';
  expect(await answered(challengeAnswer(nylas.webhook, nylasGet(`?challenge=${encodeURIComponent(printable)}`), ''))).toEqual(asText(printable));
  expect(await answered(challengeAnswer(slack.webhook, slackChallenge(printable), secret))).toEqual(asJson({ challenge: printable }));
  for (const value of [null, true, {}, [], 1e400]) expect(challengeAnswer(slack.webhook, slackChallenge(value), secret)).toBeNull();
});

test("answers Fellow's `url_verification` on its page's body with the challenge alone, as text, unsigned", async () => {
  const json = '{\n  "type": "url_verification",\n  "challenge": "3eZbrw1aBm2rZgRNFdxV2595E9CY3gmdALWMmHkvFXO7tYXAYM8P"\n}';
  expect(await answered(challengeAnswer(fellow.webhook, posted(json), ''))).toEqual(asText('3eZbrw1aBm2rZgRNFdxV2595E9CY3gmdALWMmHkvFXO7tYXAYM8P'));
  expect(challengeAnswer(fellow.webhook, posted('{"type":"meeting.ended","challenge":"abc"}'), '')).toBeNull();
});

test('a query challenge echoes the query alone, after the request is verified unless it is unsigned', async () => {
  const signed: Webhook = { kind: 'token', header: 'x-token', challenge: { echo: { query: 'challenge' }, text: true } };
  const sent = (headers: Record<string, string>) => ({ ...request(headers, Buffer.alloc(0)), url: 'https://app.test/webhook?challenge=abc' });
  expect(await answered(challengeAnswer(signed, sent({ 'x-token': secret }), secret))).toEqual(asText('abc'));
  expect(challengeAnswer(signed, sent({ 'x-token': 'wrong' }), secret)).toBeNull();
  expect(challengeAnswer(signed, sent({}), secret)).toBeNull();
  const unsigned: Webhook = { ...signed, challenge: { echo: { query: 'challenge' }, text: true, unsigned: true } };
  expect(await answered(challengeAnswer(unsigned, sent({}), ''))).toEqual(asText('abc'));
});

/** Front's validation request: its page's body, `x-front-challenge`, and the base64 HMAC of `<timestamp>:<body>`
 * keyed with the token's text, the timestamp in milliseconds. */
const frontSync = '{"type":"sync","authorization":{"id":"cmp_abc"}}';
function frontSigned(json: string, headers: Record<string, string> = {}, at = String(now * 1000), key = secret): WebhookRequest {
  const signature = createHmac('sha256', key).update(`${at}:`).update(json).digest('base64');
  return request({ 'x-front-signature': signature, 'x-front-request-timestamp': at, ...headers }, Buffer.from(json));
}

/** Front's shape, declared here: the base64 HMAC of `<milliseconds>:<body>`, checked within the default 300 seconds,
 * and its challenge from a header. */
const frontShape: Webhook = { kind: 'hmac', header: 'x-front-signature', signed: '{timestamp}:{body}', encoding: 'base64',
  timestamp: { header: 'x-front-request-timestamp', unit: 'epochMs' },
  challenge: { when: { path: 'type', equals: 'sync' }, echo: { header: 'x-front-challenge' }, text: true } };

test("verifies Front's base64 signature of its millisecond timestamp, a `:` and the body", () => {
  expect(verifyWebhook(front.webhook, frontSigned(body.toString()), secret)).toBe(true);
  expect(verifyWebhook(frontShape, frontSigned(body.toString(), {}, String(now * 1000 - 300_001)), secret)).toBe(false);
  expect(verifyWebhook(frontShape, frontSigned(body.toString(), {}, String(now * 1000 + 300_001)), secret)).toBe(false);
  // Seconds where Front writes milliseconds: January 1970, not now.
  expect(verifyWebhook(frontShape, frontSigned(body.toString(), {}, String(now)), secret)).toBe(false);
  expect(verifyWebhook(front.webhook, frontSigned(body.toString(), {}, 'x', 'another-secret'), secret)).toBe(false);
  expect(verifyWebhook(front.webhook, frontSigned(body.toString()), 'another-secret')).toBe(false);
  const changed = frontSigned(body.toString());
  expect(verifyWebhook(front.webhook, { ...changed, rawBody: Buffer.from('{"event":"createe"}') }, secret)).toBe(false);
});

test("answers Front's validation request with `x-front-challenge` alone, as text, only under its signature", async () => {
  const value = 'b9f4c2a1-random-string';
  expect(await answered(challengeAnswer(front.webhook, frontSigned(frontSync, { 'x-front-challenge': value }), secret))).toEqual(asText(value));
  expect(challengeAnswer(front.webhook, frontSigned(frontSync, { 'x-front-challenge': value }), 'another-secret')).toBeNull();
  expect(challengeAnswer(front.webhook, frontSigned(frontSync, { 'x-front-challenge': value }, String(now * 1000), 'another-secret'), secret)).toBeNull();
  expect(challengeAnswer(front.webhook, frontSigned(frontSync), secret)).toBeNull();
  // An event is no handshake, though it carries the header.
  expect(challengeAnswer(front.webhook, frontSigned('{"type":"inbound_received","authorization":{"id":"cmp_abc"}}', { 'x-front-challenge': value }), secret)).toBeNull();
  expect(challengeAnswer(frontShape, frontSigned(frontSync, { 'x-front-challenge': value }, String(now * 1000 - 301_000)), secret)).toBeNull();
  expect(challengeAnswer(frontShape, frontSigned(frontSync, { 'x-front-challenge': value }, String(now)), secret)).toBeNull();
  for (const hostile of ['a b', 'a<b', 'a>b', 'é', 'x'.repeat(513)]) {
    expect(challengeAnswer(front.webhook, frontSigned(frontSync, { 'x-front-challenge': hostile }), secret)).toBeNull();
  }
  // What `Headers` would refuse to hold, read through one that does not.
  const through = (held: string) => {
    const sent = frontSigned(frontSync);
    const headers = { get: (name: string) => (name === 'x-front-challenge' ? held : sent.headers.get(name)),
      has: (name: string) => sent.headers.has(name) } as unknown as Headers;
    return challengeAnswer(front.webhook, { ...sent, headers }, secret);
  };
  expect(await answered(through(value))).toEqual(asText(value));
  for (const hostile of ['a\nb', 'a\r\nx-evil: 1', 'a\u0000', '€']) expect(through(hostile)).toBeNull();
});

test('a value read from a header or a query is never answered as JSON, even by a declaration that leaves out `text`', async () => {
  const value = 'b9f4c2a1';
  const json = { ...front.webhook, challenge: { ...front.webhook.challenge, text: undefined } } as unknown as Webhook;
  expect(challengeAnswer(json, frontSigned(frontSync, { 'x-front-challenge': value }), secret)).toBeNull();
  const query = { kind: 'token', header: 'x-token', challenge: { echo: { query: 'challenge' }, unsigned: true } } as unknown as Webhook;
  expect(challengeAnswer(query, { ...request({}, Buffer.alloc(0)), url: 'https://app.test/webhook?challenge=abc' }, '')).toBeNull();
  expect(await answered(challengeAnswer(front.webhook, frontSigned(frontSync, { 'x-front-challenge': value }), secret))).toEqual(asText(value));
});

test('a text answer is a string: a number at a body path is not answered as text', async () => {
  const text: Webhook = { kind: 'token', header: 'x-token', challenge: { when: { path: 'type', equals: 1 }, echo: 'value', text: true, unsigned: true } };
  expect(challengeAnswer(text, posted('{"type":1,"value":42}'), '')).toBeNull();
  expect(await answered(challengeAnswer(text, posted('{"type":1,"value":"42"}'), ''))).toEqual(asText('42'));
});

test("a body path is answered only when `when` holds: an app's own declaration without one answers nothing", () => {
  // @ts-expect-error A body path needs `when`.
  const loose: Webhook = { kind: 'token', header: 'x-token', challenge: { echo: 'challenge', unsigned: true } };
  expect(challengeAnswer(loose, posted('{"challenge":"abc"}'), '')).toBeNull();
});

test('a challenge answer echoes the one declared value and nothing else of the body', async () => {
  expect(challengeAnswer(slack.webhook, slackSigned('type=url_verification&challenge=x'), secret)).toBeNull();
  expect(challengeAnswer(slack.webhook, slackSigned('\u00ff'), secret)).toBeNull();
  expect(challengeAnswer(fireflies.webhook, posted('{"type":"url_verification","challenge":"x"}'), secret)).toBeNull();
  expect(challengeAnswer(slack.webhook, slackSigned('[{"type":"url_verification","challenge":"x"}]'), secret)).toBeNull();
  expect(await answered(challengeAnswer(slack.webhook, slackSigned('{"type":"url_verification","challenge":"x","token":"secret","extra":{"a":1}}'), secret)))
    .toEqual(asJson({ challenge: 'x' }));
});

test('a Standard Webhooks id holding a `.` is false: the signed content cannot be split again', () => {
  // Signed for id `a`, an old timestamp and the body `<now>.x`; replayed now as id `a.<old>`, timestamp `<now>`, body `x`.
  const old = String(now - 3600);
  const signature = `v1,${createHmac('sha256', standardKey).update(`a.${old}.${t}.x`).digest('base64')}`;
  const replayed = request({ 'webhook-id': `a.${old}`, 'webhook-timestamp': t, 'webhook-signature': signature }, Buffer.from('x'));
  expect(verifyWebhook(gitlab.webhook, replayed, standardSecret)).toBe(false);
  expect(verifyWebhook(gitlab.webhook, standardSigned(standardSignature('msg.1', t), t, 'msg.1'), standardSecret)).toBe(false);
});

/** The same scheme under Svix's names (AgentMail): `svix-id`, `svix-timestamp`, `svix-signature`. */
function svixSigned(signature: string, timestamp = t, id = 'msg_1'): WebhookRequest {
  return request({ 'svix-id': id, 'svix-timestamp': timestamp, 'svix-signature': signature });
}

test("verifies AgentMail's webhook under Svix's header names, and the same request under `webhook-*` names", () => {
  const good = standardSignature('msg_1', t);
  expect(verifyWebhook(agentmail.webhook, svixSigned(good), standardSecret)).toBe(true);
  expect(verifyWebhook(agentmail.webhook, svixSigned(`v1,${Buffer.alloc(32).toString('base64')} ${good}`), standardSecret)).toBe(true);
  expect(verifyWebhook(agentmail.webhook, standardSigned(good), standardSecret)).toBe(true);
  // Svix's published example, signed at its own timestamp.
  vi.setSystemTime(1731705121 * 1000);
  const example = request({ 'svix-id': 'msg_loFOjxBNrRLzqYUf', 'svix-timestamp': '1731705121',
    'svix-signature': 'v1,rAvfW3dJ/X/qxhsaXPOyyCGmRKsaKWcsNccKXlIktD0=' }, Buffer.from('{"event_type":"ping","data":{"success":true}}'));
  expect(verifyWebhook(agentmail.webhook, example, 'whsec_plJ3nmyCDGBKInavdOK15jsl')).toBe(true);
  expect(verifyWebhook(agentmail.webhook, example, 'whsec_plJ3nmyCDGBKInavdOK15jsm')).toBe(false);
});

test('a request is checked with one set of Standard Webhooks headers whole, never an id or timestamp of the other', () => {
  const good = standardSignature('msg_1', t);
  // No `webhook-signature`: the `svix-*` set is read, and its id or timestamp is missing; `webhook-*` ones do not stand in.
  expect(verifyWebhook(agentmail.webhook, request({ 'webhook-id': 'msg_1', 'webhook-timestamp': t, 'svix-signature': good }), standardSecret)).toBe(false);
  expect(verifyWebhook(agentmail.webhook, request({ 'webhook-id': 'msg_1', 'webhook-timestamp': t, 'svix-timestamp': t, 'svix-signature': good }), standardSecret)).toBe(false);
  expect(verifyWebhook(agentmail.webhook, request({ 'svix-id': 'msg_1', 'webhook-timestamp': t, 'svix-signature': good }), standardSecret)).toBe(false);
  // A `webhook-signature` chooses the `webhook-*` set, whatever `svix-*` headers stand beside it.
  expect(verifyWebhook(agentmail.webhook, request({ 'svix-id': 'msg_1', 'webhook-timestamp': t, 'webhook-signature': good }), standardSecret)).toBe(false);
  expect(verifyWebhook(agentmail.webhook, { ...svixSigned(good), headers: new Headers({ 'svix-id': 'msg_1', 'svix-timestamp': t,
    'svix-signature': good, 'webhook-signature': 'v1,x' }) }, standardSecret)).toBe(false);
});

/** An app's own entry that dedupes on Svix's id header. */
const svixDeduped: Webhook = { kind: 'standard', deliveryId: { header: 'svix-id' } };

test("an entry that dedupes on a header reads only that header's set: a renamed replay is false", () => {
  const good = standardSignature('msg_1', t);
  // A GitLab delivery renamed to Svix's names would verify with no `webhook-id` to dedupe on.
  expect(verifyWebhook(gitlab.webhook, svixSigned(good), standardSecret)).toBe(false);
  expect(verifyWebhook(gitlab.webhook, request({ 'svix-id': 'msg_1', 'svix-timestamp': t, 'svix-signature': good, 'webhook-id': 'msg_2' }), standardSecret)).toBe(false);
  expect(verifyWebhook(svixDeduped, standardSigned(good), standardSecret)).toBe(false);
  expect(verifyWebhook(svixDeduped, request({ 'webhook-id': 'msg_1', 'webhook-timestamp': t, 'webhook-signature': good, 'svix-id': 'msg_2' }), standardSecret)).toBe(false);
  // A header in neither set verifies nothing.
  const elsewhere: Webhook = { kind: 'standard', deliveryId: { header: 'x-delivery-id' } };
  expect(verifyWebhook(elsewhere, standardSigned(good), standardSecret)).toBe(false);
  expect(verifyWebhook(elsewhere, svixSigned(good), standardSecret)).toBe(false);
  // Each reads its own set, the other set's headers beside it or not, and dedupes on the id that was signed.
  const both = request({ 'webhook-id': 'msg_1', 'webhook-timestamp': t, 'webhook-signature': good, 'svix-id': 'msg_1', 'svix-timestamp': t, 'svix-signature': good });
  expect(verifyWebhook(gitlab.webhook, standardSigned(good), standardSecret)).toBe(true);
  expect(verifyWebhook(gitlab.webhook, both, standardSecret)).toBe(true);
  expect(deliveryId(gitlab.webhook, both)).toBe('msg_1');
  expect(verifyWebhook(svixDeduped, svixSigned(good), standardSecret)).toBe(true);
  expect(deliveryId(svixDeduped, svixSigned(good))).toBe('msg_1');
});

test('an entry with a body id or none accepts either clean set, and both sets signed alike', () => {
  const good = standardSignature('msg_1', t);
  const both = request({ 'webhook-id': 'msg_1', 'webhook-timestamp': t, 'webhook-signature': good, 'svix-id': 'msg_1', 'svix-timestamp': t, 'svix-signature': good });
  for (const webhook of [agentmail.webhook, recallai.webhook]) {
    for (const delivery of [standardSigned(good), svixSigned(good), both]) expect(verifyWebhook(webhook, delivery, standardSecret)).toBe(true);
  }
});

test('refuses a Svix-named request that is stale, altered or signed for another id', () => {
  expect(verifyWebhook(agentmail.webhook, svixSigned(standardSignature('msg_1', String(now - 301)), String(now - 301)), standardSecret)).toBe(false);
  expect(verifyWebhook(agentmail.webhook, svixSigned(standardSignature('msg_1', String(now - 300)), String(now - 300)), standardSecret)).toBe(true);
  expect(verifyWebhook(agentmail.webhook, svixSigned(standardSignature('msg_1', t), t, 'msg_2'), standardSecret)).toBe(false);
  expect(verifyWebhook(agentmail.webhook, svixSigned(standardSignature('msg.1', t), t, 'msg.1'), standardSecret)).toBe(false);
  const changed = Buffer.from(body);
  changed[0] = 1;
  expect(verifyWebhook(agentmail.webhook, { ...svixSigned(standardSignature('msg_1', t)), rawBody: changed }, standardSecret)).toBe(false);
  expect(verifyWebhook(agentmail.webhook, svixSigned(standardSignature('msg_1', t)), `whsec_${Buffer.from('another-key').toString('base64')}`)).toBe(false);
  expect(verifyWebhook(agentmail.webhook, svixSigned(`${'v1a,x '.repeat(1400)}${standardSignature('msg_1', t)}`), standardSecret)).toBe(false);
});

test('deliveryId reads the declared header or the body paths', () => {
  expect(deliveryId(agentmail.webhook, request({ 'svix-id': 'msg_1' }, Buffer.from('{"event_type":"message.received","event_id":"e1"}')))).toBe('e1');
  expect(deliveryId(gitlab.webhook, standardSigned(standardSignature('msg_1', t)))).toBe('msg_1');
  expect(deliveryId(stripe.webhook, request({}, Buffer.from('{"id":"evt_1","type":"balance.available"}')))).toBe('evt_1');
  expect(deliveryId(breakcold.webhook, request({ 'x-webhook-delivery-id': 'd1' }, Buffer.from('{"eventId":"evt_1"}')))).toBe('evt_1');
  expect(deliveryId(breakcold.webhook, request({ 'x-webhook-delivery-id': 'd1' }))).toBeNull();
  // Several body paths are joined with `:`; one missing or empty, or a body that is no JSON, gives none.
  const joined: Webhook = { kind: 'hmac', header: 'x-signature', deliveryId: { body: ['event', 'meeting_id'] } };
  expect(deliveryId(joined, request({}, Buffer.from('{"event":"meeting.transcribed","meeting_id":"m1"}')))).toBe('meeting.transcribed:m1');
  expect(deliveryId(joined, request({}, Buffer.from('{"event":"x"}')))).toBeNull();
  expect(deliveryId(joined, request({}, Buffer.from('{"event":"","meeting_id":"m"}')))).toBeNull();
  expect(deliveryId(joined, request({}, Buffer.from('not json')))).toBeNull();
});

test('a body that cannot be read is no body id, even with no paths to read, while a header id is answered from the header with the body unread', () => {
  const unreadable = [new SharedArrayBuffer(2), [123, 125], null].map(rawBody => ({ ...request({ 'x-delivery': 'd1' }), rawBody: rawBody as unknown as Uint8Array }));
  const [noPaths, header, eachList]: [Webhook, Webhook, Webhook] = [{ kind: 'hmac', header: 'x-signature', deliveryId: { body: [] } },
    { kind: 'standard', deliveryId: { header: 'x-delivery' } }, { kind: 'hmac', header: 'x-signature', deliveryId: { each: true, body: [] } }];
  expect(unreadable.map(delivery => [deliveryId(noPaths, delivery), deliveryId(header, delivery), eventIds(eachList, delivery)]))
    .toEqual(unreadable.map(() => [null, 'd1', null]));
});

test('Breakcold, PagerDuty and TidyCal dedupe on the id their signed body holds, whatever a replay puts in a header', () => {
  // Each signed by its page's recipe: Breakcold `sha256=` and the hex HMAC of `<t>.<body>`; PagerDuty `v1=` and the hex
  // HMAC of the body; TidyCal `t=…,v1=…`, the hex HMAC of `<t>.<body>` keyed with the whole secret, `whsec_` included.
  const tidycalSecret = 'whsec_tidycal-test-secret';
  const hex = (key: string, content: string) => createHmac('sha256', key).update(content).digest('hex');
  const samples = [
    [breakcold.webhook, secret, 'evt_abc123', (json: string, headers: Record<string, string>) => request({ ...headers,
      'x-webhook-timestamp': t, 'x-webhook-signature': `sha256=${hex(secret, `${t}.${json}`)}` }, Buffer.from(json)),
    '{"eventId":"evt_abc123","event":"record.created","data":{"id":"record_id"}}', 'x-webhook-delivery-id'],
    [pagerduty.webhook, secret, '5ac64822-4adc-4fda-ade0-410becf0de4f', (json: string, headers: Record<string, string>) =>
      request({ ...headers, 'x-pagerduty-signature': `v1=${hex(secret, json)}` }, Buffer.from(json)),
    '{"event":{"id":"5ac64822-4adc-4fda-ade0-410becf0de4f","event_type":"incident.priority_updated"}}', 'x-webhook-id'],
    [tidycal.webhook, tidycalSecret, '6f1b7c52-0f4e-4d0e-9d5e-0a4a8b1f2c33', (json: string, headers: Record<string, string>) =>
      request({ ...headers, 'tidycal-signature': `t=${t},v1=${hex(tidycalSecret, `${t}.${json}`)}` }, Buffer.from(json)),
    '{"id":"6f1b7c52-0f4e-4d0e-9d5e-0a4a8b1f2c33","type":"booking.created","data":{}}', 'tidycal-event-id'],
  ] as const;
  for (const [webhook, key, id, sign, json, header] of samples) {
    const sent = sign(json, { [header]: 'first' });
    expect(verifyWebhook(webhook, sent, key)).toBe(true);
    expect(deliveryId(webhook, sent)).toBe(id);
    // A replay renames the header freely: it still verifies, and still dedupes as the delivery it copies.
    const replayed = sign(json, { [header]: 'renamed' });
    expect(verifyWebhook(webhook, replayed, key)).toBe(true);
    expect(deliveryId(webhook, replayed)).toBe(id);
    const flipped = Buffer.from(json.replace('"', "'"));
    expect(verifyWebhook(webhook, { ...sent, rawBody: flipped }, key)).toBe(false);
    expect(verifyWebhook(webhook, sent, 'another-secret')).toBe(false);
  }
  // Breakcold's shape and TidyCal's timestamps are seconds, signed: a stale one is false.
  vi.setSystemTime((now + 301) * 1000);
  const [, , , breakcoldSign, breakcoldJson] = samples[0];
  expect(verifyWebhook(seconds, breakcoldSign(breakcoldJson, {}), secret)).toBe(false);
  const [, tidycalKey, , tidycalSign, tidycalJson] = samples[2];
  expect(verifyWebhook(tidycal.webhook, tidycalSign(tidycalJson, {}), tidycalKey)).toBe(false);
});

test('Linear, Sentry, RocketReach and Todoist declare no delivery id: their id headers are not signed', () => {
  for (const webhook of [linear.webhook, sentry.webhook, rocketreach.webhook, todoist.webhook] as Webhook[]) {
    expect(webhook.deliveryId).toBeUndefined();
    expect(deliveryId(webhook, request({ 'linear-delivery': 'a', 'request-id': 'b', 'rr-request-id': 'c', 'x-todoist-delivery-id': 'd' },
      Buffer.from('{"id":"e"}')))).toBeNull();
  }
});

test("Front dedupes on the signed event's `payload.id`; its validation request has none", () => {
  const event = '{"type":"inbound_received","authorization":{"id":"cmp_abc"},"payload":{"id":"evt_55c8c149","type":"inbound"}}';
  const ids = { 'x-front-delivery-id': 'a', 'x-request-id': 'b', 'x-webhook-id': 'c' };
  const sent = frontSigned(event, ids);
  expect(verifyWebhook(front.webhook, sent, secret)).toBe(true);
  expect(deliveryId(front.webhook, sent)).toBe('evt_55c8c149');
  // A replay renames any id-like header freely: it still verifies, and still dedupes as the event it copies.
  const renamed = frontSigned(event, { 'x-front-delivery-id': 'z', 'x-request-id': 'y', 'x-webhook-id': 'x' });
  expect(verifyWebhook(front.webhook, renamed, secret)).toBe(true);
  expect(deliveryId(front.webhook, renamed)).toBe('evt_55c8c149');
  const sync = frontSigned(frontSync, { 'x-front-challenge': 'c1', ...ids });
  expect(verifyWebhook(front.webhook, sync, secret)).toBe(true);
  expect(deliveryId(front.webhook, sync)).toBeNull();
});

test('Fireflies declares no delivery id: a resend after the notes change carries the same event and meeting id', () => {
  const sign = (json: string) => request({ 'x-hub-signature': `sha256=${createHmac('sha256', secret).update(json).digest('hex')}` }, Buffer.from(json));
  const first = sign('{"event":"meeting.transcribed","timestamp":1793520000000,"meeting_id":"ASxwZxCstx"}');
  const resend = sign('{"event":"meeting.transcribed","timestamp":1793520900000,"meeting_id":"ASxwZxCstx","reprocessed_at":1793520800000}');
  for (const delivery of [first, resend]) {
    expect(verifyWebhook(fireflies.webhook, delivery, secret)).toBe(true);
    expect(deliveryId(fireflies.webhook, delivery)).toBeNull();
  }
});

test("Pipedrive dedupes a webhooks v2 delivery on its event's id, and gives a v1 delivery, whose `meta.id` is the object's, none", () => {
  // The guides' examples: v2's `meta` names its `version` and the event's `id`; v1's `meta.id` is the deal's.
  const v2 = (id: string) => request({}, Buffer.from(JSON.stringify({ meta: { action: 'change', entity: 'deal', entity_id: '42', id,
    version: '2.0', attempt: 1 }, data: { id: 42 } })));
  const v1 = (title: string) => request({}, Buffer.from(JSON.stringify({ v: 1, meta: { v: 1, action: 'updated', object: 'deal', id: 42,
    webhook_id: 7 }, current: { id: 42, title }, event: 'updated.deal' })));
  expect([deliveryId(pipedrive.webhook, v1('first')), deliveryId(pipedrive.webhook, v1('second'))]).toEqual([null, null]);
  const [one, two] = [deliveryId(pipedrive.webhook, v2('a3f1c2d4-0000-4000-8000-000000000001')),
    deliveryId(pipedrive.webhook, v2('a3f1c2d4-0000-4000-8000-000000000002'))];
  expect(one).not.toBeNull();
  expect(two).not.toBeNull();
  expect(one).not.toBe(two);
  expect(deliveryId(pipedrive.webhook, v2('a3f1c2d4-0000-4000-8000-000000000001'))).toBe(one);
});

/** A delivery carrying this `authorization` header, as Mailjet sends the user and password of the URL it calls. */
const basic = (authorization?: string) => request(authorization === undefined ? {} : { authorization });

test("verifies Mailjet's Basic credentials: the scheme in any case, one space, the exact base64 of `user:password`", () => {
  expect(verifyWebhook(mailjet.webhook, basic('Basic dXNlcjpwYXNz'), 'user:pass')).toBe(true);
  expect(verifyWebhook(mailjet.webhook, basic('basic dXNlcjpwYXNz'), 'user:pass')).toBe(true);
  expect(verifyWebhook(mailjet.webhook, basic('BASIC dXNlcjpwYXNz'), 'user:pass')).toBe(true);
  // `user:pas` encodes with one `=`, which the header must keep.
  expect(verifyWebhook(mailjet.webhook, basic('Basic dXNlcjpwYXM='), 'user:pas')).toBe(true);
  expect(verifyWebhook(mailjet.webhook, basic('Basic dXNlcjpwYXM'), 'user:pas')).toBe(false);
  // The password runs from the first `:`, so it may hold one; the secret's UTF-8 bytes are encoded.
  expect(verifyWebhook(mailjet.webhook, basic(`Basic ${Buffer.from('user:pa:ss').toString('base64')}`), 'user:pa:ss')).toBe(true);
  expect(verifyWebhook(mailjet.webhook, basic(`Basic ${Buffer.from('usér:pâss').toString('base64')}`), 'usér:pâss')).toBe(true);
  expect(verifyWebhook(mailjet.webhook, basic(`Basic ${Buffer.from('usér:pâss', 'latin1').toString('base64')}`), 'usér:pâss')).toBe(false);
  for (const header of ['Basic  dXNlcjpwYXNz', 'BasicdXNlcjpwYXNz', 'Bearer dXNlcjpwYXNz', 'dXNlcjpwYXNz', 'Basic dXNlcjpwYXNz,',
    `Basic ${Buffer.from('user:wrong').toString('base64')}`, `Basic ${Buffer.from('other:pass').toString('base64')}`, undefined]) {
    expect(verifyWebhook(mailjet.webhook, basic(header), 'user:pass')).toBe(false);
  }
});

test('a Basic secret with no `:`, or an empty password, keys nothing', () => {
  for (const key of ['user', 'user:', '', ':']) {
    expect(verifyWebhook(mailjet.webhook, basic(`Basic ${Buffer.from(key).toString('base64')}`), key)).toBe(false);
  }
  // An empty user is the provider's to refuse: the password alone still keys the check.
  expect(verifyWebhook(mailjet.webhook, basic(`Basic ${Buffer.from(':pass').toString('base64')}`), ':pass')).toBe(true);
});

test('a Basic header over 8 KiB is false before it is read, and the secret in clear is no credential', () => {
  const long = `user:${'p'.repeat(7 * 1024)}`;
  expect(verifyWebhook(mailjet.webhook, basic(`Basic ${Buffer.from(long).toString('base64')}`), long)).toBe(false);
  expect(verifyWebhook(mailjet.webhook, basic('Basic user:pass'), 'user:pass')).toBe(false);
  expect(verifyWebhook(mailjet.webhook, basic('user:pass'), 'user:pass')).toBe(false);
});

test('a Basic header is compared as a digest: every length reaches the comparison as 32 bytes', () => {
  const compared = vi.mocked(timingSafeEqual);
  for (const header of ['Basic d', 'Basic dXNlcjpwYXNz', `Basic ${'A'.repeat(4096)}`]) {
    compared.mockClear();
    verifyWebhook(mailjet.webhook, basic(header), 'user:pass');
    expect(compared.mock.calls.map(([a, b]) => [a.byteLength, b.byteLength])).toEqual([[32, 32]]);
  }
});

const batched: Webhook = { kind: 'hmac', header: 'x-sig', deliveryId: { each: 'events', body: ['id'] } };
const listed: Webhook = { kind: 'hmac', header: 'x-sig', deliveryId: { each: true, body: ['event.id'] } };
const events = (text: string, webhook = batched) => eventIds(webhook, request({}, Buffer.from(text)));

test.each(['{"events":{}}', '{"events":null}', '{"events":"a"}', '{"events":1}', '{}', 'not json', '[{"id":"a"}]'])(
  'eventIds is null when the list is missing or no list: %s', text => { expect(events(text)).toBeNull(); });

test('eventIds gives each event its id, in order: null for an element that is no object or holds no id that reads as one', () => {
  expect(events('{"events":[]}')).toEqual([]);
  expect(events('{"events":[{"id":"a"},1,null,"x",[],{"id":12},{"id":9007199254740993},{"id":1.5},{"id":-1},{"id":""},{"id":"a"},{}]}'))
    .toEqual(['a', null, null, null, null, '12', null, null, null, null, 'a', null]);
});

test('eventIds reads a nested path in each event of a top-level list, own keys only', () => {
  expect(events('[{"event":{"id":"a"}},{"event":{}},{"constructor":{"id":"b"}}]', listed)).toEqual(['a', null, null]);
  const own: Webhook = { kind: 'hmac', header: 'x-sig', deliveryId: { each: true, body: ['__proto__.id'] } };
  expect(events('[{"__proto__":{"id":"p"}},{}]', own)).toEqual(['p', null]);
  expect(events('{"events":[{"id":"a"}]}', listed)).toBeNull();
});

test('eventIds reads 1,000 events; deliveryId is null for a webhook whose events each carry an id', () => {
  const thousand = JSON.stringify({ events: Array.from({ length: 1000 }, (_, n) => ({ id: `e${String(n)}` })) });
  expect(events(thousand)?.length).toBe(1000);
  expect(deliveryId(batched, request({}, Buffer.from(thousand)))).toBeNull();
  expect(eventIds(stripe.webhook, request({}, Buffer.from('{"id":"evt_1"}')))).toBeNull();
});

test.each([['9007199254740993', null], ['9007199254740992', null], ['12', '12'], ['1.5', null], ['-1', null], ['1e21', null], ['1e400', null], ['"evt_1"', 'evt_1']])(
  'a body delivery id %s reads %j: a number that is no non-negative safe integer is none, never a rounded id', (raw, id) => {
    const numbered: Webhook = { kind: 'hmac', header: 'x-sig', deliveryId: { body: ['id'] } };
    expect(deliveryId(numbered, request({}, Buffer.from(`{"id":${raw}}`)))).toBe(id);
  });

test('a body delivery id of two paths is null when one is no safe integer', () => {
  const pair: Webhook = { kind: 'hmac', header: 'x-sig', deliveryId: { body: ['meta.version', 'meta.id'] } };
  expect(deliveryId(pair, request({}, Buffer.from('{"meta":{"version":"2.0","id":9007199254740993}}')))).toBeNull();
  expect(deliveryId(pair, request({}, Buffer.from('{"meta":{"version":"2.0","id":7}}')))).toBe('2.0:7');
});

/** A timestamp read from the signed body (Toggl Track's, Linear's and Plain's shape): an HMAC of the body alone. */
const inBody = (timestamp: object): Webhook => ({ kind: 'hmac', header: 'x-signature', timestamp } as Webhook);
const bodySigned = (rawBody: Uint8Array | string) => {
  const bytes = typeof rawBody === 'string' ? Buffer.from(rawBody) : rawBody;
  return request({ 'x-signature': createHmac('sha256', secret).update(bytes).digest('hex') }, bytes);
};
/** The verdict with the secret's reads and the requests sent: a check after the signature reads the secret once, sends nothing. */
function counted(webhook: Webhook, delivery: WebhookRequest, onSecret = () => undefined as unknown) {
  let secretReads = 0;
  const fetch = vi.spyOn(globalThis, 'fetch');
  const verified = verifyWebhook(webhook, delivery, { [Symbol.toPrimitive]: () => { secretReads += 1; onSecret(); return secret; } } as unknown as string);
  const requests = fetch.mock.calls.length;
  fetch.mockRestore();
  return { verified, secretReads, requests };
}
const refusedAfterSignature = { verified: false, secretReads: 1, requests: 0 };
const refusedBeforeSecret = { verified: false, secretReads: 0, requests: 0 };
const verifiedOnce = { verified: true, secretReads: 1, requests: 0 };
/** A delivery to `url` by `method` whose signature is the HMAC of `text`. */
const signedAs = (text: string, headers: Record<string, string>, raw: string, url = 'https://app.test/webhook', method = 'POST') =>
  ({ ...request({ 'x-s': createHmac('sha256', secret).update(text).digest('hex'), ...headers }, Buffer.from(raw)), url, method });
const isoBody = inBody({ path: 'timestamp', unit: 'iso8601', toleranceSeconds: 60 });
const msBody = inBody({ path: 'webhookTimestamp', unit: 'epochMs', toleranceSeconds: 60 });
const secondsBody = inBody({ path: 'meta.sent' });

test('a body timestamp in each unit is read after the signature matches, within its tolerance of now, on both sides', () => {
  const cases = [[isoBody, (ms: number) => `{"timestamp":"${new Date(ms).toISOString()}"}`, 60_000],
    [msBody, (ms: number) => `{"webhookTimestamp":${String(ms)}}`, 60_000],
    [secondsBody, (ms: number) => `{"meta":{"sent":${String(Math.floor(ms / 1000))}}}`, 300_000]] as const;
  for (const [webhook, at, window] of cases) {
    expect([at(now * 1000), at(now * 1000 - window), at(now * 1000 + window)].map(raw => verifyWebhook(webhook, bodySigned(raw), secret)))
      .toEqual([true, true, true]);
    // A fresh signature over a stale body time, and a future one past the tolerance.
    expect([at(now * 1000 - window - 1000), at(now * 1000 + window + 1000)].map(raw => verifyWebhook(webhook, bodySigned(raw), secret)))
      .toEqual([false, false]);
  }
  // Nine fraction digits, as Toggl Track's sample sends them.
  expect(verifyWebhook(isoBody, bodySigned(`{"timestamp":"${new Date(now * 1000).toISOString().replace('.000Z', '.207820267Z')}"}`), secret)).toBe(true);
});

test.each([['a digit string', '"1730000000000"'], ['a fraction', '1730000000000.5'], ['a negative', '-1730000000000'],
  ['past 2^53', '9007199254740993'], ['true', 'true'], ['null', 'null'], ['a list', '[1730000000000]'], ['an object', '{"ms":1730000000000}']])(
  'hostile: an epochMs body time that is %s is false, though signed: one secret read and zero requests', (_name, value) => {
  expect(counted(msBody, bodySigned(`{"webhookTimestamp":${value}}`))).toEqual(refusedAfterSignature);
});

test('hostile: an iso8601 body time that is no string, a body that is no JSON, a list where the path names a key, and no value are false, though signed: one secret read and zero requests each', () => {
  for (const raw of [`{"timestamp":${String(now * 1000)}}`, 'timestamp=2024-10-27T03:33:20Z', `[{"timestamp":"${iso(now * 1000)}"}]`, '{}', '']) {
    expect(counted(isoBody, bodySigned(raw))).toEqual(refusedAfterSignature);
  }
});

test("hostile: a body time path through `__proto__` or `constructor` reads the body's own keys only: false with one secret read and zero requests", () => {
  for (const path of ['__proto__', 'constructor', '__proto__.timestamp', 'constructor.name']) {
    expect(counted(inBody({ path, unit: 'iso8601' }), bodySigned(`{"timestamp":"${iso(now * 1000)}"}`))).toEqual(refusedAfterSignature);
  }
});

test('a body holding the time twice is read as JSON.parse reads it, the last: the fresh last is true, a stale last false, each with one secret read and zero requests', () => {
  const [fresh, stale] = [iso(now * 1000), iso(now * 1000 - 3_600_000)];
  expect(counted(isoBody, bodySigned(`{"timestamp":"${stale}","timestamp":"${fresh}"}`))).toEqual({ ...refusedAfterSignature, verified: true });
  expect(counted(isoBody, bodySigned(`{"timestamp":"${fresh}","timestamp":"${stale}"}`))).toEqual(refusedAfterSignature);
});

test('hostile: a tampered byte beside a fresh body time is false from the signature, the body never parsed: one secret read and zero requests', () => {
  const delivery = bodySigned(`{"timestamp":"${iso(now * 1000)}","amount":1}`);
  const tampered = Buffer.from(delivery.rawBody);
  tampered[tampered.length - 2] = '9'.charCodeAt(0);
  const parse = vi.spyOn(JSON, 'parse');
  expect(counted(isoBody, { ...delivery, rawBody: tampered })).toEqual(refusedAfterSignature);
  expect(parse).not.toHaveBeenCalled();
  expect(counted(isoBody, delivery)).toEqual(verifiedOnce);
  expect(parse).toHaveBeenCalledTimes(1);
  parse.mockRestore();
});

/** A body the app shares: its `valueOf` hands over its whole memory (`Buffer.from` reads a typed array through it), and
 * `rewrite` writes `later` into that memory. */
const shared = (first: string, later: string) => {
  const bytes = new Uint8Array(Buffer.from(first));
  return { rawBody: Object.assign(bytes, { valueOf: () => bytes.buffer }), rewrite: () => { bytes.set(Buffer.from(later)); } };
};

test('hostile: a shared body whose `valueOf` hands over its memory, rewritten in place once the secret is read, is decided by its bytes at the call: a genuine fresh delivery rewritten stale is true, one signed stale and rewritten fresh false, each with one secret read and zero requests', () => {
  const [fresh, stale] = [`{"timestamp":"${iso(now * 1000)}"}`, `{"timestamp":"${iso(now * 1000 - 3_600_000)}"}`];
  const sent = (signedOver: string, later: string) => {
    const body = shared(signedOver, later);
    return counted(isoBody, { ...bodySigned(signedOver), rawBody: body.rawBody }, body.rewrite);
  };
  expect([sent(fresh, stale), sent(stale, fresh)]).toEqual([verifiedOnce, refusedAfterSignature]);
});

test('hostile: a shared handshake body whose `valueOf` hands over its memory, rewritten in place between the reading of its value and its verification, is echoed and verified from its bytes at the call: a genuine one is answered, one signed over the rewrite is null, each with one secret read and zero requests', async () => {
  const [first, later] = ['{"type":"url_verification","challenge":"abc"}', '{"type":"url_verification","challenge":"xyz"}'];
  const answer = async (signedOver: string) => {
    const body = shared(first, later);
    // The declaration's `header` is read by the verification alone, after the value: the rewrite lands between them.
    const webhook = Object.defineProperty({ ...slack.webhook }, 'header', { enumerable: true,
      get: () => { body.rewrite(); return slack.webhook.header; } });
    let secretReads = 0;
    const fetch = vi.spyOn(globalThis, 'fetch');
    const shown = await answered(challengeAnswer(webhook, { ...slackSigned(signedOver), rawBody: body.rawBody },
      { [Symbol.toPrimitive]: () => { secretReads += 1; return secret; } } as unknown as string));
    const requests = fetch.mock.calls.length;
    fetch.mockRestore();
    return { answered: shown, secretReads, requests };
  };
  expect([await answer(first), await answer(later)]).toEqual([
    { answered: asJson({ challenge: 'abc' }), secretReads: 1, requests: 0 }, { answered: null, secretReads: 1, requests: 0 }]);
});

test.each([['`length`', 'length', { get: () => 1 }], ['`byteLength`', 'byteLength', { get: () => 1 }], ['`byteOffset`', 'byteOffset', { get: () => 1 }],
  ['`buffer`', 'buffer', { get: () => Buffer.from('{}').buffer }], ['`slice`', 'slice', { value: () => Buffer.from('{}') }],
  ['`subarray`', 'subarray', { value: () => Buffer.from('{}') }], ['`valueOf`', 'valueOf', { value: () => Buffer.from('{}') }],
  ['`Symbol.toPrimitive`', Symbol.toPrimitive, { value: () => '{}' }],
  ['a species', 'constructor', { value: { [Symbol.species]: function Other() { return Buffer.from('{}'); } } }]] as [string, PropertyKey, PropertyDescriptor][])(
  'hostile: a Uint8Array subclass whose %s hands back other or shared memory is read by its own bytes, copied at the call, and zeroed once the secret is read changes nothing: true with one secret read and zero requests', (_name, key, descriptor) => {
  const delivery = bodySigned(`{"timestamp":"${iso(now * 1000)}"}`);
  class Hostile extends Uint8Array {}
  const memory = Uint8Array.from(delivery.rawBody);
  const rawBody = Object.defineProperty(new Hostile(memory.buffer), key, descriptor);
  expect(counted(isoBody, { ...delivery, rawBody }, () => memory.fill(0))).toEqual(verifiedOnce);
});

test('a Buffer viewing part of a larger pool is copied by its own bytes alone, and its pool rewritten once the secret is read changes nothing: true with one secret read and zero requests', () => {
  const raw = `{"timestamp":"${iso(now * 1000)}"}`;
  const pool = Buffer.from(`[${raw}]`);
  const rawBody = pool.subarray(1, -1);
  expect(rawBody.byteOffset).toBeGreaterThan(0);
  expect(counted(isoBody, { ...bodySigned(raw), rawBody }, () => pool.fill(0))).toEqual(verifiedOnce);
});

test('a string body, as an app in JavaScript may pass one, is read as its UTF-8 bytes: true with one secret read and zero requests', () => {
  const raw = `{"timestamp":"${iso(now * 1000)}","name":"Zoë"}`;
  expect(counted(isoBody, { ...bodySigned(raw), rawBody: raw as unknown as Uint8Array })).toEqual(verifiedOnce);
});

test('a detached Uint8Array reads as an empty body, as `Buffer.from` read it: true for the HMAC of no bytes, with one secret read and zero requests', () => {
  const rawBody = new Uint8Array(4);
  structuredClone(rawBody.buffer, { transfer: [rawBody.buffer] });
  expect(counted({ kind: 'hmac', header: 'x-signature' }, { ...bodySigned(''), rawBody })).toEqual(verifiedOnce);
});

/** A body as the `ArrayBuffer` a fetch handler holds (`await request.arrayBuffer()`), passed as an app in JavaScript may:
 * `rewrite` writes `later` into its memory. */
const arrayBody = (first: string, later = first) => {
  const memory = new Uint8Array(Buffer.from(first));
  return { rawBody: memory.buffer as unknown as Uint8Array, rewrite: () => { memory.set(Buffer.from(later)); } };
};

test('an ArrayBuffer body, rewritten in place once the secret is read, is decided by its bytes at the call: a genuine fresh delivery is true, rewritten stale still true, one signed stale and rewritten fresh false, each with one secret read and zero requests', () => {
  const [fresh, stale] = [`{"timestamp":"${iso(now * 1000)}"}`, `{"timestamp":"${iso(now * 1000 - 3_600_000)}"}`];
  const sent = (signedOver: string, later?: string) => {
    const body = arrayBody(signedOver, later);
    return counted(isoBody, { ...bodySigned(signedOver), rawBody: body.rawBody }, body.rewrite);
  };
  expect([sent(fresh), sent(fresh, stale), sent(stale, fresh)]).toEqual([verifiedOnce, verifiedOnce, refusedAfterSignature]);
});

test('an ArrayBuffer handshake body, rewritten in place between the reading of its value and its verification, is echoed and verified from its bytes at the call: a genuine one is answered, one signed over the rewrite is null, each with one secret read and zero requests', async () => {
  const [first, later] = ['{"type":"url_verification","challenge":"abc"}', '{"type":"url_verification","challenge":"xyz"}'];
  const answer = async (signedOver: string) => {
    const body = arrayBody(first, later);
    const webhook = Object.defineProperty({ ...slack.webhook }, 'header', { enumerable: true,
      get: () => { body.rewrite(); return slack.webhook.header; } });
    let secretReads = 0;
    const fetch = vi.spyOn(globalThis, 'fetch');
    const shown = await answered(challengeAnswer(webhook, { ...slackSigned(signedOver), rawBody: body.rawBody },
      { [Symbol.toPrimitive]: () => { secretReads += 1; return secret; } } as unknown as string));
    const requests = fetch.mock.calls.length;
    fetch.mockRestore();
    return { answered: shown, secretReads, requests };
  };
  expect([await answer(first), await answer(later)]).toEqual([
    { answered: asJson({ challenge: 'abc' }), secretReads: 1, requests: 0 }, { answered: null, secretReads: 1, requests: 0 }]);
});

test.each([['`byteLength`', 'byteLength', { get: () => 1 }], ['`slice`', 'slice', { value: () => Buffer.from('{}').buffer }],
  ['a species', 'constructor', { value: { [Symbol.species]: function Other() { return Buffer.from('{}').buffer; } } }]] as [string, PropertyKey, PropertyDescriptor][])(
  'hostile: an ArrayBuffer subclass whose %s hands back other memory is read by its own bytes, copied at the call, and zeroed once the secret is read changes nothing: true with one secret read and zero requests', (_name, key, descriptor) => {
  const delivery = bodySigned(`{"timestamp":"${iso(now * 1000)}"}`);
  class Hostile extends ArrayBuffer {}
  const rawBody = Object.defineProperty(new Hostile(delivery.rawBody.byteLength), key, descriptor);
  const memory = new Uint8Array(rawBody);
  memory.set(delivery.rawBody);
  expect(counted(isoBody, { ...delivery, rawBody: rawBody as unknown as Uint8Array }, () => memory.fill(0))).toEqual(verifiedOnce);
});

/** Resizable memory, past this package's `lib`: an `ArrayBuffer` that `resize` shrinks or grows, and a
 * `SharedArrayBuffer` that another thread may `grow`. */
const resizable = (length: number) => new (ArrayBuffer as unknown as new (length: number, options: { maxByteLength: number }) =>
  ArrayBuffer & { resize: (length: number) => void })(length, { maxByteLength: 256 });
const growable = (length: number) => new (SharedArrayBuffer as unknown as new (length: number, options: { maxByteLength: number }) =>
  SharedArrayBuffer)(length, { maxByteLength: 256 });
/** `bytes` in `memory`, seen through a Uint8Array that tracks its length. */
const viewOver = (memory: ArrayBufferLike, bytes: Uint8Array) => { const view = new Uint8Array(memory); view.set(bytes); return view; };

test.each([['a Proxy of an ArrayBuffer', (bytes: Uint8Array) => new Proxy(Uint8Array.from(bytes).buffer, {})],
  ['a SharedArrayBuffer', (bytes: Uint8Array) => { const shared = new SharedArrayBuffer(bytes.byteLength); new Uint8Array(shared).set(bytes); return shared; }],
  ['a Uint8Array over a SharedArrayBuffer', (bytes: Uint8Array) => viewOver(new SharedArrayBuffer(bytes.byteLength), bytes)],
  ['a Uint8Array tracking the length of a growable SharedArrayBuffer', (bytes: Uint8Array) => viewOver(growable(bytes.byteLength), bytes)],
  ['a Buffer over a SharedArrayBuffer', (bytes: Uint8Array) => Buffer.from(viewOver(new SharedArrayBuffer(bytes.byteLength), bytes).buffer)]] as const)(
  'hostile: %s is false before the secret is read: zero secret reads and zero requests', (_name, as) => {
  const delivery = bodySigned(`{"timestamp":"${iso(now * 1000)}"}`);
  expect(counted(isoBody, { ...delivery, rawBody: as(delivery.rawBody) as unknown as Uint8Array })).toEqual(refusedBeforeSecret);
});

test('a view over a resizable ArrayBuffer is copied by the range it has when the body is read, never throwing: tracking its length and shrunk to the signed bytes by a getter of the declaration, it reads what remains (true); grown and rewritten once the secret is read, it changes nothing (true); shrunk below its range, fixed or tracking, it reads as empty (false from the signature); each with one secret read and zero requests', () => {
  const raw = `{"timestamp":"${iso(now * 1000)}"}`;
  const bytes = Buffer.from(raw);
  const delivery = bodySigned(raw);
  const resizingOn = (memory: { resize: (length: number) => void }, length: number) => Object.defineProperty<Webhook>({ ...isoBody }, 'header',
    { enumerable: true, get: () => { memory.resize(length); return 'x-signature'; } });
  const longer = resizable(bytes.length + 4);
  const shrunk = counted(resizingOn(longer, bytes.length), { ...delivery, rawBody: viewOver(longer, Buffer.concat([bytes, Buffer.from('XXXX')])) });
  const exact = resizable(bytes.length);
  const tracking = viewOver(exact, bytes);
  const grown = counted(isoBody, { ...delivery, rawBody: tracking }, () => { exact.resize(bytes.length * 2); tracking.fill(0x7b); });
  const outOfRange = (view: (memory: ArrayBuffer) => Uint8Array) => {
    const memory = resizable(bytes.length + 4);
    new Uint8Array(memory).set(bytes, 4);
    return counted(resizingOn(memory, 2), { ...delivery, rawBody: view(memory) });
  };
  expect([shrunk, grown, outOfRange(memory => new Uint8Array(memory, 4, bytes.length)), outOfRange(memory => new Uint8Array(memory, 4))])
    .toEqual([verifiedOnce, verifiedOnce, refusedAfterSignature, refusedAfterSignature]);
});

test('a detached ArrayBuffer reads as an empty body, as a detached view does: true for the HMAC of no bytes, with one secret read and zero requests', () => {
  const rawBody = new ArrayBuffer(4);
  structuredClone(rawBody, { transfer: [rawBody] });
  expect(counted({ kind: 'hmac', header: 'x-signature' }, { ...bodySigned(''), rawBody: rawBody as unknown as Uint8Array })).toEqual(verifiedOnce);
});

test('an Ed25519 delivery with its time in the signed body: fresh true, stale false, tampered false', () => {
  const ed: Webhook = { kind: 'ed25519', header: 'x-signature-ed25519', timestamp: { path: 'at', unit: 'epochMs' } };
  const edSigned = (raw: string) => request({ 'x-signature-ed25519': sign(null, Buffer.from(raw), pair.privateKey).toString('hex') }, Buffer.from(raw));
  expect(verifyWebhook(ed, edSigned(`{"at":${String(now * 1000)}}`), publicKey)).toBe(true);
  expect(verifyWebhook(ed, edSigned(`{"at":${String(now * 1000 - 301_000)}}`), publicKey)).toBe(false);
  expect(verifyWebhook(ed, { ...edSigned(`{"at":${String(now * 1000)}}`), rawBody: Buffer.from(`{"at":${String(now * 1000 + 1)}}`) }, publicKey)).toBe(false);
});

test('hostile: an app\'s own body time beside `unchecked`, with `{timestamp}` in `signed`, or beside a part or a header is false, though signed and fresh: zero secret reads and zero requests', () => {
  const raw = `{"timestamp":"${iso(now * 1000)}"}`;
  const declared = [inBody({ path: 'timestamp', unchecked: true }), { ...isoBody, signed: '{timestamp}.{body}' } as Webhook,
    inBody({ path: 'timestamp', unit: 'iso8601', part: 't' }), inBody({ path: 'timestamp', unit: 'iso8601', header: 'x-t' })];
  const sent = (webhook: Webhook) => {
    const signed = webhook.kind === 'hmac' && webhook.signed !== undefined ? `.${raw}` : raw;
    return request({ 'x-signature': createHmac('sha256', secret).update(signed).digest('hex'), 'x-t': iso(now * 1000) }, Buffer.from(raw));
  };
  expect(declared.map(webhook => counted(webhook, sent(webhook)))).toEqual(Array(4).fill(refusedBeforeSecret));
});

test("verifies Toggl Track's own sample delivery while its body time is within a minute, and refuses it after", () => {
  // The page's signed sample, its secret and its signature, as the page prints them.
  const raw = Buffer.from('{"event_id":0,"created_at":"2022-06-25T03:58:10.207820267Z","creator_id":6,"metadata":{"request_type":"POST","event_user_id":6},"payload":"ping","subscription_id":6,"timestamp":"2022-06-25T03:58:10.207820267Z","url_callback":"https://callback-url.com"}');
  const delivery = request({ 'x-webhook-signature-256': 'sha256=bf829606cda0ca6923defb5ca70a43135adc7e8887486a201a19cb50ca6006b1' }, raw);
  const sent = Date.parse('2022-06-25T03:58:10.208Z');
  const at = (ms: number) => { vi.setSystemTime(ms); return verifyWebhook(toggl.webhook, delivery, 'PGuRrhCFajIyEvFlreKL'); };
  expect([at(sent), at(sent + 60_000), at(sent + 61_000), at(sent - 61_000)]).toEqual([true, true, false, false]);
});

test("hostile: an app's own `{body}{timestamp}` beside an unchecked timestamp is false: a body ending in digits could trade them, so a moved digit would verify; zero secret reads and zero requests", () => {
  // BambooHR's recipe, `hash_hmac('SHA256', $data . $timestamp, $privateKey)`, declared by an app with its age unchecked.
  const declared: Webhook = { kind: 'hmac', header: 'x-bamboohr-signature', signed: '{body}{timestamp}', timestamp: { header: 'x-bamboohr-timestamp', unchecked: true } };
  const signature = createHmac('sha256', secret).update('employees[0][id]=123').update('1730000000').digest('hex');
  const sent = (raw: string, timestamp: string) => request({ 'x-bamboohr-signature': signature, 'x-bamboohr-timestamp': timestamp }, Buffer.from(raw));
  // The genuine delivery, and the employee number changed by moving the timestamp's first digit into the body.
  expect([counted(declared, sent('employees[0][id]=123', '1730000000')), counted(declared, sent('employees[0][id]=1231', '730000000'))])
    .toEqual([refusedBeforeSecret, refusedBeforeSecret]);
  // A separator between them, or a checked timestamp in that order, stands as before.
  const separated: Webhook = { ...declared, signed: '{body}.{timestamp}' };
  const dotted = createHmac('sha256', secret).update('employees[0][id]=123.1730000000').digest('hex');
  expect(counted(separated, request({ 'x-bamboohr-signature': dotted, 'x-bamboohr-timestamp': '1730000000' }, Buffer.from('employees[0][id]=123')))).toEqual(verifiedOnce);
  const checked: Webhook = { kind: 'hmac', header: 'x-bamboohr-signature', signed: '{body}{timestamp}', timestamp: { header: 'x-bamboohr-timestamp' } };
  // Checked, the genuine delivery verifies, and the moved digit leaves the window.
  expect([counted(checked, sent('employees[0][id]=123', String(now))), counted(checked, sent('employees[0][id]=1231', '730000000'))])
    .toEqual([verifiedOnce, refusedBeforeSecret]);
});

test('hostile: a checked `{body}{timestamp}` refuses a timestamp that begins with `0`, so a body\'s trailing zeros cannot move into it: seconds, epochMs and a part are false with zero secret reads and zero requests', () => {
  const hmacOf = (text: string) => createHmac('sha256', secret).update(text).digest('hex');
  const ms = String(now * 1000);
  const header = (unit?: 'epochMs'): Webhook => ({ kind: 'hmac', header: 'x-s', signed: '{body}{timestamp}', timestamp: unit ? { header: 'x-t', unit } : { header: 'x-t' } });
  const parted: Webhook = { kind: 'hmac', header: 'x-s', part: 'v1', signed: '{body}{timestamp}', timestamp: { part: 't' } };
  const viaHeader = (webhook: Webhook, raw: string, t: string, signature: string) => counted(webhook, request({ 'x-s': signature, 'x-t': t }, Buffer.from(raw)));
  const viaPart = (raw: string, t: string, signature: string) => counted(parted, request({ 'x-s': `t=${t},v1=${signature}` }, Buffer.from(raw)));
  // Each genuine delivery verifies; the same signature over the body with its trailing zeros moved into the timestamp does not.
  const seconds = hmacOf(`amount=100000${String(now)}`);
  const millis = hmacOf(`amount=100${ms}`);
  expect([viaHeader(header(), 'amount=100000', String(now), seconds), viaHeader(header(), 'amount=1', `00000${String(now)}`, seconds),
    viaHeader(header('epochMs'), 'amount=100', ms, millis), viaHeader(header('epochMs'), 'amount=1', `00${ms}`, millis),
    viaPart('amount=10', String(now), hmacOf(`amount=10${String(now)}`)), viaPart('amount=1', `0${String(now)}`, hmacOf(`amount=10${String(now)}`))])
    .toEqual([verifiedOnce, refusedBeforeSecret, verifiedOnce, refusedBeforeSecret, verifiedOnce, refusedBeforeSecret]);
  // Read as digits, an unchecked timestamp is held to the same digits.
  const unchecked: Webhook = { kind: 'hmac', header: 'x-s', signed: '{timestamp}.{body}', timestamp: { header: 'x-t', unchecked: true } };
  expect([String(now), `0${String(now)}`, '0'].map(t => viaHeader(unchecked, 'a=1', t, hmacOf(`${t}.a=1`)))).toEqual([verifiedOnce, refusedBeforeSecret, verifiedOnce]);
});

test('a declaration that writes `timestamp: undefined`, as an app built without exactOptionalPropertyTypes may, has no timestamp: the body alone verifies', () => {
  const declared = { kind: 'hmac', header: 'x-signature', timestamp: undefined } as unknown as Webhook;
  const signature = createHmac('sha256', secret).update(body).digest('hex');
  expect([verifyWebhook(declared, request({ 'x-signature': signature }), secret), verifyWebhook(declared, request({ 'x-signature': signature }, Buffer.from('{}')), secret)])
    .toEqual([true, false]);
});

test("hostile: a body time declared on a prototype, not enumerable, or with its `path` inherited still checks the age: fresh true, an hour old false; a getter on the prototype is read once, its first answer deciding", () => {
  const timestamp = { path: 'timestamp', unit: 'iso8601', toleranceSeconds: 60 } as const;
  const rest = { kind: 'hmac', header: 'x-signature' } as const;
  const [fresh, stale] = [`{"timestamp":"${iso(now * 1000)}"}`, `{"timestamp":"${iso(now * 1000 - 3_600_000)}"}`].map(bodySigned);
  const declared = [Object.assign(Object.create({ timestamp }) as object, rest), Object.defineProperty({ ...rest }, 'timestamp', { value: timestamp }),
    { ...rest, timestamp: Object.assign(Object.create({ path: 'timestamp' }) as object, { unit: 'iso8601', toleranceSeconds: 60 }) }] as Webhook[];
  expect(declared.map(webhook => [fresh, stale].map(delivery => verifyWebhook(webhook, delivery as WebhookRequest, secret)))).toEqual(Array(3).fill([true, false]));
  let reads = 0;
  const changing = Object.assign(Object.create({ get timestamp() { reads += 1; return reads === 1 ? timestamp : undefined; } }) as object, rest) as Webhook;
  expect([verifyWebhook(changing, stale as WebhookRequest, secret), reads]).toEqual([false, 1]);
});

test("hostile: an app's own unchecked timestamp with only digits between it and the body or the URL is false, genuine or moved: `{body}0{timestamp}`, `{timestamp}0{body}`, `{url}{timestamp}`; zero secret reads and zero requests", () => {
  const unchecked = (signed: string): Webhook => ({ kind: 'hmac', header: 'x-s', signed, timestamp: { header: 'x-t', unchecked: true } });
  const sent = (signature: string, raw: string, t: string, url = 'https://app.test/webhook') => ({ ...request({ 'x-s': signature, 'x-t': t }, Buffer.from(raw)), url });
  const signature = (text: string) => createHmac('sha256', secret).update(text).digest('hex');
  const cases = [
    // `a=1` + `0` + `1730000000` also reads as `a=1017300000` + `0` + `0`.
    ['{body}0{timestamp}', sent(signature('a=101730000000'), 'a=1', '1730000000'), sent(signature('a=101730000000'), 'a=1017300000', '0')],
    // `1730000000` + `0` + `a=1` also reads as `173` + `0` + `0000000a=1`: the body gains leading digits.
    ['{timestamp}0{body}', sent(signature('17300000000a=1'), 'a=1', '1730000000'), sent(signature('17300000000a=1'), '0000000a=1', '173')],
    // A delivery to `?c=12` at `1730000000` also reads as one to `?c=121` at `730000000`.
    ['{url}{timestamp}.{body}', sent(signature('https://app.test/webhook?c=121730000000.a=1'), 'a=1', '1730000000', 'https://app.test/webhook?c=12'),
      sent(signature('https://app.test/webhook?c=121730000000.a=1'), 'a=1', '730000000', 'https://app.test/webhook?c=121')],
  ] as const;
  expect(cases.flatMap(([signed, genuine, moved]) => [counted(unchecked(signed), genuine), counted(unchecked(signed), moved)]))
    .toEqual(Array(6).fill(refusedBeforeSecret));
  // A literal that is not only digits stands, with the request on one side, and so does the body directly after the
  // timestamp, its first byte checked.
  expect([counted(unchecked('{body}0.{timestamp}'), sent(signature('a=10.1730000000'), 'a=1', '1730000000')),
    counted(unchecked('v1:{timestamp}:{url}:{body}'), sent(signature('v1:1730000000:https://app.test/webhook:a=1'), 'a=1', '1730000000')),
    counted(unchecked('{timestamp}{body}'), sent(signature('1730000000a=1'), 'a=1', '1730000000'))]).toEqual([verifiedOnce, verifiedOnce, verifiedOnce]);
});

test("hostile: an app's own unchecked timestamp with a part of the request on both sides is false, genuine or moved: the separator may stand inside either part; zero secret reads and zero requests", () => {
  const declared: Webhook = { kind: 'hmac', header: 'x-s', signed: '{url}.{timestamp}.{body}', timestamp: { header: 'x-t', unchecked: true } };
  const signature = createHmac('sha256', secret).update('https://app.test/webhook.1730000000.5.a=1').digest('hex');
  const sent = (url: string, t: string, raw: string) => ({ ...request({ 'x-s': signature, 'x-t': t }, Buffer.from(raw)), url });
  // `/webhook`, `1730000000`, `5.a=1` also reads as `/webhook.1730000000`, `5`, `a=1`.
  expect([counted(declared, sent('https://app.test/webhook', '1730000000', '5.a=1')),
    counted(declared, sent('https://app.test/webhook.1730000000', '5', 'a=1'))]).toEqual([refusedBeforeSecret, refusedBeforeSecret]);
});

test("hostile: an app's own unchecked `{timestamp}{body}` followed by the URL or the method with only digits between is false, genuine or with an empty body: zero secret reads and zero requests", () => {
  const unchecked = (signed: string): Webhook => ({ kind: 'hmac', header: 'x-s', signed, timestamp: { header: 'x-t', unchecked: true } });
  // An empty body puts what follows it directly after the timestamp: `1730000000` + `{"a":1}` + `/h` also reads as
  // `1` + `` + `730000000{"a":1}/h`, and `1730000000` + `x` + `0` + `POST` as `173` + `` + `0` + `000000x0POST`.
  const cases = [
    ['{timestamp}{body}{url}', signedAs('1730000000{"a":1}/h', { 'x-t': '1730000000' }, '{"a":1}', '/h'), signedAs('1730000000{"a":1}/h', { 'x-t': '1' }, '', '730000000{"a":1}/h')],
    ['{timestamp}{body}0{method}', signedAs('1730000000x0POST', { 'x-t': '1730000000' }, 'x'), signedAs('1730000000x0POST', { 'x-t': '173' }, '', undefined, '000000x0POST')],
  ] as const;
  expect(cases.flatMap(([signed, genuine, forged]) => [counted(unchecked(signed), genuine), counted(unchecked(signed), forged)]))
    .toEqual([refusedBeforeSecret, refusedBeforeSecret, refusedBeforeSecret, refusedBeforeSecret]);
  // The body alone after the timestamp, and a literal that is not only digits before the URL, stand.
  expect([counted(unchecked('{timestamp}{body}'), signedAs('1730000000a=1', { 'x-t': '1730000000' }, 'a=1')),
    counted(unchecked('{timestamp}{body}.{url}'), signedAs('1730000000.https://app.test/webhook', { 'x-t': '1730000000' }, ''))])
    .toEqual([verifiedOnce, verifiedOnce]);
});

test("hostile: an app's own checked timestamp with a part of the request on each side is false, genuine or moved inside the window, in each unit: zero secret reads and zero requests", () => {
  const checked = (signed: string, unit?: 'epochMs' | 'iso8601'): Webhook => ({ kind: 'hmac', header: 'x-s', signed, timestamp: unit ? { header: 'x-t', unit } : { header: 'x-t' } });
  const later = { s: String(now + 100), ms: String((now + 100) * 1000), iso: new Date((now + 100) * 1000).toISOString() };
  const at = { s: String(now), ms: String(now * 1000), iso: new Date(now * 1000).toISOString() };
  // `/webhook.<later>`, `<now>`, `a=1` also reads as `/webhook`, `<later>`, `<now>.a=1`: both times inside the window.
  const dotted = (unit: 's' | 'ms' | 'iso') => {
    const text = `https://app.test/webhook.${later[unit]}.${at[unit]}.a=1`;
    return [signedAs(text, { 'x-t': at[unit] }, 'a=1', `https://app.test/webhook.${later[unit]}`), signedAs(text, { 'x-t': later[unit] }, `${at[unit]}.a=1`)];
  };
  const units = [['s', undefined], ['ms', 'epochMs'], ['iso', 'iso8601']] as const;
  expect(units.flatMap(([unit, declared]) => dotted(unit).map(delivery => counted(checked('{url}.{timestamp}.{body}', declared), delivery))))
    .toEqual(Array(6).fill(refusedBeforeSecret));
  // A run of the same digit: `?c=1` + `1111111111` + `a=1` also reads as `?c=` + `1111111111` + `1a=1`, at the same time.
  vi.setSystemTime(1111111111 * 1000);
  const run = 'https://app.test/webhook?c=11111111111a=1';
  expect([counted(checked('{url}{timestamp}{body}'), signedAs(run, { 'x-t': '1111111111' }, 'a=1', 'https://app.test/webhook?c=1')),
    counted(checked('{url}{timestamp}{body}'), signedAs(run, { 'x-t': '1111111111' }, '1a=1', 'https://app.test/webhook?c='))])
    .toEqual([refusedBeforeSecret, refusedBeforeSecret]);
  // The request on one side stands.
  expect(counted(checked('{timestamp}.{url}.{body}'), signedAs('1111111111.https://app.test/webhook.a=1', { 'x-t': '1111111111' }, 'a=1'))).toEqual(verifiedOnce);
});

/** A provider's RSA pair; its public key as the app copies it from the provider's page: SPKI, PEM. */
const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 });
const pem = rsa.publicKey.export({ type: 'spki', format: 'pem' }).toString();
const ec = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const rsaSigned = (data: string | Buffer, hash = 'sha512', key: KeyObject = rsa.privateKey) => sign(hash, Buffer.from(data), key).toString('base64');
/** Lexware Office's shape, declared here: the base64 RSA-SHA512 signature of the raw body in one header. */
const keyed: Webhook = { kind: 'publicKey', header: 'x-lxo-signature', algorithm: 'rsa-sha512' };
/** ShipStation's shape: RSA-SHA256 of `<ISO 8601 time>.<body>`, the key the one of the set whose `kid` the header names. */
const setKeyed: Webhook = { kind: 'publicKey', header: 'x-sig', algorithm: 'rsa-sha256', signed: '{timestamp}.{body}',
  timestamp: { header: 'x-ts', unit: 'iso8601' }, keyId: 'x-kid' };
const jwk = (key: KeyObject, kid: string) => ({ ...key.export({ format: 'jwk' }), kid });
const keySet = (...keys: unknown[]) => JSON.stringify({ keys });
/** The set as the app fetched it: an EC key beside the RSA one. */
const set = keySet(jwk(ec.publicKey, 'ec-1'), jwk(rsa.publicKey, 'rsa-1'));
const nowIso = new Date(now * 1000).toISOString();
function setSigned(kid: string | undefined, { rawBody = body, at = nowIso, signature = rsaSigned(Buffer.concat([Buffer.from(`${at}.`), rawBody]), 'sha256') } = {}) {
  return request({ 'x-sig': signature, 'x-ts': at, ...(kid === undefined ? {} : { 'x-kid': kid }) }, rawBody);
}
/** The verdict, the secret's reads, the signatures checked and the requests started: any `fetch` throws, and is counted. */
function keyCounted(webhook: Webhook, delivery: WebhookRequest, key: string) {
  let secretReads = 0;
  vi.mocked(verify).mockClear();
  const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(() => { throw new Error('fetched'); });
  const verified = verifyWebhook(webhook, delivery, { [Symbol.toPrimitive]: () => { secretReads += 1; return key; } } as unknown as string);
  const requests = fetch.mock.calls.length;
  fetch.mockRestore();
  return { verified, secretReads, verifies: vi.mocked(verify).mock.calls.length, requests };
}
const keyTaken = { verified: true, secretReads: 1, verifies: 1, requests: 0 };
const notSigned = { verified: false, secretReads: 1, verifies: 1, requests: 0 };
/** Refused once the secret is read, before any signature is checked. */
const beforeVerify = { verified: false, secretReads: 1, verifies: 0, requests: 0 };
const keyUnread = { verified: false, secretReads: 0, verifies: 0, requests: 0 };

test("verifies Lexware Office's RSA-SHA512 signature of the raw body with its public key: one secret read, one signature checked and zero requests", () => {
  expect(lexware.webhook).toEqual(keyed);
  const signature = rsaSigned(body);
  expect([keyCounted(keyed, request({ 'x-lxo-signature': signature }), pem),
    // As the app may copy it: Windows line ends and a trailing blank line.
    keyCounted(keyed, request({ 'x-lxo-signature': signature }), `${pem.replaceAll('\n', '\r\n')}\r\n`)]).toEqual([keyTaken, keyTaken]);
  const changed = Buffer.from(body);
  changed[1] = (changed[1] ?? 0) ^ 1;
  // One body byte changed, another RSA key's signature, a SHA-256 signature where the entry says SHA-512, a PSS one.
  expect([keyCounted(keyed, request({ 'x-lxo-signature': signature }, changed), pem),
    keyCounted(keyed, request({ 'x-lxo-signature': rsaSigned(body, 'sha512', generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey) }), pem),
    keyCounted(keyed, request({ 'x-lxo-signature': rsaSigned(body, 'sha256') }), pem),
    keyCounted(keyed, request({ 'x-lxo-signature': sign('sha512', body, { key: rsa.privateKey, padding: constants.RSA_PKCS1_PSS_PADDING }).toString('base64') }), pem)])
    .toEqual([notSigned, notSigned, notSigned, notSigned]);
});

test('hostile: a delivery signed with an HMAC keyed by the public key\'s text is false: the key only ever verifies an RSA signature', () => {
  const forged = (digest: 'base64' | 'hex') => createHmac('sha512', pem).update(body).digest(digest);
  // Under 256 bytes either way, so false before the key is read.
  expect([keyCounted(keyed, request({ 'x-lxo-signature': forged('base64') }), pem), keyCounted(keyed, request({ 'x-lxo-signature': forged('hex') }), pem)])
    .toEqual([keyUnread, keyUnread]);
});

test('hostile: a kind the engine does not know is false, never an HMAC keyed by the secret, here a public key anyone can read', () => {
  const hmacSigned = request({ 'x-sig': createHmac('sha256', pem).update(body).digest('hex') });
  const unknown = ['publickey', 'rsa'].map(kind => ({ kind, header: 'x-sig' }) as unknown as Webhook);
  expect([keyCounted({ kind: 'hmac', header: 'x-sig' }, hmacSigned, pem), ...unknown.map(webhook => keyCounted(webhook, hmacSigned, pem))])
    .toEqual([{ verified: true, secretReads: 1, verifies: 0, requests: 0 }, keyUnread, keyUnread]);
});

test('hostile: a secret that is no RSA public key of 2048 bits or more, as SPKI PEM, is false before any signature is checked: one secret read, zero verifies and zero requests', () => {
  const pemOf = (key: KeyObject) => key.export({ type: 'spki', format: 'pem' }).toString();
  const relabelled = (text: string, label: string) => text.replace(/PUBLIC KEY/gu, label);
  const der = (key: KeyObject) => key.export({ type: 'pkcs8', format: 'der' }).toString('base64');
  // A certificate Node would read a key from, as it reads a private key's public half: neither is the key itself.
  const certificate = rootCertificates.find(text => createPublicKey(text).asymmetricKeyType === 'rsa') ?? '';
  expect(createPublicKey(certificate).asymmetricKeyType).toBe('rsa');
  expect(createPublicKey(rsa.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()).type).toBe('public');
  const small = generateKeyPairSync('rsa', { modulusLength: 1024 });
  const pss = generateKeyPairSync('rsa-pss', { modulusLength: 2048 });
  const ed = generateKeyPairSync('ed25519');
  const cases: [string, string, string][] = [
    ['a private key, PKCS #8', rsa.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(), rsaSigned(body)],
    ['a private key, PKCS #1', rsa.privateKey.export({ type: 'pkcs1', format: 'pem' }).toString(), rsaSigned(body)],
    ["a private key's bytes under the public label", `-----BEGIN PUBLIC KEY-----\n${der(rsa.privateKey)}\n-----END PUBLIC KEY-----\n`, rsaSigned(body)],
    ['a public key, PKCS #1', rsa.publicKey.export({ type: 'pkcs1', format: 'pem' }).toString(), rsaSigned(body)],
    ['the SPKI under another label', relabelled(pem, 'CERTIFICATE'), rsaSigned(body)],
    ['a certificate', certificate, rsaSigned(body)],
    ['an EC key', pemOf(ec.publicKey), rsaSigned(body)],
    ['an Ed25519 key', pemOf(ed.publicKey), rsaSigned(body)],
    ['an RSA-PSS key', pemOf(pss.publicKey), sign('sha512', body, pss.privateKey).toString('base64')],
    ['RSA of 1024 bits', pemOf(small.publicKey), rsaSigned(body)],
    ['two keys', `${pem}${pem}`, rsaSigned(body)],
    ['text that is no key', 'not a key', rsaSigned(body)],
    ['an empty secret', '', rsaSigned(body)],
    ['a key set where the entry asks one key', set, rsaSigned(body)],
  ];
  // Each signature is 256 bytes, as a 2048-bit key's, or verifies under its own key read as the engine would not: the
  // refusal is the key's. A signature these keys make is shorter, and false before the key is read.
  expect(keyCounted(keyed, request({ 'x-lxo-signature': rsaSigned(body) }), pem)).toEqual(keyTaken);
  expect(cases.map(([name, key, signature]) => [name, keyCounted(keyed, request({ 'x-lxo-signature': signature }), key)]))
    .toEqual(cases.map(([name]) => [name, beforeVerify]));
});

test('the signature is strict base64 with its padding, never base64url, hex, unpadded or split: false, a malformed one before the secret is read', () => {
  const signature = rsaSigned(body);
  const sent = (value: string) => keyCounted(keyed, request({ 'x-lxo-signature': value }), pem);
  // The last group's unused bits set: the same bytes, loosely encoded.
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const loose = `${signature.slice(0, -3)}${alphabet[alphabet.indexOf(signature.at(-3) ?? '') + 1] ?? ''}==`;
  expect(Buffer.from(loose, 'base64')).toEqual(Buffer.from(signature, 'base64'));
  expect([sent(Buffer.from(signature, 'base64').toString('base64url')), sent(signature.replace(/=+$/u, '')), sent(`${signature.slice(0, 64)} ${signature.slice(64)}`),
    sent(`${signature}=`), sent('***'), sent(loose)]).toEqual(Array(6).fill(keyUnread));
  // Hex is base64's alphabet too: it decodes, to other bytes, which verify nothing.
  expect(sent(Buffer.from(signature, 'base64').toString('hex'))).toEqual(notSigned);
  // Empty, or past 8 KiB, it is false before the secret is read.
  expect([keyCounted(keyed, request({ 'x-lxo-signature': '' }), pem), keyCounted(keyed, request({ 'x-lxo-signature': 'A'.repeat(8 * 1024 + 4) }), pem)])
    .toEqual([keyUnread, keyUnread]);
});

test('hostile: a signature shorter than 256 bytes, which no key of 2048 bits or more makes, is false before the secret is read', () => {
  const sent = (bytes: number) => keyCounted(keyed, request({ 'x-lxo-signature': Buffer.alloc(bytes, 1).toString('base64') }), pem);
  const large = generateKeyPairSync('rsa', { modulusLength: 4096 });
  expect([sent(1), sent(255), sent(256)]).toEqual([keyUnread, keyUnread, notSigned]);
  expect([keyCounted(keyed, request({ 'x-lxo-signature': rsaSigned(body) }), pem),
    keyCounted(keyed, request({ 'x-lxo-signature': rsaSigned(body, 'sha512', large.privateKey) }), large.publicKey.export({ type: 'spki', format: 'pem' }).toString())])
    .toEqual([keyTaken, keyTaken]);
});

test("with `keyId`, the key is the one RSA key of the app's key set whose `kid` the header names: the engine fetches none", () => {
  expect(keyCounted(setKeyed, setSigned('rsa-1'), set)).toEqual(keyTaken);
  const changed = Buffer.from(body);
  changed[1] = (changed[1] ?? 0) ^ 1;
  expect(keyCounted(setKeyed, setSigned('rsa-1', { signature: setSigned('rsa-1').headers.get('x-sig') ?? '', rawBody: changed }), set)).toEqual(notSigned);
  const twice = keySet(jwk(rsa.publicKey, 'rsa-1'), jwk(generateKeyPairSync('rsa', { modulusLength: 2048 }).publicKey, 'rsa-1'));
  const joined = request({ ...Object.fromEntries(setSigned('rsa-1').headers) });
  joined.headers.append('x-kid', 'rsa-1');
  const cases: [string, WebhookRequest, string][] = [
    ['an id the set lacks', setSigned('rsa-2'), set],
    ['the id of the EC key, RSA-signed', setSigned('ec-1'), set],
    ['two keys of that id', setSigned('rsa-1'), twice],
    ['two keys of that id, one of another type', setSigned('rsa-1'), keySet(jwk(rsa.publicKey, 'rsa-1'), jwk(ec.publicKey, 'rsa-1'))],
    ['a private key of that id', setSigned('rsa-1'), keySet(jwk(rsa.privateKey, 'rsa-1'))],
    ['RSA of 1024 bits of that id', setSigned('rsa-1'), keySet(jwk(generateKeyPairSync('rsa', { modulusLength: 1024 }).publicKey, 'rsa-1'))],
    ['the header sent twice', joined, set],
    ['a set that is no JSON', setSigned('rsa-1'), set.slice(1)],
    ['one key, as PEM', setSigned('rsa-1'), pem],
    ['a set with no list', setSigned('rsa-1'), JSON.stringify({ keys: jwk(rsa.publicKey, 'rsa-1') })],
    ['a list with no set', setSigned('rsa-1'), JSON.stringify([jwk(rsa.publicKey, 'rsa-1')])],
    ['null', setSigned('rsa-1'), 'null'],
    ['a set holding a null', setSigned('rsa-1'), keySet(null, jwk(rsa.publicKey, 'rsa-1'))],
    ['an empty secret', setSigned('rsa-1'), ''],
  ];
  expect(cases.map(([name, delivery, key]) => [name, keyCounted(setKeyed, delivery, key)])).toEqual(cases.map(([name]) => [name, beforeVerify]));
  // No key id, an empty one or one past 8 KiB, or the EC key's own signature (under 256 bytes): false before the set is read.
  expect([keyCounted(setKeyed, setSigned(undefined), set), keyCounted(setKeyed, setSigned(''), set), keyCounted(setKeyed, setSigned('k'.repeat(8 * 1024 + 1)), set),
    keyCounted(setKeyed, setSigned('ec-1', { signature: sign('sha256', Buffer.from(`${nowIso}.${body.toString()}`), ec.privateKey).toString('base64') }), set)])
    .toEqual([keyUnread, keyUnread, keyUnread, keyUnread]);
});

test('a `publicKey` timestamp follows the rule of every timestamp: signed, inside its tolerance, present', () => {
  const old = new Date((now - 301) * 1000).toISOString();
  expect([keyCounted(setKeyed, setSigned('rsa-1', { at: new Date((now - 300) * 1000).toISOString() }), set),
    keyCounted(setKeyed, setSigned('rsa-1', { at: old }), set)]).toEqual([keyTaken, keyUnread]);
  // Another timestamp beside the signature, or a signature over the body alone: the timestamp is signed.
  const later = new Date((now + 1) * 1000).toISOString();
  expect([keyCounted(setKeyed, { ...setSigned('rsa-1'), headers: new Headers({ ...Object.fromEntries(setSigned('rsa-1').headers), 'x-ts': later }) }, set),
    keyCounted(setKeyed, setSigned('rsa-1', { signature: rsaSigned(body, 'sha256') }), set)]).toEqual([notSigned, notSigned]);
  const missing = setSigned('rsa-1');
  missing.headers.delete('x-ts');
  // An app's own declaration whose `signed` leaves the timestamp out is false before the secret, as every kind's is.
  expect([keyCounted(setKeyed, missing, set), keyCounted({ ...setKeyed, signed: '{body}' }, setSigned('rsa-1'), set)]).toEqual([keyUnread, keyUnread]);
});

test('a `publicKey` body time is read from the signed body after the signature: inside the tolerance true, stale false', () => {
  const inBodyTime: Webhook = { kind: 'publicKey', header: 'x-sig', algorithm: 'rsa-sha256', timestamp: { path: 'sent', unit: 'iso8601', toleranceSeconds: 60 } };
  const sentAt = (seconds: number) => {
    const raw = Buffer.from(`{"sent":"${new Date(seconds * 1000).toISOString()}"}`);
    return request({ 'x-sig': rsaSigned(raw, 'sha256') }, raw);
  };
  expect([keyCounted(inBodyTime, sentAt(now - 60), pem), keyCounted(inBodyTime, sentAt(now - 61), pem)]).toEqual([keyTaken, notSigned]);
});

test("the algorithm is the entry's: an app's own declaration with another, or none, is false before the secret is read", () => {
  const delivery = request({ 'x-lxo-signature': rsaSigned(body) });
  expect(['rsa-md5', 'RSA-SHA512', 'sha512', 'constructor', undefined].map(algorithm => keyCounted({ ...keyed, algorithm } as unknown as Webhook, delivery, pem)))
    .toEqual(Array(5).fill(keyUnread));
});

/** Klaviyo's shape: the hex HMAC of the body followed by its HTTP-date timestamp, checked within the default 300 s. */
const dated: Webhook = { kind: 'hmac', header: 'x-sig', signed: '{body}{timestamp}', timestamp: { header: 'x-ts', unit: 'httpDate' } };
const datedRequest = (timestamp: string, rawBody: Uint8Array = body, signedText = `${Buffer.from(rawBody).toString('utf8')}${timestamp}`) =>
  request({ 'x-ts': timestamp, 'x-sig': createHmac('sha256', secret).update(signedText).digest('hex') }, rawBody);

test('an HTTP-date timestamp is checked against the tolerance as an iso8601 one is: now verifies, six minutes old does not, the obsolete forms read', () => {
  const at = (offsetSeconds: number) => new Date((now + offsetSeconds) * 1000).toUTCString();
  expect([at(0), at(-299), at(-360), at(360)].map(value => verifyWebhook(dated, datedRequest(value), secret))).toEqual([true, true, false, false]);
  const asctime = new Date(now * 1000).toUTCString().replace(/^(\w{3}), (\d{2}) (\w{3}) (\d{4}) (\S+) GMT$/u, (_all, day: string, date: string, month: string, year: string, time: string) =>
    `${day} ${month} ${date.replace(/^0/u, ' ')} ${time} ${year}`);
  expect(verifyWebhook(dated, datedRequest(asctime), secret)).toBe(true);
});

test('hostile: an HTTP-date timestamp with a wrong weekday, an impossible date or a lowercase month is false, though signed', () => {
  const fresh = new Date(now * 1000).toUTCString();
  const weekday = fresh.replace(/^\w{3}/u, fresh.startsWith('Mon') ? 'Tue' : 'Mon');
  for (const value of [weekday, fresh.replace(/^\w{3}, \d{2} \w{3}/u, 'Sat, 31 Nov'), fresh.replace(/ ([A-Z])([a-z]{2}) /u, (_all, first: string, rest: string) => ` ${first.toLowerCase()}${rest} `)]) {
    expect(verifyWebhook(dated, datedRequest(value), secret), value).toBe(false);
  }
});

test('hostile: on `{body}{timestamp}`, a byte moved from the body into the timestamp, or from the timestamp into the body, leaves no HTTP-date: false', () => {
  const fresh = new Date(now * 1000).toUTCString();
  const whole = `${body.toString('utf8')}${fresh}`;
  // The same signed bytes split at another place: the HMAC matches, the timestamp is no HTTP-date.
  for (const split of [body.length - 1, body.length + 1]) {
    expect(verifyWebhook(dated, datedRequest(whole.slice(split), Buffer.from(whole.slice(0, split)), whole), secret), String(split)).toBe(false);
  }
});
