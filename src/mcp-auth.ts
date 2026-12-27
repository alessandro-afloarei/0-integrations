import { verify, type KeyObject } from 'node:crypto';
import { bodyText } from './http.js';
import { isRecord, parseJson } from './rules.js';
import { jwksPublicKey } from './webhooks.js';

export type McpAuthConfig = {
  /** The URL of your MCP endpoint, exactly as a person enters it in their assistant. */
  resource: string;
  /** Your authorization server's issuer, exactly as its own metadata states it. */
  issuer: string;
  /** The scopes a token needs to call the endpoint. */
  scopes?: readonly string[];
  /** Where you serve `metadata()`, when that is not the well-known address of `resource`. */
  metadataUrl?: string;
  /** Reads the issuer's metadata and keys. It must not follow a redirect by itself. */
  fetch?: typeof fetch };
export type McpToken = { subject: string; scopes: string[]; claims: Readonly<Record<string, unknown>> };
export type McpAuth = {
  /** The address assistants read `metadata()` from. Serve it there. */
  metadataUrl: string;
  /** The protected resource metadata (RFC 9728): which authorization server signs people in for this endpoint. Public, and the same for everyone. */
  metadata(): Response;
  /**
   * Who a request's token is for, or the response to return in place of an answer: `401` with where to sign in when there is no good token,
   * `403` when the token lacks a scope. Rejects when the issuer's keys cannot be read, which is not the caller's fault.
   */
  authorize(request: Request): Promise<McpToken | Response> };

// The issuer's keys are read again when they are this old, or hold no key for a token: the second at most this often, so made-up key ids cannot make
// the endpoint flood the issuer. A read that failed is not tried again for a few seconds, for the same reason.
const KEYS_FRESH_MS = 600_000, KEYS_RETRY_MS = 60_000, FAILED_RETRY_MS = 5000, CLOCK_SKEW_S = 60, TIMEOUT_MS = 10_000, MAX_DOCUMENT_BYTES = 1_048_576;
const B64URL = /^[\w-]+$/u;
// RFC 6749: what one scope may be made of. Anything else would break the challenge it is written into.
const SCOPE = /^[\x21\x23-\x5b\x5d-\x7e]+$/u;
const decoded = (part: string) => parseJson(Buffer.from(part, 'base64url').toString('utf8'));
const words = (value: unknown) => (typeof value === 'string' ? value.split(' ').filter(Boolean) : Array.isArray(value) ? value.filter(each => typeof each === 'string') : []);

/** @internal What an endpoint says of itself whoever signs people in for it: its metadata document, and its refusals, which point to that document. */
export function protectedResource({ resource, issuer, scopes = [], metadataUrl }: Pick<McpAuthConfig, 'resource' | 'issuer' | 'scopes' | 'metadataUrl'>):
  { pointer: string; metadataPath: string; metadata: () => Response; refuse: (status: 401 | 403, error?: 'invalid_token' | 'insufficient_scope') => Response } {
  const { origin, pathname, search } = new URL(resource);
  if (!scopes.every(scope => SCOPE.test(scope))) throw new TypeError('scope_invalid');
  // RFC 9728: the well-known segment goes in front of the resource's own path and query.
  const metadataPath = `/.well-known/oauth-protected-resource${pathname === '/' ? '' : pathname}`;
  const pointer = metadataUrl === undefined ? `${origin}${metadataPath}${search}` : new URL(metadataUrl).href;
  return { pointer, metadataPath,
    metadata: () => Response.json({ resource, authorization_servers: [issuer], bearer_methods_supported: ['header'], ...(scopes.length > 0 ? { scopes_supported: scopes } : {}) },
      { headers: { 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=3600' } }),
    refuse: (status: 401 | 403, error?: 'invalid_token' | 'insufficient_scope') => new Response(null, { status, headers: { 'www-authenticate':
      [`Bearer resource_metadata="${pointer}"`, ...(scopes.length > 0 ? [`scope="${scopes.join(' ')}"`] : []), ...(error ? [`error="${error}"`] : [])].join(', ') } }) };
}
/** @internal The token of a request, from the header only: one in an address ends up in logs. */
export const bearerOf = (request: Request) => /^Bearer +([\w.~+/-]+=*)$/iu.exec(request.headers.get('authorization') ?? '')?.[1];

/**
 * Makes your MCP endpoint a resource that assistants can sign in to with OAuth, against an authorization server you already have.
 * `metadata()` is the document they find that server through, and `authorize(request)` answers either with who the token is for, or with the refusal to return.
 * A token is a JWT signed by the issuer with RS256 or ES256, for this resource as its audience. Make one of these for the life of the process: it keeps the issuer's keys.
 */
export function mcpAuth({ resource, issuer, scopes = [], metadataUrl, fetch: send = fetch }: McpAuthConfig): McpAuth {
  const at = new URL(issuer), { pointer, metadata, refuse } = protectedResource({ resource, issuer, scopes, ...(metadataUrl === undefined ? {} : { metadataUrl }) });

  // One document of the issuer, or nothing when it is not there. Never a redirect followed, and never more than a megabyte or ten seconds, headers and body together.
  const json = async (url: string) => {
    const signal = AbortSignal.timeout(TIMEOUT_MS), answer = await send(url, { headers: { accept: 'application/json' }, redirect: 'manual', signal });
    const body = answer.ok ? await bodyText(answer, TIMEOUT_MS, MAX_DOCUMENT_BYTES) : '';
    if (body === null || body === undefined) throw new TypeError(`issuer_unreadable: ${at.host}`);
    return answer.ok ? parseJson(body) : undefined;
  };
  async function read() {
    // Both standards take the issuer without its last slash. RFC 8414 puts the well-known segment before its path, OpenID Connect after it.
    const under = at.pathname.replace(/\/$/u, '');
    const found = await json(`${at.origin}/.well-known/oauth-authorization-server${under}`) ?? await json(`${at.origin}${under}/.well-known/openid-configuration`);
    // The document must be this issuer's own: one that names another issuer is not the one the app trusts. Nor are keys that an issuer on HTTPS has sent in the clear.
    if (!isRecord(found) || found.issuer !== issuer || typeof found.jwks_uri !== 'string' || !URL.canParse(found.jwks_uri)
      || (at.protocol === 'https:' && new URL(found.jwks_uri).protocol !== 'https:')) throw new TypeError(`issuer_metadata_invalid: ${at.host}`);
    const jwks = await json(found.jwks_uri);
    if (!isRecord(jwks) || !Array.isArray(jwks.keys)) throw new TypeError(`issuer_keys_invalid: ${at.host}`);
    return JSON.stringify(jwks);
  }
  let keys: { jwks: string; at: number } | undefined, reading: Promise<string> | undefined, failed: { error: Error; at: number } | undefined, asked = -Infinity;
  // The key set to check a token against. `missing` says it had no key for the token, which a newer one may have.
  function keySet(missing: boolean): Promise<string> {
    const now = Date.now();
    // Everyone who needs a read shares the one under way, so a burst of requests is one read, and none of them is judged by keys about to be replaced.
    if (reading) return reading;
    if (keys && now - keys.at < KEYS_FRESH_MS && !(missing && now - asked >= KEYS_RETRY_MS)) return Promise.resolve(keys.jwks);
    if (failed && now - failed.at < FAILED_RETRY_MS) return Promise.reject(failed.error);
    asked = now;
    reading = read().then(jwks => { keys = { jwks, at: Date.now() }; failed = undefined; return jwks; }, (cause: unknown) => {
      const error = cause instanceof Error ? cause : new TypeError(`issuer_unreadable: ${at.host}`, { cause });
      failed = { error, at: Date.now() };
      // A read for a key that was missing leaves the keys that are there: the tokens they sign are still good.
      if (keys && Date.now() - keys.at < KEYS_FRESH_MS) return keys.jwks;
      throw error;
    }).finally(() => { reading = undefined; });
    return reading;
  }
  // A key the issuer published in a form that cannot be used is no key.
  const keyOf = (jwks: string, kid: string, alg: string): KeyObject | undefined => {
    try { return jwksPublicKey(jwks, kid, alg); } catch { return undefined; }
  };

  async function verified(token: string): Promise<Readonly<Record<string, unknown>> | null> {
    const [head = '', body = '', signature = '', ...more] = token.split('.');
    if (more.length > 0 || ![head, body, signature].every(part => B64URL.test(part))) return null;
    const header = decoded(head), claims = decoded(body);
    if (!isRecord(header) || !isRecord(claims) || typeof header.kid !== 'string' || 'crit' in header) return null;
    // Only these two, by name: a token that names its own way of being checked, `none` or a shared secret, is refused.
    const { alg, kid } = header;
    if (alg !== 'RS256' && alg !== 'ES256') return null;
    const key = keyOf(await keySet(false), kid, alg) ?? keyOf(await keySet(true), kid, alg);
    const fits = alg === 'RS256' ? key?.asymmetricKeyType === 'rsa' && (key.asymmetricKeyDetails?.modulusLength ?? 0) >= 2048
      : key?.asymmetricKeyType === 'ec' && key.asymmetricKeyDetails?.namedCurve === 'prime256v1';
    if (!key || !fits || !verify('sha256', Buffer.from(`${head}.${body}`), alg === 'ES256' ? { key, dsaEncoding: 'ieee-p1363' } : key, Buffer.from(signature, 'base64url'))) return null;
    const now = Date.now() / 1000, audience: unknown[] = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    // The audience is what keeps out every other token this issuer signs, for another endpoint or for no endpoint at all, so it is matched whole.
    return claims.iss === issuer && audience.includes(resource) && typeof claims.exp === 'number' && Number.isFinite(claims.exp) && claims.exp > now - CLOCK_SKEW_S
      && (claims.nbf === undefined || (typeof claims.nbf === 'number' && claims.nbf <= now + CLOCK_SKEW_S)) && typeof claims.sub === 'string' && claims.sub !== '' ? claims : null;
  }

  return {
    metadataUrl: pointer,
    metadata,
    async authorize(request: Request): Promise<McpToken | Response> {
      const token = bearerOf(request);
      if (token === undefined) return refuse(401);
      const claims = await verified(token);
      if (!claims) return refuse(401, 'invalid_token');
      const granted = [...words(claims.scope), ...words(claims.scp)];
      return scopes.every(scope => granted.includes(scope)) ? { subject: String(claims.sub), scopes: granted, claims } : refuse(403, 'insufficient_scope');
    } };
}
