import { verify } from 'node:crypto';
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

// A key set is asked for again when it is this old, or holds no key for a token: at most this often, so made-up key ids cannot make the endpoint flood the issuer.
const KEYS_FRESH_MS = 600_000, KEYS_RETRY_MS = 60_000, CLOCK_SKEW_S = 60, TIMEOUT_MS = 10_000;
const B64URL = /^[\w-]+$/u;
const text = (bytes: string) => Buffer.from(bytes, 'base64url').toString('utf8');

/**
 * Makes your MCP endpoint a resource that assistants can sign in to with OAuth, against an authorization server you already have.
 * `metadata()` is the document they find that server through, and `authorize(request)` answers either with who the token is for, or with the refusal to return.
 * A token is a JWT signed by the issuer with RS256 or ES256, for this resource as its audience.
 */
export function mcpAuth({ resource, issuer, scopes = [], metadataUrl, fetch: send = fetch }: McpAuthConfig): McpAuth {
  const { origin, pathname } = new URL(resource);
  // RFC 9728: the well-known segment goes in front of the resource's own path.
  const pointer = metadataUrl ?? `${origin}/.well-known/oauth-protected-resource${pathname === '/' ? '' : pathname}`;
  const refuse = (status: 401 | 403, error?: 'invalid_token' | 'insufficient_scope') => new Response(null, { status, headers: { 'www-authenticate':
    [`Bearer resource_metadata="${pointer}"`, ...(scopes.length > 0 ? [`scope="${scopes.join(' ')}"`] : []), ...(error ? [`error="${error}"`] : [])].join(', ') } });

  const json = async (url: string) => {
    const answer = await send(url, { headers: { accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) });
    return answer.ok ? parseJson(await answer.text()) : undefined;
  };
  let keys: { jwks: string; at: number } | undefined, asked = -Infinity;
  const keySet = async (missing: boolean) => {
    if (keys && Date.now() - keys.at < KEYS_FRESH_MS && !(missing && Date.now() - asked >= KEYS_RETRY_MS)) return keys.jwks;
    asked = Date.now();
    const { host, pathname: path, origin: at } = new URL(issuer), under = path === '/' ? '' : path;
    // RFC 8414 puts the well-known segment before the issuer's path, OpenID Connect after it. An issuer has one of the two.
    const found = await json(`${at}/.well-known/oauth-authorization-server${under}`) ?? await json(`${at}${under}/.well-known/openid-configuration`);
    // The document must be this issuer's own: one that names another issuer is not the one the app trusts.
    if (!isRecord(found) || found.issuer !== issuer || typeof found.jwks_uri !== 'string') throw new TypeError(`issuer_metadata_invalid: ${host}`);
    const jwks = await json(found.jwks_uri);
    if (!isRecord(jwks) || !Array.isArray(jwks.keys)) throw new TypeError(`issuer_keys_invalid: ${host}`);
    keys = { jwks: JSON.stringify(jwks), at: Date.now() };
    return keys.jwks;
  };

  async function verified(token: string): Promise<Readonly<Record<string, unknown>> | null> {
    const [head = '', body = '', signature = '', ...more] = token.split('.');
    if (more.length > 0 || ![head, body, signature].every(part => B64URL.test(part))) return null;
    const header = parseJson(text(head)), claims = parseJson(text(body));
    if (!isRecord(header) || !isRecord(claims) || typeof header.kid !== 'string' || 'crit' in header) return null;
    // Only these two, by name: a token that names its own way of being checked, `none` or a shared secret, is refused.
    if (header.alg !== 'RS256' && header.alg !== 'ES256') return null;
    const key = jwksPublicKey(await keySet(false), header.kid, header.alg) ?? jwksPublicKey(await keySet(true), header.kid, header.alg);
    const fits = header.alg === 'RS256' ? key?.asymmetricKeyType === 'rsa' && (key.asymmetricKeyDetails?.modulusLength ?? 0) >= 2048
      : key?.asymmetricKeyType === 'ec' && key.asymmetricKeyDetails?.namedCurve === 'prime256v1';
    if (!key || !fits || !verify('sha256', Buffer.from(`${head}.${body}`), header.alg === 'ES256' ? { key, dsaEncoding: 'ieee-p1363' } : key, Buffer.from(signature, 'base64url'))) return null;
    const now = Date.now() / 1000, audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    return claims.iss === issuer && audience.includes(resource) && typeof claims.exp === 'number' && claims.exp > now - CLOCK_SKEW_S
      && (claims.nbf === undefined || (typeof claims.nbf === 'number' && claims.nbf <= now + CLOCK_SKEW_S)) && typeof claims.sub === 'string' && claims.sub !== '' ? claims : null;
  }

  return {
    metadataUrl: pointer,
    metadata: () => Response.json({ resource, authorization_servers: [issuer], bearer_methods_supported: ['header'], ...(scopes.length > 0 ? { scopes_supported: scopes } : {}) },
      { headers: { 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=3600' } }),
    async authorize(request: Request): Promise<McpToken | Response> {
      const [, token] = /^Bearer +([\w.~+/-]+=*)$/iu.exec(request.headers.get('authorization') ?? '') ?? [];
      if (token === undefined) return refuse(401);
      const claims = await verified(token);
      if (!claims) return refuse(401, 'invalid_token');
      const granted = typeof claims.scope === 'string' ? claims.scope.split(' ').filter(Boolean) : Array.isArray(claims.scp) ? claims.scp.filter(each => typeof each === 'string') : [];
      return scopes.every(scope => granted.includes(scope)) ? { subject: String(claims.sub), scopes: granted, claims } : refuse(403, 'insufficient_scope');
    } };
}
