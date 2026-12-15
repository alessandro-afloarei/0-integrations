import { defineProvider } from '../catalogue-helpers.js';
export const gitlab = defineProvider({
  id: 'gitlab', name: 'GitLab', docs: 'https://docs.gitlab.com/api/rest/authentication/', categories: ['code'],
  fields: [{ name: 'host', title: 'GitLab host', default: 'gitlab.com', help: 'gitlab.com, or the host name of your own GitLab, with the port and relative URL its external URL has (gitlab.example.com:2443, example.com/gitlab), without https:// and without a port of 443. A server on plain HTTP, or with a certificate that is not publicly trusted, cannot connect.' }, { name: 'accessToken', title: 'Personal access token', secret: true }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{host}/oauth/authorize', tokenUrl: 'https://{host}/oauth/token', authorizeParams: { response_type: 'code' }, repeat: ['redirect_uri'] }, { kind: 'key', send: { header: 'private-token' } }],
  scopes: { default: ['read_user'] },
  revoke: { url: 'https://{host}/oauth/revoke', token: ['refresh', 'access'] },
  http: { baseUrl: 'https://{host}/api/v4', host: '*', retry: {} },
  identify: { request: { path: '/user' }, id: 'id', name: 'username' },
  webhook: { kind: 'standard', deliveryId: { header: 'webhook-id' } },
});
