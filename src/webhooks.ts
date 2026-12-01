import { createHash, createHmac, createPublicKey, timingSafeEqual, verify, type JsonWebKey } from 'node:crypto';
import { types } from 'node:util';
import type { Webhook } from './catalogue.js';
import { instantMs } from './http-response.js';
import { httpDate } from './retry-after.js';
import { echoable, holds, parseJson, readPath, textOf } from './rules.js';

export { readCappedBody } from './http-response.js';

export type WebhookRequest = { method: string; url: string; headers: Headers; rawBody: Uint8Array };

/** A signature header longer than this is refused before it is parsed. */
const MAX_HEADER_BYTES = 8 * 1024;
/** Where an unchecked timestamp could trade bytes with a part of the request: only digits between them. The body
 * directly after it is held to a first byte that is no digit, but an empty body puts what follows it there too. */
const TRADES_BYTES = /\{(?:body|url|method)\}\d*\{timestamp\}|\{timestamp\}(?:\d*\{(?:url|method)\}|\d+\{body\}|\{body\}\d*\{(?:url|method)\})/u;
/** A part of the request on each side of a timestamp, checked or not: the literals between may stand inside either. */
const BOTH_SIDES = /\{(?:body|url|method)\}.*\{timestamp\}.*\{(?:body|url|method)\}/su;

/** The keys `verifyWebhook` reads of a declaration, and of its timestamp. */
const WEBHOOK_KEYS = ['kind', 'header', 'signed', 'prefix', 'encoding', 'hash', 'secret', 'part', 'between', 'timestamp', 'deliveryId',
  'algorithm', 'keyId'];
const TIMESTAMP_KEYS = ['header', 'part', 'path', 'unit', 'toleranceSeconds', 'unchecked'];
/** The `keys` that `from` has, own or inherited, each read once into a plain object. */
const readOnce = (from: object, keys: readonly string[]) => {
  const source = Object(from) as Record<string, unknown>;
  return Object.fromEntries(keys.filter(key => key in source).map(key => [key, source[key]]));
};
const sha256 = (value: string) => createHash('sha256').update(value).digest();
/** The platform's own typed array getters, taken once: each reads a view's internal slots, never a property, `valueOf`,
 * `Symbol.toPrimitive`, species or method that the view or its class defines; the tag is undefined on anything that is
 * no typed array (a Proxy of one included). */
const { buffer, byteOffset, byteLength, [Symbol.toStringTag]: tag } =
  Object.getOwnPropertyDescriptors(Object.getPrototypeOf(Uint8Array.prototype) as Uint8Array);
/** `ArrayBuffer.prototype.byteLength`, taken once: it reads the buffer's own slot, whatever a subclass defines. */
const { byteLength: bufferLength } = Object.getOwnPropertyDescriptors(ArrayBuffer.prototype);
/** A delivery's body as bytes in memory of its own, or null when it is no `Uint8Array` (a `Buffer` is one), no
 * `ArrayBuffer` and no string (an app in JavaScript may pass either: a fetch handler holds the first, a string is read as
 * its UTF-8). The memory and its range are read once by the platform's getters, and copied through a view of that fixed
 * range that the engine makes, so what the app later writes to memory it shares, or what a subclass overrides, never
 * reaches the copy, and a buffer resized later cannot change the length copied. A view over a resizable buffer is read
 * at the range it has when the body is read: tracking the buffer's length, what remains of it; shrunk below its range,
 * empty, as a detached one is. Nothing here runs the app's code, and no range read can lie outside its memory: no body
 * throws. */
function bodyBytes(body: unknown): Buffer | null {
  if (typeof body === 'string') return Buffer.from(body);
  const view = typeof body === 'object' && body !== null && tag.get?.call(body) === 'Uint8Array';
  const memory: unknown = view ? buffer.get?.call(body) : body;
  // The platform's brand check: false for a Proxy of a buffer and for a `SharedArrayBuffer`, bare or under a view,
  // whose memory another thread may change, or grow between the reading of its length and the copy.
  if (!types.isArrayBuffer(memory)) return null;
  const [offset, length] = view ? [byteOffset.get?.call(body) ?? 0, byteLength.get?.call(body) ?? 0] : [0, bufferLength.get?.call(memory) ?? 0];
  const copy = Buffer.alloc(length);
  // Detached, or out of its range, the body reads as empty and no view is made.
  if (length > 0) copy.set(new Uint8Array(memory, offset, length));
  return copy;
}
/** Standard Webhooks read as the HMAC it is: `<set>-signature` lists `v1,<base64>` pieces with spaces between, over
 * `<set>-id.<set>-timestamp.<body>`, keyed with the secret's base64. */
const STANDARD = (set: string): Extract<Webhook, { kind: 'hmac' }> => ({ kind: 'hmac', header: `${set}-signature`,
  signed: '{timestamp}.{body}', encoding: 'base64', secret: 'base64', part: 'v1', timestamp: { header: `${set}-timestamp` } });

export function verifyWebhook(given: Webhook, request: WebhookRequest, secret: string): boolean {
  // The declaration and the request read once, the timestamp too, each key by name, own or inherited: a getter's second
  // answer never decides, and a timestamp on a prototype still applies. An app built without
  // `exactOptionalPropertyTypes`, or in JavaScript, may write `timestamp: undefined`, which is no timestamp.
  const webhook = readOnce(given, WEBHOOK_KEYS) as Webhook;
  if ('timestamp' in webhook && (webhook.timestamp as object | undefined) !== undefined) {
    webhook.timestamp = readOnce(webhook.timestamp, TIMESTAMP_KEYS) as NonNullable<typeof webhook.timestamp>;
  }
  const { method, url, headers } = request;
  // The body copied once: the first-byte guard, the signature and the parse read these bytes, whatever later happens to
  // a buffer the caller shares.
  const rawBody = bodyBytes(request.rawBody);
  if (rawBody === null) return false;
  const standard = webhook.kind === 'standard';
  // Svix, the reference implementation, names them `svix-*`: the `webhook-*` set is read when it signs, else Svix's. An
  // entry that dedupes on a header reads only that header's set, so the id it dedupes on is the one signed.
  const set = standard && headers.has('webhook-signature') ? 'webhook' : 'svix';
  const dedupe = webhook.deliveryId;
  if (standard && dedupe && 'header' in dedupe && dedupe.header !== `${set}-id`) return false;
  const scheme = standard ? STANDARD(set) : webhook;
  const received = headers.get(scheme.kind === 'basic' ? 'authorization' : scheme.header);
  if (!received || received.length > MAX_HEADER_BYTES) return false;
  // Compared as digests of equal length, so the token's length leaks nothing.
  if (scheme.kind === 'token') return timingSafeEqual(sha256(received), sha256(secret));
  // `Basic` (any case) and one space, as providers send it, then the base64 of `user:password` (RFC 7617); a secret
  // with no password keys nothing.
  if (scheme.kind === 'basic') return /^[^:]*:./su.test(secret) && /^basic /iu.test(received)
    && timingSafeEqual(sha256(received.slice(6)), sha256(Buffer.from(secret).toString('base64')));
  // With `part`, the header is `name=value` pieces split on `between` (Standard Webhooks: `name,value` on spaces). A name
  // holds neither separator (the table's rule), so a piece is that name's exactly when it starts with the name and `assign`.
  const [between, assign] = standard ? [' ', ','] : [scheme.kind === 'hmac' ? scheme.between ?? ',' : ',', '='];
  const pieces = received.split(between);
  const named = (name: string) => pieces.filter(piece => piece.startsWith(name + assign)).map(piece => piece.slice(name.length + 1));
  const stamp = scheme.timestamp;
  const inBody = stamp !== undefined && 'path' in stamp;
  const timestamp = stamp === undefined || inBody ? '' : 'part' in stamp ? named(stamp.part)[0] ?? '' : headers.get(stamp.header) ?? '';
  // Seconds, milliseconds, an ISO 8601 instant or an HTTP-date, within the tolerance unless an `hmac` timestamp is `unchecked: true`:
  // read as digits even then: `0`, or no leading zero, so a digit moved in or out always changes the number. Any
  // timestamp has the body, the URL and the method on one side at most. An unchecked one stands apart from them by a
  // literal that is not only digits or, signed directly before the body, by a body that begins with no digit and is not
  // followed by the URL or the method with only digits between, so they trade no bytes. Beside a checked one,
  // `{body}{timestamp}` stands: a moved digit scales the epoch by ten or more and leaves the window, and an ISO 8601
  // value moved by a byte has no four-digit year, an HTTP-date one no weekday first or `GMT` last. The header's text is what is signed. A body time is the signed body's own: a JSON number for an
  // epoch unit, a string for `iso8601`, read only once the signature matches.
  const instant = (text: string) => (stamp?.unchecked !== true && stamp?.unit === 'iso8601' ? instantMs(text)
    : stamp?.unchecked !== true && stamp?.unit === 'httpDate' ? httpDate(text, Date.now()) ?? undefined
    : /^(?:0|[1-9]\d{0,14})$/u.test(text) ? Number(text) * (stamp?.unit === 'epochMs' ? 1 : 1000) : undefined);
  const now = stamp?.unit === undefined ? Math.floor(Date.now() / 1000) * 1000 : Date.now();
  const fresh = (at: number | undefined) => at !== undefined
    && ((stamp?.unchecked === true && scheme.kind === 'hmac') || Math.abs(now - at) <= (stamp?.toleranceSeconds ?? 300) * 1000);
  if (stamp && !inBody && !fresh(instant(timestamp))) return false;
  const bodyTime = () => {
    if (!inBody) return true;
    const value = readPath(parseJson(rawBody.toString('utf8')), stamp.path);
    return fresh(instant(typeof value === (stamp.unit === 'iso8601' ? 'string' : 'number') ? String(value) : ''));
  };
  // A declaration that does not sign the body, or the header timestamp it checks, can verify nothing safely; a body
  // time is never `unchecked`, signed as `{timestamp}`, or beside a part or a header.
  const signed = scheme.signed ?? '{body}';
  if (!signed.includes('{body}') || (stamp !== undefined && signed.includes('{timestamp}') === inBody)
    || (inBody && ('unchecked' in stamp || 'part' in stamp || 'header' in stamp)) || BOTH_SIDES.test(signed)
    || (stamp?.unchecked === true && (TRADES_BYTES.test(signed)
      || (signed.includes('{timestamp}{body}') && /^\d/u.test(String.fromCharCode(rawBody[0] ?? 0)))))) return false;
  const id = standard ? headers.get(`${set}-id`) || null : '';
  // The specification bars a `.` from the id: `a.<t>` and a body starting `<digits>.` would sign the same bytes.
  if (id === null || id.includes('.')) return false;
  // A Map: a name that is no placeholder (`constructor`) is signed as written, never read from a prototype.
  const substitutions = new Map<string, string | Uint8Array>([
    ['{body}', rawBody], ['{timestamp}', timestamp], ['{method}', method], ['{url}', url]]);
  const content = Buffer.concat([Buffer.from(standard ? `${id}.` : ''), ...signed
    .split(/(\{body\}|\{timestamp\}|\{method\}|\{url\})/).map(piece => Buffer.from(substitutions.get(piece) ?? piece))]);
  if (scheme.kind === 'ed25519') {
    // The public key is 32 bytes and the signature 64, both hex; anything else, or a key that is no point, is false.
    if (!/^[0-9a-f]{128}$/iu.test(received) || !/^[0-9a-f]{64}$/iu.test(secret)) return false;
    try {
      const key = createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x: Buffer.from(secret, 'hex').toString('base64url') }, format: 'jwk' });
      return verify(null, content, key, Buffer.from(received, 'hex')) && bodyTime();
    } catch {
      return false;
    }
  }
  if (scheme.kind === 'publicKey') {
    // The hash is the entry's, never the delivery's. The key is the secret, never fetched: the provider's public key, or
    // with `keyId` the one key of the app's key set whose `kid` that header names.
    const hash = /^rsa-(sha256|sha512)$/u.exec(scheme.algorithm)?.[1];
    const kid = scheme.keyId === undefined ? undefined : headers.get(scheme.keyId);
    // Strict base64, its padding included: any other form decodes to other bytes or is no encoding of them. Under 256
    // bytes, no key of 2048 bits or more made it.
    const signature = Buffer.from(received, 'base64');
    if (hash === undefined || signature.length < 256 || signature.toString('base64') !== received || kid === null || kid === '' || (kid?.length ?? 0) > MAX_HEADER_BYTES) return false;
    try {
      const [jwk, ...more] = kid === undefined ? [] : (JSON.parse(secret) as { keys: JsonWebKey[] }).keys.filter(one => one.kid === kid);
      // Only SPKI is read as a key: Node would take a private key's or a certificate's public half too.
      const key = kid === undefined ? createPublicKey({ key: Buffer.from(/^\s*-----BEGIN PUBLIC KEY-----([\w+/=\s]+)-----END PUBLIC KEY-----\s*$/u
        .exec(secret)?.[1] ?? '', 'base64'), format: 'der', type: 'spki' }) : jwk && more.length === 0 && !('d' in jwk) ? createPublicKey({ key: jwk, format: 'jwk' }) : undefined;
      if (key?.asymmetricKeyType !== 'rsa' || (key.asymmetricKeyDetails?.modulusLength ?? 0) < 2048) return false;
      return verify(hash, content, key, signature) && bodyTime();
    } catch {
      return false;
    }
  }
  if ((scheme.kind as string) !== 'hmac') return false;
  // The key is the secret's bytes, or its decoding, which must encode back to it exactly (hex in either case, base64's
  // `=` padding optional); a key that decodes loosely, or holds only zero bytes (HMAC pads a key with zeros, so that is
  // the empty key anyone can sign with), accepts nothing.
  const text = standard ? secret.replace(/^whsec_/u, '') : secret;
  const key = Buffer.from(text, scheme.secret ?? 'utf8');
  const exact = scheme.secret === undefined
    || key.toString(scheme.secret).replace(/=+$/u, '') === (scheme.secret === 'hex' ? text.toLowerCase() : text.replace(/=+$/u, ''));
  if (!exact || key.every(byte => byte === 0)) return false;
  const hmac = createHmac(scheme.hash ?? 'sha256', key).update(content);
  const expected = Buffer.from((scheme.prefix ?? '') + hmac.digest(scheme.encoding ?? 'hex'));
  // A bare list's pieces are trimmed of spaces and tabs, as an HTTP list is read: a header sent twice joins with `, `. A
  // trailing run is matched only from its first character, so a long run inside a piece is passed once.
  return (scheme.part !== undefined ? named(scheme.part) : scheme.between === undefined ? [received]
    : pieces.map(piece => piece.replace(/^[ \t]+|(?<![ \t])[ \t]+$/gu, ''))).some(candidate => {
    const actual = Buffer.from(candidate);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }) && bodyTime();
}

/** What an app dedupes a delivery on: the declared header, read with the body unread, or the body's id (`idOf`); null
 * when it is missing, with `each`, or when the body cannot be read. Read it only after `verifyWebhook` accepted the
 * request. */
export function deliveryId(webhook: Webhook, request: WebhookRequest): string | null {
  const source = webhook.deliveryId;
  if (source === undefined) return null;
  if ('header' in source) return request.headers.get(source.header) || null;
  const rawBody = source.each === undefined ? bodyBytes(request.rawBody) : null;
  return rawBody === null ? null : idOf(source.body, parseJson(rawBody.toString('utf8')));
}

/** Each event's id in a `deliveryId.each` delivery, in the list's order, read as `deliveryId` reads one; null when the
 * body cannot be read, or the list is missing or no list. Read it only after `verifyWebhook` accepted the request. */
export function eventIds(webhook: Webhook, request: WebhookRequest): readonly (string | null)[] | null {
  const source = webhook.deliveryId;
  if (source === undefined || 'header' in source || source.each === undefined) return null;
  const rawBody = bodyBytes(request.rawBody);
  if (rawBody === null) return null;
  const body = parseJson(rawBody.toString('utf8'));
  const list = source.each === true ? body : readPath(body, source.each);
  return Array.isArray(list) ? list.map(event => idOf(source.body, event)) : null;
}

/** The parts at `paths` in `value` joined with `:`, each a non-empty string or a non-negative safe integer; else null. */
function idOf(paths: readonly string[], value: unknown): string | null {
  const parts = paths.map(path => textOf(readPath(value, path)));
  return parts.every(part => part !== null) ? parts.join(':') : null;
}

/** The answer to a handshake the entry declares, or null. The request is verified first unless the challenge is
 * `unsigned`, so call it before `verifyWebhook`, and verify every request it does not answer. The value is answered
 * only as 1 to 512 printable ASCII characters with no space, `<` or `>` (or, as JSON, a finite number): it comes from
 * whoever sent the request, so it can be no markup and no header. */
export function challengeAnswer(webhook: Webhook, request: WebhookRequest, secret: string): Response | null {
  const challenge = webhook.challenge;
  if (challenge === undefined) return null;
  const { when, echo, text } = challenge;
  // The request read once and its body copied once: the value echoed and the signature verified rest on the same bytes,
  // whatever later happens to a buffer the caller shares.
  const { method, url, headers } = request;
  const rawBody = bodyBytes(request.rawBody);
  if (rawBody === null) return null;
  const body = parseJson(rawBody.toString('utf8'));
  const name = typeof echo === 'string' ? echo : 'query' in echo ? echo.query : echo.header;
  // A query handshake carries no body: a delivery to a URL that holds the parameter is an event, verified as one.
  const value = typeof echo === 'string' ? readPath(body, echo) : 'header' in echo ? headers.get(name)
    : rawBody.byteLength > 0 ? null : new URLSearchParams(/^[^#?]*\?([^#]*)/u.exec(url)?.[1]).get(name);
  // A body path answers only where `when` holds; a query parameter or a header, wherever it is present.
  const asked = when === undefined ? typeof echo !== 'string' : holds(when, { status: 200, headers, body });
  const safe = typeof value === 'string' ? echoable(value) && (text || typeof echo === 'string')
    : !text && typeof value === 'number' && Number.isFinite(value);
  // Verified last, so a delivery that is no handshake is verified once, by the app's own `verifyWebhook`.
  if (!asked || !safe || !(challenge.unsigned ?? verifyWebhook(webhook, { method, url, headers, rawBody }, secret))) return null;
  // ASCII, so its length is its byte count: stated, an adapter that streams the answer sends no chunks (Nylas refuses them).
  return text ? new Response(String(value), { headers: { 'content-type': 'text/plain; charset=utf-8',
    'content-length': String(String(value).length), 'x-content-type-options': 'nosniff' } }) : Response.json({ [name]: value });
}
