import { defineProvider } from '../catalogue.js';
import { bodyReq, pathStr, queryInt, queryStr } from '../catalogue-helpers.js';
const email = { 'uuid?': 'string', 'messageId?': 'string', 'email?': 'string', 'subject?': 'string', 'date?': 'string', 'from?': 'string', 'templateId?': 'integer' } as const;
const recipient = { email: 'string', 'name?': 'string' } as const;
const ref = 'https://developers.brevo.com/reference';
export const brevo = defineProvider({
  id: 'brevo', name: 'Brevo', docs: 'https://developers.brevo.com/docs/apps-public-apps', categories: ['mail'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'For your own Brevo account (an app for other Brevo accounts connects with the OAuth 2 sign-in): an API key from SMTP & API settings, then API keys (shown once). Every send uses the plan\'s email credits.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://oauth.brevo.com/realms/partner/oauth/authorize', tokenUrl: 'https://oauth.brevo.com/realms/partner/oauth/token', clientAuth: 'none', authorizeParams: { response_type: 'code' } }, { kind: 'key', send: { header: 'api-key' } }, { kind: 'token', fields: [{ name: 'clientId', title: 'Client ID', help: 'For your own Brevo account: the client ID of a machine-to-machine app (private, never public) granted account:read, transactional.email:read and transactional.email:write.' }, { name: 'clientSecret', title: 'Client secret', secret: true, help: 'The same app\'s client secret. Every send uses the plan\'s email credits.' }], request: { url: 'https://api.brevo.com/realms/partner/oauth/token', body: { grant_type: 'client_credentials', client_id: '{clientId}', client_secret: '{clientSecret}', scope: 'account:read transactional.email:read transactional.email:write' } } }],
  scopes: { default: ['account:read', 'transactional.email:read', 'transactional.email:write'], sets: { marketing: ['contacts:read', 'campaigns.email:read'] } },
  revoke: { url: 'https://oauth.brevo.com/realms/partner/oauth/revoke', token: ['refresh', 'access'] },
  http: { baseUrl: 'https://api.brevo.com/v3', retry: { onlyStated: true } },
  errors: { detail: 'code' },
  identify: { request: { path: '/account' }, id: 'organization_id', name: ['companyName', 'email'] },
  paging: { emails: { kind: 'offset', send: { query: 'offset' }, list: 'transactionalEmails', total: { entries: 'count' } } },
  webhook: { kind: 'token', header: 'client-secret' },
  operations: {
    'emails.list': { docs: `${ref}/get-transac-emails-list`, path: '/smtp/emails', paging: 'emails', records: 'transactionalEmails', params: { email: { in: 'query', type: 'string', description: 'The recipient.' }, templateId: queryInt, messageId: queryStr, startDate: { in: 'query', type: 'string', description: 'YYYY-MM-DD; needs `endDate`, at most a month apart (else the last 30 days).' }, endDate: { in: 'query', type: 'string', description: 'YYYY-MM-DD; needs `startDate`.' }, limit: { in: 'query', type: 'integer', description: '500 by default.' } }, anyOf: [['email'], ['templateId'], ['messageId']], result: { 'count?': 'integer', 'transactionalEmails?': [email] } },
    'emails.get': { docs: `${ref}/get-transac-email-content`, path: '/smtp/emails/{uuid}', notFound: 'null', params: { uuid: pathStr }, result: { date: 'string', email: 'string', events: [{ name: 'string', time: 'string' }], subject: 'string', 'attachmentCount?': 'integer', 'body?': 'string', 'templateId?': 'integer' } },
    'domains.list': { docs: `${ref}/get-domains`, path: '/senders/domains', result: { domains: [{ id: 'string', 'domain_name?': 'string', 'authenticated?': 'boolean', 'verified?': 'boolean', 'provider?': 'string' }], 'count?': 'integer', 'current_page?': 'integer', 'total_pages?': 'integer' } },
    'emails.create': { docs: `${ref}/send-transac-email`, method: 'POST', path: '/smtp/email', kind: 'write', params: { sender: { in: 'body', type: { email: 'string', 'name?': 'string' }, required: true, description: 'The sender\'s address, and its name.' }, to: { in: 'body', type: [recipient], required: true }, subject: bodyReq, htmlContent: { in: 'body', type: 'string', description: 'The HTML body, inline (no template): this or `textContent`, one of them.' }, textContent: { in: 'body', type: 'string', description: 'The plain-text body, inline: this or `htmlContent`, one of them.' } }, anyOf: [['htmlContent'], ['textContent']], result: { 'messageId?': 'string' } },
  },
});
