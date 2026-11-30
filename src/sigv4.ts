import { createHash, createHmac } from 'node:crypto';

/** What signs a request with AWS Signature Version 4: the access key id, the secret access key, the region and the
 * service of the scope. */
export type Signing = { accessKey: string; secret: string; region: string; service: string };

/** SHA-256 in lowercase hex: a payload's hash, and the canonical request's. */
export const sha256 = (data: string | Uint8Array): string => createHash('sha256').update(data).digest('hex');
const hmac = (key: string | Buffer, data: string) => createHmac('sha256', key).update(data).digest();

/** AWS's `UriEncode`: every UTF-8 byte but `A–Z a–z 0–9 - . _ ~` as `%XX`, the hex in uppercase. */
export const uriEncode = (text: string): string =>
  encodeURIComponent(text).replace(/[!'()*]/gu, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);

/** A query's pairs as written, a bare name an empty value (`acl` is `acl=`). */
const pairsOf = (search: string) => search.replace(/^\?/u, '').split('&').filter(part => part !== '')
  .map(part => (part.includes('=') ? [part.slice(0, part.indexOf('=')), part.slice(part.indexOf('=') + 1)] : [part, '']));
const order = (a = '', b = '') => (a < b ? -1 : a > b ? 1 : 0);
const joined = (pairs: string[][]) => [...pairs].sort(([an, av], [bn, bv]) => order(an, bn) || order(av, bv)).map(pair => pair.join('=')).join('&');

/** Rewrites a URL's path and query into the form that is signed and sent: each path segment percent-decoded and
 * encoded again, each query name and value so (a `+` read as a space), sorted by name, then value. A part that does
 * not decode throws a `URIError`. */
export function canonicalize(url: URL): void {
  const again = (part: string) => uriEncode(decodeURIComponent(part));
  url.pathname = url.pathname.split('/').map(again).join('/');
  url.search = joined(pairsOf(url.search).map(pair => pair.map(part => again(part.replaceAll('+', ' ')))));
}

/** The canonical request of a request as it is sent: its method, its path and its query's pairs as written (sorted),
 * each signed header (`host` from the URL) trimmed of spaces and tabs with each inner run of them one space, a blank
 * line, the names, and the payload's hash from `x-amz-content-sha256`. */
export function canonicalRequest(method: string, url: URL, headers: Headers, signed: readonly string[]): string {
  const value = (name: string) => (name === 'host' ? url.host : headers.get(name) ?? '').replace(/^[ \t]+|[ \t]+$/gu, '').replace(/[ \t]+/gu, ' ');
  return [method, url.pathname, joined(pairsOf(url.search)), ...signed.map(name => `${name}:${value(name)}`), '', signed.join(';'),
    headers.get('x-amz-content-sha256') ?? ''].join('\n');
}

export const stringToSign = (date: string, scope: string, canonical: string): string =>
  ['AWS4-HMAC-SHA256', date, scope, sha256(canonical)].join('\n');
/** HMAC-SHA256 keyed from `AWS4` and the secret, through the scope's day, region, service and `aws4_request`. */
export const signingKey = (secret: string, scope: string): Buffer => scope.split('/').reduce<string | Buffer>(hmac, `AWS4${secret}`) as Buffer;
export const signatureOf = (secret: string, date: string, scope: string, canonical: string): string =>
  createHmac('sha256', signingKey(secret, scope)).update(stringToSign(date, scope, canonical)).digest('hex');

/** The headers a signed request sets last, for one attempt: `x-amz-date` (`now` in UTC, `YYYYMMDDTHHMMSSZ`), then
 * `authorization`, over `host`, `content-type` when sent and every `x-amz-*` header (`x-amz-content-sha256` already
 * among them). */
export function signedHeaders(signing: Signing, method: string, url: URL, headers: Headers, now: Date): [[string, string], [string, string]] {
  const date = now.toISOString().replace(/[-:]|\.\d+/gu, '');
  const sent = new Headers(headers);
  sent.set('x-amz-date', date);
  const signed = ['host', ...[...sent.keys()].filter(name => name === 'content-type' || name.startsWith('x-amz-'))].sort();
  const scope = `${date.slice(0, 8)}/${signing.region}/${signing.service}/aws4_request`;
  const signature = signatureOf(signing.secret, date, scope, canonicalRequest(method, url, sent, signed));
  return [['x-amz-date', date], ['authorization', `AWS4-HMAC-SHA256 Credential=${signing.accessKey}/${scope}, SignedHeaders=${signed.join(';')}, Signature=${signature}`]];
}
