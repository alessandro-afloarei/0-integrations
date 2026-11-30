import { defineProvider } from '../catalogue.js';

/** GitLab, gitlab.com or the person's own: the host is typed, so it is reached only through the address guard unless
 * the app passes its own `fetch`. A server may answer on another HTTPS port (https://docs.gitlab.com/omnibus/settings/ssl/)
 * or under a relative URL (https://docs.gitlab.com/install/relative_url/), both typed with the host. A personal access
 * token travels in `PRIVATE-TOKEN`; `GET /user` names the account, whose id is local to that host: an app keys the
 * connection by host and account id. */
export const gitlab = defineProvider({
  id: 'gitlab', name: 'GitLab', docs: 'https://docs.gitlab.com/api/rest/authentication/',
  categories: ['code'],
  fields: [{ name: 'host', title: 'GitLab host', default: 'gitlab.com', help: 'gitlab.com, or the host name of your own GitLab, with the port and relative URL its external URL has (gitlab.example.com:2443, example.com/gitlab), without https:// and without a port of 443. A server on plain HTTP, or with a certificate that is not publicly trusted, cannot connect.' },
    { name: 'accessToken', title: 'Personal access token', secret: true }],
  // OAuth 2 on that host, the app's client registered there (https://docs.gitlab.com/api/oauth2/); then the token.
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{host}/oauth/authorize', tokenUrl: 'https://{host}/oauth/token',
    // The refresh's `redirect_uri` "must match the redirect_uri used in the original authorization request".
    authorizeParams: { response_type: 'code' }, repeat: ['redirect_uri'] },
  { kind: 'key', send: { header: 'private-token' } }],
  scopes: { default: ['read_user'] },
  revoke: { url: 'https://{host}/oauth/revoke', token: ['refresh', 'access'] },
  http: { baseUrl: 'https://{host}/api/v4', host: '*', retry: {} },
  identify: { request: { path: '/user' }, id: 'id', name: 'username' },
  // A signing token follows Standard Webhooks; `webhook-id` stays the same across retries
  // (https://docs.gitlab.com/user/project/integrations/webhooks/).
  webhook: { kind: 'standard', deliveryId: { header: 'webhook-id' } },
});
