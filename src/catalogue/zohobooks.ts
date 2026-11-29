import { defineProvider } from '../catalogue.js';

/** Zoho Books on OAuth 2, per data centre: the person picks theirs, the consent and the token requests go to its Zoho
 * Accounts host ("You must use your domain-specific Zoho Accounts URL to generate grant token, access and refresh
 * tokens"), and calls go to the API host the token answer names (`api_domain`). The app enables each data centre for
 * its client in the Zoho API console: https://www.zoho.com/accounts/protocol/oauth/multi-dc.html. Left out: the UAE
 * and China centres, whose accounts hosts no Zoho Accounts page lists, and the UK one, which no Books page lists.
 * ZohoBooks.settings.READ, which listing the organizations needs, also reads items, expense categories, users, taxes
 * and currencies. No revoke: the page does not say which token ends what. Every call names its organization
 * (`organization_id`, from `GET /organizations`). */
const ref = 'https://www.zoho.com/books/api/v3';
/** US, EU, IN, AU, JP, CA and SA: the accounts hosts the Zoho Accounts page lists, and Books' API host of each. */
const accounts = ['accounts.zoho.com', 'accounts.zoho.eu', 'accounts.zoho.in', 'accounts.zoho.com.au', 'accounts.zoho.jp',
  'accounts.zohocloud.ca', 'accounts.zoho.sa'] as const;
const apis = ['www.zohoapis.com', 'www.zohoapis.eu', 'www.zohoapis.in', 'www.zohoapis.com.au', 'www.zohoapis.jp',
  'www.zohoapis.ca', 'www.zohoapis.sa'] as const;

export const zohobooks = defineProvider({
  id: 'zohobooks', name: 'Zoho Books', docs: `${ref}/oauth/`,
  categories: ['finance'],
  fields: [{ name: 'accountsHost', title: 'Data centre', choices: accounts, default: 'accounts.zoho.com',
    help: 'The Zoho Accounts host of your data centre, by the domain you reach Zoho Books on: United States (.com) accounts.zoho.com, Europe (.eu) accounts.zoho.eu, India (.in) accounts.zoho.in, Australia (.com.au) accounts.zoho.com.au, Japan (.jp) accounts.zoho.jp, Canada (.ca) accounts.zohocloud.ca, Saudi Arabia (.sa) accounts.zoho.sa.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{accountsHost}/oauth/v2/auth', tokenUrl: 'https://{accountsHost}/oauth/v2/token',
    scopeSeparator: ',', authorizeParams: { response_type: 'code', access_type: 'offline' },
    send: { header: 'authorization', value: 'Zoho-oauthtoken {token}' } }],
  scopes: { default: ['ZohoBooks.contacts.READ', 'ZohoBooks.settings.READ'] },
  save: { apiDomain: 'tokenAnswer.api_domain' },
  // The API hosts first, so the kit's named host is one.
  http: { baseUrl: 'https://{apiDomain}/books/v3', host: [...apis, ...accounts] },
  errors: { detail: 'code' },
  // One login reaches every organization it belongs to: a credential check, no account id.
  identify: { request: { path: '/organizations' } },
  paging: { contacts: { kind: 'page', send: { query: 'page' }, list: 'contacts', more: 'page_context.has_more_page' } },
  operations: {
    'contacts.list': { docs: `${ref}/contacts/`, path: '/contacts', paging: 'contacts', records: 'contacts',
      params: { organization_id: { in: 'query', type: 'string', required: true, description: 'An `organization_id` from GET /organizations.' },
        contact_type: { in: 'query', type: 'string', enum: ['customer', 'vendor'] },
        per_page: { in: 'query', type: 'integer', description: 'Records per page.' } },
      result: { contacts: [{ contact_id: 'integer', 'contact_name?': 'string', 'company_name?': 'string', 'contact_type?': 'string',
        'status?': 'string', 'email?': 'string', 'last_modified_time?': 'string' }] } },
  },
});
