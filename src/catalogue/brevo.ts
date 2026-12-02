import { defineProvider } from '../catalogue.js';

/** Brevo: OAuth 2 as a public app, which Brevo reviews before other accounts authorize it, or an API key or a
 * machine-to-machine token (a private app's client credentials) for your own account; its Developer Terms bar an app
 * from collecting other accounts' API keys: https://developers.brevo.com/docs/apps-developer-terms. A send emails its
 * recipients, spending email credits: https://developers.brevo.com/reference/get-account */
const email = { 'uuid?': 'string', 'messageId?': 'string', 'email?': 'string', 'subject?': 'string', 'date?': 'string',
  'from?': 'string', 'templateId?': 'integer' } as const;
const recipient = { email: 'string', 'name?': 'string' } as const;
const ref = 'https://developers.brevo.com/reference';

export const brevo = defineProvider({
  id: 'brevo', name: 'Brevo', docs: 'https://developers.brevo.com/docs/apps-public-apps',
  categories: ['mail'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'For your own Brevo account (an app for other Brevo accounts connects with the OAuth 2 sign-in): an API key from SMTP & API settings, then API keys (shown once). Every send uses the plan\'s email credits.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://oauth.brevo.com/realms/partner/oauth/authorize',
    tokenUrl: 'https://oauth.brevo.com/realms/partner/oauth/token', clientAuth: 'none', authorizeParams: { response_type: 'code' } },
  { kind: 'key', send: { header: 'api-key' } },
  // One account per credential, a token of about an hour and no refresh token:
  // https://developers.brevo.com/docs/oauth-m2m-authentication
  { kind: 'token', fields: [{ name: 'clientId', title: 'Client ID',
    help: 'For your own Brevo account: the client ID of a machine-to-machine app (private, never public) granted account:read, transactional.email:read and transactional.email:write.' },
  { name: 'clientSecret', title: 'Client secret', secret: true, help: 'The same app\'s client secret. Every send uses the plan\'s email credits.' }],
  request: { url: 'https://api.brevo.com/realms/partner/oauth/token', body: { grant_type: 'client_credentials', client_id: '{clientId}',
    client_secret: '{clientSecret}', scope: 'account:read transactional.email:read transactional.email:write' } } }],
  // Each must be registered on the app (a new app has the contacts and CRM ones; else `invalid_scope`), and `:write`
  // does not include `:read`: https://developers.brevo.com/docs/oauth-scopes
  scopes: { default: ['account:read', 'transactional.email:read', 'transactional.email:write'] },
  // A 429's reset header counts in the limit's own unit: https://developers.brevo.com/docs/limit-headers
  // RFC 7009, the refresh token first (§2.1), at the server's `revocation_endpoint`; the metadata lists no
  // `revocation_endpoint_auth_methods_supported`, and RFC 8414 §2's default, Basic, needs a secret: "A public app has no
  // client secret", its refresh sending "`client_id` and `refresh_token` … with no `client_secret`", so the revoke
  // sends `client_id` alone: https://developers.brevo.com/docs/apps-public-apps,
  // https://oauth.brevo.com/realms/partner/.well-known/oauth-authorization-server
  revoke: { url: 'https://oauth.brevo.com/realms/partner/oauth/revoke', token: ['refresh', 'access'] },
  http: { baseUrl: 'https://api.brevo.com/v3', retry: { onlyStated: true } },
  errors: { detail: 'code' },
  identify: { request: { path: '/account' }, id: 'organization_id', name: ['companyName', 'email'] },
  // The email list is optional in its answer: the walk ends at `count`, "Total number of transactional emails available
  // on your account according to the passed filter", itself optional, so a page without it is `invalid_response`.
  paging: { emails: { kind: 'offset', send: { query: 'offset' }, list: 'transactionalEmails', total: { entries: 'count' } } },
  // Nothing is signed: the app adds a `client-secret` request header holding its secret when it creates the webhook,
  // then passes that secret: https://developers.brevo.com/docs/secured-webhooks
  webhook: { kind: 'token', header: 'client-secret' },
  operations: {
    'emails.list': { docs: `${ref}/get-transac-emails-list`, path: '/smtp/emails', paging: 'emails', records: 'transactionalEmails',
      params: { email: { in: 'query', type: 'string', description: 'The recipient.' }, templateId: { in: 'query', type: 'integer' },
        messageId: { in: 'query', type: 'string' },
        startDate: { in: 'query', type: 'string', description: 'YYYY-MM-DD; needs `endDate`, at most a month apart (else the last 30 days).' },
        endDate: { in: 'query', type: 'string', description: 'YYYY-MM-DD; needs `startDate`.' },
        limit: { in: 'query', type: 'integer', description: '500 by default.' } },
      anyOf: [['email'], ['templateId'], ['messageId']],
      result: { 'count?': 'integer', 'transactionalEmails?': [email] } },
    'emails.get': { docs: `${ref}/get-transac-email-content`, path: '/smtp/emails/{uuid}', notFound: 'null',
      params: { uuid: { in: 'path', type: 'string', required: true } }, result: { date: 'string', email: 'string',
        events: [{ name: 'string', time: 'string' }], subject: 'string', 'attachmentCount?': 'integer', 'body?': 'string',
        'templateId?': 'integer' } },
    'domains.list': { docs: `${ref}/get-domains`, path: '/senders/domains',
      result: { domains: [{ id: 'string', 'domain_name?': 'string', 'authenticated?': 'boolean', 'verified?': 'boolean',
        'provider?': 'string' }], 'count?': 'integer', 'current_page?': 'integer', 'total_pages?': 'integer' } },
    'emails.create': { docs: `${ref}/send-transac-email`, method: 'POST', path: '/smtp/email', kind: 'write',
      params: { sender: { in: 'body', type: { email: 'string', 'name?': 'string' }, required: true,
        description: 'The sender\'s address, and its name.' },
      to: { in: 'body', type: [recipient], required: true }, subject: { in: 'body', type: 'string', required: true },
      htmlContent: { in: 'body', type: 'string', description: 'The HTML body, inline (no template): this or `textContent`, one of them.' },
      textContent: { in: 'body', type: 'string', description: 'The plain-text body, inline: this or `htmlContent`, one of them.' } },
      anyOf: [['htmlContent'], ['textContent']], result: { 'messageId?': 'string' } },
  },
});
