import { createHash, createHmac, randomBytes } from 'node:crypto';
import { credentialCache } from './cache.js';

export type Signing = { accessKey: string; secret: string; region: string; service: string };
const EMPTY_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
export const sha256 = (data: string | Uint8Array): string => (data === '' ? EMPTY_SHA256 : createHash('sha256').update(data).digest('hex'));
const hmac = (key: string | Buffer, data: string) => createHmac('sha256', key).update(data).digest();
const uriEncode = (text: string): string => encodeURIComponent(text).replace(/[!'()*]/gu, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);

const pairsOf = (search: string) => (search === '' || search === '?' ? [] : search.replace(/^\?/u, '').split('&').filter(part => part !== '')
  .map(part => (part.includes('=') ? [part.slice(0, part.indexOf('=')), part.slice(part.indexOf('=') + 1)] : [part, ''])));
const order = (a = '', b = '') => (a < b ? -1 : a > b ? 1 : 0);
const joined = (pairs: string[][]) => (pairs.length === 0 ? ''
  : [...pairs].sort(([an, av], [bn, bv]) => order(an, bn) || order(av, bv)).map(pair => pair.join('=')).join('&'));

export function canonicalize(url: URL): void {
  const again = (part: string) => uriEncode(decodeURIComponent(part));
  url.pathname = url.pathname.split('/').map(again).join('/');
  if (url.search !== '') url.search = joined(pairsOf(url.search).map(pair => pair.map(part => again(part.replaceAll('+', ' ')))));
  else if (url.href.includes('?')) url.search = '';
}

export function canonicalRequest(method: string, url: URL, headers: Headers, signed: readonly string[]): string {
  const value = (name: string) => (name === 'host' ? url.host : headers.get(name) ?? '').replace(/^[ \t]+|[ \t]+$/gu, '').replace(/[ \t]+/gu, ' ');
  return [method, url.pathname, joined(pairsOf(url.search)), ...signed.map(name => `${name}:${value(name)}`), '', signed.join(';'),
    headers.get('x-amz-content-sha256') ?? ''].join('\n');
}

const CACHE_PEPPER = randomBytes(32);
const signingKeys = credentialCache<Buffer>();
const stringToSign = (date: string, scope: string, canonical: string): string => ['AWS4-HMAC-SHA256', date, scope, sha256(canonical)].join('\n');
function signingKey(secret: string, scope: string): Buffer {
  const cacheKey = createHmac('sha256', CACHE_PEPPER).update(scope).update('\0').update(secret).digest('base64');
  const cached = signingKeys.get(cacheKey);
  if (cached !== undefined) return cached;
  const derived = scope.split('/').reduce<string | Buffer>(hmac, `AWS4${secret}`) as Buffer;
  signingKeys.set(cacheKey, derived);
  return derived;
}
export const signatureOf = (secret: string, date: string, scope: string, canonical: string): string =>
  createHmac('sha256', signingKey(secret, scope)).update(stringToSign(date, scope, canonical)).digest('hex');

export function signedHeaders(signing: Signing, method: string, url: URL, headers: Headers, now: Date): [[string, string], [string, string]] {
  const date = now.toISOString().replace(/[-:]|\.\d+/gu, '');
  const sent = new Headers(headers);
  sent.set('x-amz-date', date);
  const signed = ['host', ...[...sent.keys()].filter(name => name === 'content-type' || name.startsWith('x-amz-'))].sort();
  const scope = `${date.slice(0, 8)}/${signing.region}/${signing.service}/aws4_request`;
  const signature = signatureOf(signing.secret, date, scope, canonicalRequest(method, url, sent, signed));
  return [['x-amz-date', date], ['authorization', `AWS4-HMAC-SHA256 Credential=${signing.accessKey}/${scope}, SignedHeaders=${signed.join(';')}, Signature=${signature}`]];
}
