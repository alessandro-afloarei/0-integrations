import { defineProvider } from '../catalogue.js';

/** Jira Cloud on a member's 3LO grant. The account is the first site the grant reaches: its cloud id is saved, and the
 * API base takes it as a path segment. A read is retried only when its answer names a `Retry-After`; a 429 without one
 * reports its `X-RateLimit-Reset` (https://developer.atlassian.com/cloud/jira/platform/rate-limiting/).
 * An app connecting several Atlassian entries for a person registers an OAuth 2 app each, or later scopes override. */
export const jira = defineProvider({
  id: 'jira', name: 'Jira', docs: 'https://developer.atlassian.com/cloud/jira/platform/oauth-2-3lo-apps/',
  categories: ['tasks'],
  // PKCE S256: https://auth.atlassian.com/.well-known/oauth-authorization-server
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.atlassian.com/authorize', tokenUrl: 'https://auth.atlassian.com/oauth/token',
    json: true, authorizeParams: { audience: 'api.atlassian.com', prompt: 'consent', response_type: 'code' } }],
  scopes: { default: ['read:jira-work', 'read:jira-user', 'offline_access'] },
  // RFC 7009, the refresh token first (§2.1), at the server's `revocation_endpoint`: a form with the client in it
  // (`client_secret_post`), where the token requests are JSON:
  // https://auth.atlassian.com/.well-known/oauth-authorization-server
  revoke: { client: { url: 'https://auth.atlassian.com/oauth/revoke', token: 'refresh',
    body: { token: '{token}', client_id: '{clientId}', client_secret: '{clientSecret}' } } },
  http: { baseUrl: 'https://api.atlassian.com/ex/jira/{cloudId}', bases: { api: 'https://api.atlassian.com' },
    headers: { accept: 'application/json' }, retry: { onlyStated: true },
    rateLimit: { when: [{ status: 429, wait: { header: 'x-ratelimit-reset', unit: 'iso8601' } }] } },
  identify: { request: { base: 'api', path: '/oauth/token/accessible-resources' }, id: '0.id', name: '0.name' },
  save: { cloudId: '0.id' },
});
