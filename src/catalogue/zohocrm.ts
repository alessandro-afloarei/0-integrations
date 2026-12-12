import { defineProvider } from '../catalogue.js';
import { pathStr } from '../catalogue-helpers.js';
const ref = 'https://www.zoho.com/crm/developer/docs/api/v8';
const accounts = ['accounts.zoho.com', 'accounts.zoho.eu'] as const;
const lookup = { 'name?': 'string', 'id?': 'string' } as const;
const fields = { fields: { in: 'query', type: 'string', required: true, description: 'The field API names to read, comma-separated, at most 50 (Last_Name,Email).' } } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: '200 by default and at most.' } } as const;
const contact = { id: 'string', 'First_Name?': 'string', 'Last_Name?': 'string', 'Email?': 'string', 'Account_Name?': lookup, 'Owner?': lookup, 'Created_Time?': 'string', 'Modified_Time?': 'string' } as const;
export const zohocrm = defineProvider({
  id: 'zohocrm', name: 'Zoho CRM', docs: `${ref}/multi-dc.html`, categories: ['crm'],
  fields: [{ name: 'accountsHost', title: 'Data centre', choices: accounts, default: 'accounts.zoho.com', help: 'The Zoho Accounts host of your data centre: United States accounts.zoho.com, Europe accounts.zoho.eu.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://accounts.zoho.com/oauth/v2/auth', tokenUrl: 'https://{accountsHost}/oauth/v2/token', scopeSeparator: ',', authorizeParams: { response_type: 'code', access_type: 'offline' }, send: { header: 'authorization', value: 'Zoho-oauthtoken {token}' } }],
  scopes: { default: ['ZohoCRM.users.READ', 'ZohoCRM.modules.contacts.READ', 'ZohoCRM.modules.accounts.READ', 'ZohoCRM.modules.deals.READ'] },
  save: { apiDomain: 'tokenAnswer.api_domain' },
  http: { baseUrl: 'https://{apiDomain}/crm/v8', host: ['www.zohoapis.com', 'www.zohoapis.eu', ...accounts] },
  identify: { request: { path: '/users', query: { type: 'CurrentUser' } }, id: 'users.0.id', name: ['users.0.full_name', 'users.0.email'] },
  // The first response already includes the token. Page numbers stop at 2,000 records and cannot be combined with it.
  paging: { page: { kind: 'cursor', next: 'info.next_page_token', send: { query: 'page_token' }, more: 'info.more_records', requireMore: true } },
  operations: {
    'contacts.list': { docs: `${ref}/get-records.html`, path: '/Contacts', paging: 'page', records: 'data', params: { ...fields, ...perPage }, result: { data: [contact] } },
    'contacts.get': { docs: `${ref}/get-records.html`, path: '/Contacts/{id}', params: { id: pathStr, fields: { in: 'query', type: 'string', description: 'The field API names to read, comma-separated; optional for one record.' } }, result: { data: [contact] } },
    'accounts.list': { docs: `${ref}/get-records.html`, path: '/Accounts', paging: 'page', records: 'data', params: { ...fields, ...perPage }, result: { data: [{ id: 'string', 'Account_Name?': 'string', 'Owner?': lookup, 'Created_Time?': 'string', 'Modified_Time?': 'string' }] } },
    'deals.list': { docs: `${ref}/get-records.html`, path: '/Deals', paging: 'page', records: 'data', params: { ...fields, ...perPage }, result: { data: [{ id: 'string', 'Deal_Name?': 'string', 'Stage?': 'string', 'Pipeline?': 'string', 'Account_Name?': lookup, 'Owner?': lookup, 'Created_Time?': 'string', 'Modified_Time?': 'string' }] } },
  },
});
