import { defineProvider } from '../catalogue.js';

/** GitHub: 5,000 requests an hour per person, shared with their other tokens and apps; calling on while limited can get
 * an integration banned: a read is retried only after the Retry-After it names. A limit answers 403 or 429. The
 * hourly one has `x-ratelimit-remaining: 0` and lasts until `x-ratelimit-reset` (epoch seconds); a secondary one says
 * so in its message and asks for a minute when no Retry-After names its wait. */
export const github = defineProvider({
  id: 'github', name: 'GitHub', fields: [{ name: 'apiKey', title: 'API key', secret: true }],
  docs: 'https://docs.github.com/en/rest/authentication/authenticating-to-the-rest-api',
  categories: ['code'],
  // An OAuth app, which anyone registers under their account; with no scope its token reads public data and `/user`.
  // Then a personal access token.
  // https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token', authorizeParams: { response_type: 'code' } },
  { kind: 'key' }],
  scopes: { default: [] },
  // Deletes the one token this connection holds, signed by the app's client; the person's other tokens of the app stay:
  // https://docs.github.com/en/rest/apps/oauth-applications#delete-an-app-token
  revoke: { client: { url: 'https://api.github.com/applications/{clientId}/token', method: 'DELETE', token: 'access',
    body: { access_token: '{token}' }, json: true, basic: ['{clientId}', '{clientSecret}'] } },
  // The latest API version: it drops `assignee` and `merge_commit_sha`, which the client never reads. GitHub refuses a
  // request without a User-Agent.
  http: { baseUrl: 'https://api.github.com',
    headers: { accept: 'application/vnd.github+json', 'x-github-api-version': '2026-03-10', 'user-agent': '0-integrations' },
    retry: { onlyStated: true }, rateLimit: { defaultWaitMs: 60_000, when: [
      { status: 403, header: 'x-ratelimit-remaining', equals: '0', wait: { header: 'x-ratelimit-reset', unit: 'epochSeconds' } },
      { status: 429, header: 'x-ratelimit-remaining', equals: '0', wait: { header: 'x-ratelimit-reset', unit: 'epochSeconds' } },
      { status: 429 }, { status: 403, header: 'retry-after' }, { status: 403, path: 'message', contains: 'rate limit' },
    ] } },
  identify: { request: { path: '/user' }, id: 'id', name: 'login' },
});
