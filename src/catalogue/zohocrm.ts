import { defineProvider } from '../catalogue.js';

/** Zoho CRM (v8) on OAuth 2, per data centre: the consent on accounts.zoho.com, the token requests on the person's Zoho
 * Accounts host, calls on the token answer's `api_domain`. Offered: the US and EU centres, the two whose API host the
 * CRM pages name. No revoke, no writes. Each call spends credits of the org's daily allowance:
 * https://www.zoho.com/crm/developer/docs/api/v8/api-limits.html */
const ref = 'https://www.zoho.com/crm/developer/docs/api/v8';
const accounts = ['accounts.zoho.com', 'accounts.zoho.eu'] as const;
const lookup = { 'name?': 'string', 'id?': 'string' } as const;
const fields = { fields: { in: 'query', type: 'string', required: true,
  description: 'The field API names to read, comma-separated, at most 50 (Last_Name,Email).' } } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: '200 by default and at most.' } } as const;
const contact = { id: 'string', 'First_Name?': 'string', 'Last_Name?': 'string', 'Email?': 'string', 'Account_Name?': lookup,
  'Owner?': lookup, 'Created_Time?': 'string', 'Modified_Time?': 'string' } as const;

export const zohocrm = defineProvider({
  id: 'zohocrm', name: 'Zoho CRM', docs: `${ref}/multi-dc.html`,
  categories: ['crm'],
  fields: [{ name: 'accountsHost', title: 'Data centre', choices: accounts, default: 'accounts.zoho.com',
    help: 'The Zoho Accounts host of your data centre: United States accounts.zoho.com, Europe accounts.zoho.eu.' }],
  // The client is registered in Zoho's US centre, the consent host being the centre "where your app is registered"
  // (https://www.zoho.com/developer/oauth/web-server-apps/get-authorization-code.html): one registered in another
  // centre cannot use this entry. It enables Multi DC, its id common to all centres, its secret per centre (an app
  // passes the connection's centre's) unless one serves all: https://www.zoho.com/developer/oauth/multi-dc-support.html
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://accounts.zoho.com/oauth/v2/auth', tokenUrl: 'https://{accountsHost}/oauth/v2/token',
    scopeSeparator: ',', authorizeParams: { response_type: 'code', access_type: 'offline' },
    send: { header: 'authorization', value: 'Zoho-oauthtoken {token}' } }],
  scopes: { default: ['ZohoCRM.users.READ', 'ZohoCRM.modules.contacts.READ', 'ZohoCRM.modules.accounts.READ',
    'ZohoCRM.modules.deals.READ'] },
  save: { apiDomain: 'tokenAnswer.api_domain' },
  // The API hosts first, so the kit's named host is one.
  // No revoke: CRM's own page puts the token in the URL's query ("{Accounts_URL}/oauth/v2/token/revoke?token={refresh_token}":
  // https://www.zoho.com/crm/developer/docs/api/v8/revoke-tokens.html), which no revoke an entry declares sends,
  // and Zoho Accounts' page disagrees on host and path: a form to "{accounts-server-url}/oauth/v2/revoke/token", the
  // host "where your app is registered": https://www.zoho.com/accounts/protocol/oauth/revoke-refresh-token.html
  http: { baseUrl: 'https://{apiDomain}/crm/v8', host: ['www.zohoapis.com', 'www.zohoapis.eu', ...accounts] },
  identify: { request: { path: '/users', query: { type: 'CurrentUser' } }, id: 'users.0.id',
    name: ['users.0.full_name', 'users.0.email'] },
  // A page past the first 2000 records is refused (DISCRETE_PAGINATION_LIMIT_EXCEEDED): a walk fails, never cut short.
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'data', more: 'info.more_records' } },
  operations: {
    'contacts.list': { docs: `${ref}/get-records.html`, path: '/Contacts', paging: 'page', records: 'data',
      params: { ...fields, ...perPage }, result: { data: [contact] } },
    'contacts.get': { docs: `${ref}/get-records.html`, path: '/Contacts/{id}',
      params: { id: { in: 'path', type: 'string', required: true }, fields: { in: 'query', type: 'string',
        description: 'The field API names to read, comma-separated; optional for one record.' } },
      result: { data: [contact] } },
    'accounts.list': { docs: `${ref}/get-records.html`, path: '/Accounts', paging: 'page', records: 'data',
      params: { ...fields, ...perPage },
      result: { data: [{ id: 'string', 'Account_Name?': 'string', 'Owner?': lookup, 'Created_Time?': 'string', 'Modified_Time?': 'string' }] } },
    'deals.list': { docs: `${ref}/get-records.html`, path: '/Deals', paging: 'page', records: 'data',
      params: { ...fields, ...perPage },
      result: { data: [{ id: 'string', 'Deal_Name?': 'string', 'Stage?': 'string', 'Pipeline?': 'string', 'Account_Name?': lookup,
        'Owner?': lookup, 'Created_Time?': 'string', 'Modified_Time?': 'string' }] } },
  },
});
