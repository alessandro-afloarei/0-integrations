import { createHash, randomUUID } from 'node:crypto';
import type { OAuthClient } from '../oauth.js';
import type { Route } from '../testing.js';
import type { MailboxEmail, MailboxEvent, MailboxEventTime } from './mailbox.js';

export type FakeMailbox = { address: string; name: string; emails: readonly MailboxEmail[];
  calendar: { id: string; name: string }; events: readonly MailboxEvent[]; utcOffsetMinutes?: number };

const eventInstant = (time: MailboxEventTime) => Date.parse('date' in time ? `${time.date}T00:00:00Z` : time.date_time);

export const eventsIn = (events: readonly MailboxEvent[], start: number, end: number) => events
  .filter(event => eventInstant(event.start) < end && eventInstant(event.end) > start)
  .sort((a, b) => eventInstant(a.start) - eventInstant(b.start));

const challengeOf = (verifier: string) => createHash('sha256').update(verifier).digest('base64url');

/** Shared OAuth 2 authorize + PKCE + code/refresh routes for Google & Microsoft mailbox fakes. */
export function fakeMailboxOAuth(spec: {
  prefix: string; authorizeUrl: string; tokenUrl: string; scopes: readonly string[];
  client: OAuthClient; redirectUri: string; signIn: (state: string) => string | null | Promise<string | null>;
  tokens?: Readonly<Record<string, string>> | undefined; granted?: ((address: string) => readonly string[]) | undefined;
  extraAuthorizeCheck?: (params: URLSearchParams) => boolean;
  rotateRefresh: boolean; expiresIn: number; extExpiresIn?: number;
  badAuthorize: string; badClient: string; badGrant: string;
}): { routes: Route[]; resolve: (request: Request) => { address: string; scopes: readonly string[] } | undefined } {
  if (!URL.canParse(spec.redirectUri)) throw new TypeError('fake_redirect_uri_invalid');
  const codes = new Map<string, { address: string; challenge: string }>();
  const scopesOf = (address: string) => spec.granted?.(address) ?? spec.scopes;
  const accessTokens = new Map<string, { address: string; scopes: readonly string[] }>(
    Object.entries(spec.tokens ?? {}).map(([token, address]) => [token, { address, scopes: spec.scopes }]));
  const refreshTokens = new Map<string, string>();
  const issue = (address: string, refresh: string, includeRefresh: boolean) => {
    const access = `fake-${spec.prefix}-access-${randomUUID()}`;
    accessTokens.set(access, { address, scopes: scopesOf(address) });
    return Response.json({ token_type: 'Bearer', scope: scopesOf(address).join(' '), expires_in: spec.expiresIn,
      ...(spec.extExpiresIn !== undefined ? { ext_expires_in: spec.extExpiresIn } : {}),
      access_token: access, ...(includeRefresh ? { refresh_token: refresh } : {}) });
  };
  const routes: Route[] = [
    { method: 'GET', url: spec.authorizeUrl, async respond(request) {
      const params = new URL(request.url).searchParams;
      const scopes = new Set((params.get('scope') ?? '').split(' '));
      const [state, challenge] = [params.get('state') ?? '', params.get('code_challenge') ?? ''];
      if (params.get('client_id') !== spec.client.clientId || params.get('redirect_uri') !== spec.redirectUri
        || params.get('response_type') !== 'code' || params.get('code_challenge_method') !== 'S256' || !challenge || !state.trim()
        || !spec.scopes.every(s => scopes.has(s)) || (spec.extraAuthorizeCheck && !spec.extraAuthorizeCheck(params))) {
        return new Response(spec.badAuthorize, { status: 400 });
      }
      const back = new URL(spec.redirectUri);
      back.searchParams.set('state', state);
      const address = await spec.signIn(state);
      if (address === null) { back.searchParams.set('error', 'access_denied'); return Response.redirect(back, 302); }
      const code = `fake-${spec.prefix}-code-${randomUUID()}`;
      codes.set(code, { address, challenge });
      back.searchParams.set('code', code);
      return Response.redirect(back, 302);
    } },
    { method: 'POST', url: spec.tokenUrl, async respond(request) {
      const form = new URLSearchParams(await request.text());
      if (form.get('client_id') !== spec.client.clientId || form.get('client_secret') !== spec.client.clientSecret) {
        return Response.json({ error: 'invalid_client', error_description: spec.badClient }, { status: 401 });
      }
      const invalidGrant = () => Response.json({ error: 'invalid_grant', error_description: spec.badGrant }, { status: 400 });
      if (form.get('grant_type') === 'authorization_code') {
        const pending = codes.get(form.get('code') ?? '');
        codes.delete(form.get('code') ?? '');
        if (!pending || form.get('redirect_uri') !== spec.redirectUri
          || challengeOf(form.get('code_verifier') ?? '') !== pending.challenge) return invalidGrant();
        const refresh = `fake-${spec.prefix}-refresh-${randomUUID()}`;
        refreshTokens.set(refresh, pending.address);
        return issue(pending.address, refresh, true);
      }
      if (form.get('grant_type') === 'refresh_token') {
        const refresh = form.get('refresh_token') ?? '';
        const address = refreshTokens.get(refresh);
        if (address === undefined) return invalidGrant();
        if (!spec.rotateRefresh) return issue(address, refresh, false);
        refreshTokens.delete(refresh);
        const nextRefresh = `fake-${spec.prefix}-refresh-${randomUUID()}`;
        refreshTokens.set(nextRefresh, address);
        return issue(address, nextRefresh, true);
      }
      return Response.json({ error: 'unsupported_grant_type' }, { status: 400 });
    } },
  ];
  const resolve = (request: Request) => {
    const token = /^Bearer (.+)$/u.exec(request.headers.get('authorization') ?? '')?.[1];
    return token === undefined ? undefined : accessTokens.get(token);
  };
  return { routes, resolve };
}
