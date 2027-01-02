import { createHash, createHmac, createPublicKey, randomBytes, timingSafeEqual, verify, type JsonWebKey } from 'node:crypto';
import { types } from 'node:util';
import type { Webhook } from './catalogue.js';
import { instantMs } from './http-response.js';
import { httpDate } from './retry-after.js';
import { echoable, holds, isRecord, parseJson, readPath, textOf } from './rules.js';

export { readCappedBody } from './http-response.js';
export type WebhookRequest = { method: string; url: string; headers: Headers; rawBody: Uint8Array };

const MAX_HEADER_BYTES = 8 * 1024;
const B64URL = /^[A-Za-z0-9_-]+$/u;
const TRADES_BYTES = /\{(?:body|url|method)\}\d*\{timestamp\}|\{timestamp\}(?:\d*\{(?:url|method)\}|\d+\{body\}|\{body\}\d*\{(?:url|method)\})/u;
const BOTH_SIDES = /\{(?:body|url|method)\}.*\{timestamp\}.*\{(?:body|url|method)\}/su;
const WEBHOOK_KEYS = ['kind', 'account', 'deauthorize', 'header', 'signed', 'prefix', 'encoding', 'hash', 'secret', 'part', 'between', 'timestamp', 'deliveryId', 'algorithm', 'keyId', 'detached', 'issuer', 'bodyHash', 'toleranceSeconds'];
const TIMESTAMP_KEYS = ['header', 'part', 'path', 'unit', 'toleranceSeconds', 'unchecked'];

const pemPublicKey = (pem: string) => createPublicKey({
  key: Buffer.from(/^\s*-----BEGIN PUBLIC KEY-----([\w+/=\s]+)-----END PUBLIC KEY-----\s*$/u.exec(pem)?.[1] ?? '', 'base64'),
  format: 'der', type: 'spki',
});
/** @internal The one public signing key of a key set with this id, or none. */
export function jwksPublicKey(jwks: string, kid: string, expectedAlg?: string) {
  const parsed: unknown = JSON.parse(jwks);
  if (!isRecord(parsed) || !Array.isArray(parsed.keys)) return undefined;
  const [jwk, ...more] = (parsed.keys as JsonWebKey[]).filter(one => isRecord(one) && one.kid === kid);
  if (!jwk || more.length > 0 || 'd' in jwk) return undefined;
  if (jwk.use !== undefined && jwk.use !== 'sig') return undefined;
  if (expectedAlg !== undefined && jwk.alg !== undefined && jwk.alg !== expectedAlg) return undefined;
  return createPublicKey({ key: jwk, format: 'jwk' });
}
function decodedBody(webhook: Webhook, rawBody: Buffer): unknown {
  if (webhook.kind === 'jwt' && webhook.header === undefined) {
    const parts = rawBody.toString('utf8').split('.');
    return parts.length === 3 && B64URL.test(parts[1] ?? '') ? parseJson(Buffer.from(parts[1] ?? '', 'base64url').toString('utf8')) : undefined;
  }
  return parseJson(rawBody.toString('utf8'));
}

const readOnce = (from: object, keys: readonly string[]) => {
  const source = Object(from) as Record<string, unknown>;
  return Object.fromEntries(keys.filter(key => key in source).map(key => [key, source[key]]));
};
const sha256 = (value: string) => createHash('sha256').update(value).digest();
const { buffer, byteOffset, byteLength, [Symbol.toStringTag]: tag } =
  Object.getOwnPropertyDescriptors(Object.getPrototypeOf(Uint8Array.prototype) as Uint8Array);
const { byteLength: bufferLength } = Object.getOwnPropertyDescriptors(ArrayBuffer.prototype);

/** Copies the delivery body via platform internal-slot getters so shared buffers or subclass overrides cannot mutate it. */
function bodyBytes(body: unknown): Buffer | null {
  if (typeof body === 'string') return Buffer.from(body);
  const view = typeof body === 'object' && body !== null && tag.get?.call(body) === 'Uint8Array';
  const memory: unknown = view ? buffer.get?.call(body) : body;
  if (!types.isArrayBuffer(memory)) return null;
  const [offset, length] = view ? [byteOffset.get?.call(body) ?? 0, byteLength.get?.call(body) ?? 0] : [0, bufferLength.get?.call(memory) ?? 0];
  const copy = Buffer.alloc(length);
  if (length > 0) copy.set(new Uint8Array(memory, offset, length));
  return copy;
}

const STANDARD = (set: string): Extract<Webhook, { kind: 'hmac' }> => ({ kind: 'hmac', header: `${set}-signature`,
  signed: '{timestamp}.{body}', encoding: 'base64', secret: 'base64', part: 'v1', timestamp: { header: `${set}-timestamp` } });

export type WebhookSecret = string | readonly string[];

export function verifyWebhook(given: Webhook, request: WebhookRequest, secret: WebhookSecret): boolean {
  const webhook = readOnce(given, WEBHOOK_KEYS) as Webhook;
  if ('timestamp' in webhook && (webhook.timestamp as object | undefined) !== undefined) {
    webhook.timestamp = readOnce(webhook.timestamp, TIMESTAMP_KEYS) as NonNullable<typeof webhook.timestamp>;
  }
  if (webhook.kind === 'jwt' && webhook.bodyHash !== undefined) {
    webhook.bodyHash = readOnce(webhook.bodyHash, ['claim']) as NonNullable<typeof webhook.bodyHash>;
  }
  const { method, url, headers } = request;
  const rawBody = bodyBytes(request.rawBody);
  if (rawBody === null) return false;
  const secrets = (Array.isArray(secret) ? secret : [secret]).filter((candidate): candidate is string => typeof candidate === 'string');
  if (secrets.length === 0) return false;
  const anySecret = (check: (candidate: string) => boolean) => {
    let matched = false;
    for (const candidate of secrets) if (check(candidate)) matched = true;
    return matched;
  };
  if (webhook.kind === 'jwt') {
    const jwt = webhook as { header?: string; prefix?: string; detached?: boolean | 'raw'; bodyHash?: { claim: string }; issuer?: string; toleranceSeconds?: number; keyId?: boolean; algorithm: string };
    const detached = jwt.detached === true || jwt.detached === 'raw';
    if (jwt.detached !== undefined && !detached) return false;
    if (jwt.header === undefined && (detached || jwt.prefix !== undefined || jwt.bodyHash !== undefined)) return false;
    if (jwt.header !== undefined && !detached && jwt.bodyHash === undefined) return false;
    if (detached && (jwt.issuer !== undefined || jwt.bodyHash !== undefined || jwt.toleranceSeconds !== undefined)) return false;
    if (jwt.keyId === true && jwt.algorithm === 'hs256') return false;
    if (jwt.toleranceSeconds !== undefined && (typeof jwt.toleranceSeconds !== 'number' || !Number.isFinite(jwt.toleranceSeconds) || jwt.toleranceSeconds < 0)) return false;
    let token: string;
    if (jwt.header === undefined) {
      token = rawBody.toString('utf8');
    } else {
      const headerValue = headers.get(jwt.header);
      if (!headerValue || headerValue.length > MAX_HEADER_BYTES) return false;
      if (jwt.prefix !== undefined && !headerValue.startsWith(jwt.prefix)) return false;
      token = jwt.prefix === undefined ? headerValue : headerValue.slice(jwt.prefix.length);
    }
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const [encodedHeader = '', encodedPayload = '', encodedSig = ''] = parts;
    if (!B64URL.test(encodedHeader) || !B64URL.test(encodedSig)) return false;
    if (detached ? encodedPayload !== '' : !B64URL.test(encodedPayload)) return false;
    const headerBytes = Buffer.from(encodedHeader, 'base64url');
    if (headerBytes.toString('base64url') !== encodedHeader) return false;
    const expectedAlg = jwt.algorithm.toUpperCase();
    const jwtHeader = parseJson(headerBytes.toString('utf8'));
    if (!isRecord(jwtHeader) || jwtHeader.alg !== expectedAlg) return false;
    if (jwt.detached === 'raw') {
      if (jwtHeader.b64 !== false || !Array.isArray(jwtHeader.crit) || jwtHeader.crit.length !== 1 || jwtHeader.crit[0] !== 'b64') return false;
    } else if (('b64' in jwtHeader && jwtHeader.b64 !== true) || 'crit' in jwtHeader) {
      return false;
    }
    const kid = jwt.keyId === true ? jwtHeader.kid : undefined;
    if (jwt.keyId === true && (typeof kid !== 'string' || kid === '' || kid.length > MAX_HEADER_BYTES)) return false;
    const sigBytes = Buffer.from(encodedSig, 'base64url');
    if (sigBytes.toString('base64url') !== encodedSig) return false;
    const payloadBytes = detached ? undefined : Buffer.from(encodedPayload, 'base64url');
    if (payloadBytes !== undefined && payloadBytes.toString('base64url') !== encodedPayload) return false;
    const signingInput = jwt.detached === 'raw' ? Buffer.concat([Buffer.from(`${encodedHeader}.`), rawBody])
      : Buffer.from(jwt.detached === true ? `${encodedHeader}.${rawBody.toString('base64url')}` : `${encodedHeader}.${encodedPayload}`);
    const validSig = jwt.algorithm === 'hs256'
      ? sigBytes.length === 32 && anySecret(candidate => {
        const key = Buffer.from(candidate, 'utf8');
        if (key.length === 0 || key.every(byte => byte === 0)) return false;
        return timingSafeEqual(sigBytes, createHmac('sha256', key).update(signingInput).digest());
      })
      : jwt.algorithm === 'rs256'
        ? sigBytes.length >= 256 && anySecret(candidate => {
          try {
            const key = typeof kid === 'string' ? jwksPublicKey(candidate, kid, expectedAlg) : pemPublicKey(candidate);
            return key?.asymmetricKeyType === 'rsa' && (key.asymmetricKeyDetails?.modulusLength ?? 0) >= 2048 && verify('sha256', signingInput, key, sigBytes);
          } catch { return false; }
        })
        : jwt.algorithm === 'es256' && sigBytes.length === 64 && anySecret(candidate => {
          try {
            const key = typeof kid === 'string' ? jwksPublicKey(candidate, kid, expectedAlg) : pemPublicKey(candidate);
            return key?.asymmetricKeyType === 'ec' && key.asymmetricKeyDetails?.namedCurve === 'prime256v1'
              && verify('sha256', signingInput, { key, dsaEncoding: 'ieee-p1363' }, sigBytes);
          } catch { return false; }
        });
    if (!validSig) return false;
    if (detached) return true;
    const payload = parseJson((payloadBytes ?? Buffer.alloc(0)).toString('utf8'));
    if (!isRecord(payload)) return false;
    if (jwt.issuer !== undefined && payload.iss !== jwt.issuer) return false;
    const nowSec = Date.now() / 1000;
    const skew = jwt.toleranceSeconds ?? 30;
    if (payload.exp !== undefined && (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp) || nowSec > payload.exp + skew)) return false;
    if (payload.nbf !== undefined && (typeof payload.nbf !== 'number' || !Number.isFinite(payload.nbf) || payload.nbf > nowSec + skew)) return false;
    if (payload.iat !== undefined && (typeof payload.iat !== 'number' || !Number.isFinite(payload.iat) || payload.iat > nowSec + skew
      || (payload.exp === undefined && nowSec - payload.iat > (jwt.toleranceSeconds ?? 300)))) return false;
    if (jwt.bodyHash !== undefined) {
      const claimed = readPath(payload, jwt.bodyHash.claim);
      if (typeof claimed !== 'string' || !/^[0-9a-f]{64}$/iu.test(claimed)) return false;
      const actual = createHash('sha256').update(rawBody).digest('hex');
      if (!timingSafeEqual(Buffer.from(claimed.toLowerCase()), Buffer.from(actual))) return false;
    }
    return true;
  }
  const standard = webhook.kind === 'standard';
  const set = standard && headers.has('webhook-signature') ? 'webhook' : 'svix';
  const dedupe = webhook.deliveryId;
  if (standard && dedupe && 'header' in dedupe && dedupe.header !== `${set}-id`) return false;
  const scheme = standard ? STANDARD(set) : webhook;
  const received = headers.get(scheme.kind === 'basic' ? 'authorization' : scheme.header);
  if (!received || received.length > MAX_HEADER_BYTES) return false;
  if (scheme.kind === 'token') return anySecret(candidate => timingSafeEqual(sha256(received), sha256(candidate)));
  if (scheme.kind === 'basic') {
    // The entry's own pair, or the one made from it for the account the delivery names.
    const account = webhookAccount(scheme, parseJson(rawBody.toString('utf8')));
    return /^basic /iu.test(received) && anySecret(candidate => /^[^:]*:./su.test(candidate) && [candidate, ...account === null ? [] : [accountSecret(candidate, account)]]
      .some(pair => timingSafeEqual(sha256(received.slice(6)), sha256(Buffer.from(pair).toString('base64')))));
  }
  const [between, assign] = standard ? [' ', ','] : [scheme.kind === 'hmac' ? scheme.between ?? ',' : ',', '='];
  const pieces = received.split(between);
  const named = (name: string) => pieces.filter(piece => piece.startsWith(name + assign)).map(piece => piece.slice(name.length + 1));
  const stamp = scheme.timestamp;
  const inBody = stamp !== undefined && 'path' in stamp;
  const timestamp = stamp === undefined || inBody ? '' : 'part' in stamp ? named(stamp.part)[0] ?? '' : headers.get(stamp.header) ?? '';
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
  const signed = scheme.signed ?? '{body}';
  if (!signed.includes('{body}') || (stamp !== undefined && signed.includes('{timestamp}') === inBody)
    || (inBody && ('unchecked' in stamp || 'part' in stamp || 'header' in stamp)) || BOTH_SIDES.test(signed)
    || (stamp?.unchecked === true && (TRADES_BYTES.test(signed)
      || (signed.includes('{timestamp}{body}') && /^\d/u.test(String.fromCharCode(rawBody[0] ?? 0)))))) return false;
  const id = standard ? headers.get(`${set}-id`) || null : '';
  if (id === null || id.includes('.')) return false;
  const substitutions = new Map<string, string | Uint8Array>([['{body}', rawBody], ['{timestamp}', timestamp], ['{method}', method], ['{url}', url]]);
  const content = Buffer.concat([Buffer.from(standard ? `${id}.` : ''), ...signed
    .split(/(\{body\}|\{timestamp\}|\{method\}|\{url\})/).map(piece => Buffer.from(substitutions.get(piece) ?? piece))]);
  if (scheme.kind === 'ed25519') {
    if (!/^[0-9a-f]{128}$/iu.test(received)) return false;
    const sig = Buffer.from(received, 'hex');
    return anySecret(candidate => {
      if (!/^[0-9a-f]{64}$/iu.test(candidate)) return false;
      try {
        const key = createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x: Buffer.from(candidate, 'hex').toString('base64url') }, format: 'jwk' });
        return verify(null, content, key, sig);
      } catch { return false; }
    }) && bodyTime();
  }
  if (scheme.kind === 'publicKey') {
    const hash = /^rsa-(sha256|sha512)$/u.exec(scheme.algorithm)?.[1];
    const kid = scheme.keyId === undefined ? undefined : headers.get(scheme.keyId);
    const signature = Buffer.from(received, 'base64');
    if (hash === undefined || signature.length < 256 || signature.toString('base64') !== received || kid === null || kid === '' || (kid?.length ?? 0) > MAX_HEADER_BYTES) return false;
    return anySecret(candidate => {
      try {
        const key = kid === undefined ? pemPublicKey(candidate) : jwksPublicKey(candidate, kid);
        return key?.asymmetricKeyType === 'rsa' && (key.asymmetricKeyDetails?.modulusLength ?? 0) >= 2048 && verify(hash, content, key, signature);
      } catch { return false; }
    }) && bodyTime();
  }
  if ((scheme.kind as string) !== 'hmac') return false;
  const receivedCandidates = (scheme.part !== undefined ? named(scheme.part) : scheme.between === undefined ? [received]
    : pieces.map(piece => piece.replace(/^[ \t]+|(?<![ \t])[ \t]+$/gu, ''))).map(candidate => Buffer.from(candidate));
  return anySecret(candidate => {
    const text = standard ? candidate.replace(/^whsec_/u, '') : candidate;
    const key = Buffer.from(text, scheme.secret ?? 'utf8');
    const exact = scheme.secret === undefined
      || key.toString(scheme.secret).replace(/=+$/u, '') === (scheme.secret === 'hex' ? text.toLowerCase() : text.replace(/=+$/u, ''));
    if (!exact || key.every(byte => byte === 0)) return false;
    const expected = Buffer.from((scheme.prefix ?? '') + createHmac(scheme.hash ?? 'sha256', key).update(content).digest(scheme.encoding ?? 'hex'));
    return receivedCandidates.some(actual => actual.length === expected.length && timingSafeEqual(actual, expected));
  }) && bodyTime();
}

/**
 * The account a delivery's body names, as the entry's `identify` names it. `null` when the entry's webhook does not say where, or the body does not have it.
 * Also `null` unless the whole delivery is that account's, or one let in as one account's could act as another's: with a `deauthorize`, whose account is read
 * in another place, and with a `deliveryId` that does not begin with the account, as one in a header or one of each event of a list, which could be the id of
 * another account's delivery and have that one counted as seen.
 */
export function webhookAccount(webhook: Webhook, body: unknown): string | null {
  if (webhook.kind !== 'basic' || webhook.account === undefined) return null;
  const { account, deliveryId: id, deauthorize } = webhook;
  const whole = deauthorize === undefined && (id === undefined || ('body' in id && id.each === undefined && account.every((path, at) => id.body[at] === path)));
  return whole ? idOf(account, body) : null;
}

/**
 * The `user:password` for the webhooks of one account, made from the entry's `user:password`. A provider shows a webhook's password to the account it is in,
 * so each account is given its own: it lets in the deliveries that name that account, and none of another's.
 */
export function accountSecret(secret: string, account: string): string {
  const colon = secret.indexOf(':');
  return `${secret.slice(0, colon + 1)}${createHmac('sha256', secret.slice(colon + 1)).update(account).digest('base64url')}`;
}

/** @internal A new secret as this kind of webhook takes one, or none where only the provider can have the key it signs with. */
export function newWebhookSecret(webhook: Webhook): string | undefined {
  const bytes = randomBytes(32);
  switch (webhook.kind) {
    case 'standard': return `whsec_${bytes.toString('base64')}`;
    case 'hmac': return bytes.toString(webhook.secret ?? 'base64url');
    case 'basic': return `webhook:${bytes.toString('base64url')}`;
    case 'token': return bytes.toString('base64url');
    case 'jwt': return webhook.algorithm === 'hs256' ? bytes.toString('base64url') : undefined;
    default: return undefined;
  }
}

export function deliveryId(webhook: Webhook, request: WebhookRequest): string | null {
  const source = webhook.deliveryId;
  if (source === undefined) return null;
  if ('header' in source) return request.headers.get(source.header) || null;
  const rawBody = source.each === undefined ? bodyBytes(request.rawBody) : null;
  return rawBody === null ? null : idOf(source.body, decodedBody(webhook, rawBody));
}

export function eventIds(webhook: Webhook, request: WebhookRequest): readonly (string | null)[] | null {
  const source = webhook.deliveryId;
  if (source === undefined || 'header' in source || source.each === undefined) return null;
  const rawBody = bodyBytes(request.rawBody);
  if (rawBody === null) return null;
  const body = decodedBody(webhook, rawBody);
  const list = source.each === true ? body : readPath(body, source.each);
  return Array.isArray(list) ? list.map(event => idOf(source.body, event)) : null;
}

const idOf = (paths: readonly string[], value: unknown): string | null => {
  const parts = paths.map(path => textOf(readPath(value, path)));
  return parts.every(part => part !== null) ? parts.join(':') : null;
};

export function challengeAnswer(webhook: Webhook, request: WebhookRequest, secret: WebhookSecret): Response | null {
  const challenge = webhook.challenge;
  if (challenge === undefined) return null;
  const secrets = (Array.isArray(secret) ? secret : [secret]).filter((candidate): candidate is string => typeof candidate === 'string');
  if (secrets.length === 0) return null;
  const { when, echo, text, hmac } = challenge;
  const { method, url, headers } = request;
  const rawBody = bodyBytes(request.rawBody);
  if (rawBody === null) return null;
  const body = decodedBody(webhook, rawBody);
  const name = typeof echo === 'string' ? echo.slice(echo.lastIndexOf('.') + 1) : 'query' in echo ? echo.query : echo.header;
  const value = typeof echo === 'string' ? readPath(body, echo) : 'header' in echo ? headers.get(name)
    : rawBody.byteLength > 0 ? null : new URLSearchParams(/^[^#?]*\?([^#]*)/u.exec(url)?.[1]).get(name);
  const asked = when === undefined ? typeof echo !== 'string' : holds(when, { status: 200, headers, body });
  const safe = typeof value === 'string' ? echoable(value) && (text || typeof echo === 'string')
    : !text && typeof value === 'number' && Number.isFinite(value);
  if (!asked || !safe) return null;
  // A hashed answer is keyed with the secret that signed the request, so a rotation answers with the provider's own.
  const key = challenge.unsigned ? secrets[0] : secrets.find(candidate => verifyWebhook(webhook, { method, url, headers, rawBody }, candidate));
  if (key === undefined) return null;
  if (text) return new Response(String(value), { headers: { 'content-type': 'text/plain; charset=utf-8',
    'content-length': String(String(value).length), 'x-content-type-options': 'nosniff' } });
  return Response.json({ [name]: value, ...hmac !== undefined && { [hmac]: createHmac('sha256', key).update(String(value)).digest('hex') } });
}
