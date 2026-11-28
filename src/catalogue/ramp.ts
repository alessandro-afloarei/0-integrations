import { defineProvider } from '../catalogue.js';

/** Ramp: OAuth 2 for other businesses, on an app the developer creates under Company, Developer, which Ramp approves
 * before production access: https://docs.ramp.com/llms-guides/build-with-ramp.txt. Live hosts only
 * (https://docs.ramp.com/llms-guides/getting-started.txt). A 429 "can block subsequent requests for 60 seconds":
 * https://docs.ramp.com/llms-guides/rate-limiting.txt */
const account = { id: 'string', 'account_name?': 'string', 'account_number_last_four?': 'string', 'account_subtype?': 'string',
  'connection_provider?': 'string', 'financial_institution_name?': 'string', 'has_ach_details?': 'boolean' } as const;
const transaction = { id: 'string', 'state?': 'string', 'merchant_name?': 'string', 'memo?': 'string', 'card_id?': 'string',
  'user_transaction_time?': 'string', 'settlement_date?': 'string', 'entity_amount?': { 'value?': 'integer', 'currency?': 'string' } } as const;
const vendor = { id: 'string', 'name?': 'string', 'display_name?': 'string', 'country?': 'string', 'is_active?': 'boolean',
  'vendor_owner_id?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const pageSize = { page_size: { in: 'query', type: 'integer', description: '20 by default, from 2 to 100.' } } as const;
const address = { in: 'body', type: { address_line_1: 'string', 'address_line_2?': 'string', city: 'string', country: 'string',
  postal_code: 'string', 'state?': 'string' },
  description: 'Ramp mails this vendor\'s check payments to its address on file. The state is required for addresses in US, CA and AU.' } as const;
const vendorId = { vendor_id: { in: 'path', type: 'string', required: true } } as const;
const ref = 'https://docs.ramp.com/developer-api/v1/api';

export const ramp = defineProvider({
  id: 'ramp', name: 'Ramp', docs: 'https://docs.ramp.com/llms-guides/authorization.txt',
  categories: ['finance'],
  // The authorize URL is the guide's; the reference's security scheme writes `https://api.ramp.com/v1/authorize`.
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://app.ramp.com/v1/authorize', tokenUrl: 'https://api.ramp.com/developer/v1/token',
    clientAuth: 'basic', authorizeParams: { response_type: 'code' } },
  { kind: 'token', fields: [{ name: 'clientId', title: 'Client ID',
    help: 'For your own Ramp business: an app for other Ramp businesses connects with the OAuth 2 sign-in. Make an app under Company, Developer as an admin, add the Client Credentials grant type and allow the scopes business:read, bank_accounts:read, transactions:read, cards:read, users:read, vendors:read and vendors:write.' },
  { name: 'clientSecret', title: 'Client secret', secret: true }],
  request: { url: 'https://api.ramp.com/developer/v1/token', basic: ['{clientId}', '{clientSecret}'],
    body: { grant_type: 'client_credentials',
      scope: 'business:read bank_accounts:read transactions:read cards:read users:read vendors:read vendors:write' } } }],
  // vendors:write also lets a token "Add to a vendor's bank account details" and choose the one used as its default
  // payment method (https://docs.ramp.com/openapi/developer-api.json); the entry declares neither.
  scopes: { default: ['business:read', 'bank_accounts:read', 'transactions:read', 'cards:read', 'users:read', 'vendors:read',
    'vendors:write'] },
  revoke: { url: 'https://api.ramp.com/developer/v1/token/revoke', token: ['refresh', 'access'] },
  http: { baseUrl: 'https://api.ramp.com/developer/v1', retry: { defaultWaitMs: 60_000 } },
  identify: { request: { path: '/business' }, id: 'id', name: 'business_name_legal' },
  // https://docs.ramp.com/llms-guides/error-handling.txt
  errors: { detail: 'error_v2.error_code' },
  // `X-Ramp-Signature`: the hex HMAC-SHA256 of the raw body; the body's `id` is "constant across retries":
  // https://docs.ramp.com/llms-guides/webhooks.txt
  webhook: { kind: 'hmac', header: 'x-ramp-signature', deliveryId: { body: ['id'] } },
  // https://docs.ramp.com/llms-guides/pagination.txt
  paging: { next: { kind: 'nextUrl', next: 'page.next' } },
  operations: {
    'accounts.list': { docs: `${ref}/bank-accounts#get-developer-v1-bank-accounts`, path: '/bank-accounts', paging: 'next',
      records: 'data', params: { connection_provider: { in: 'query', type: 'string',
        enum: ['finicity', 'manual', 'plaid', 'ramp_brokerage', 'ramp_wallet', 'teller'] }, ...pageSize },
      result: { data: [account] } },
    'accounts.get': { docs: `${ref}/bank-accounts#get-developer-v1-bank-accounts-bank-account-id`,
      path: '/bank-accounts/{bank_account_id}', notFound: 'null',
      params: { bank_account_id: { in: 'path', type: 'string', required: true } }, result: account },
    'transactions.list': { docs: `${ref}/transactions#get-developer-v1-transactions`, path: '/transactions', paging: 'next',
      records: 'data', params: { user_id: { in: 'query', type: 'string' }, card_id: { in: 'query', type: 'string' },
        state: { in: 'query', type: 'string', enum: ['ALL', 'CLEARED', 'COMPLETION', 'DECLINED', 'ERROR', 'PENDING', 'PENDING_INITIATION'],
          description: 'Every state but DECLINED when left out; ALL includes DECLINED.' },
        from_date: { in: 'query', type: 'string', description: 'ISO 8601.' }, to_date: { in: 'query', type: 'string', description: 'ISO 8601.' },
        ...pageSize },
      result: { data: [transaction] } },
    'transactions.get': { docs: `${ref}/transactions#get-developer-v1-transactions-transaction-id`,
      path: '/transactions/{transaction_id}', notFound: 'null',
      params: { transaction_id: { in: 'path', type: 'string', required: true } }, result: transaction },
    'cards.list': { docs: `${ref}/physical-cards#get-developer-v1-cards-physical`, path: '/cards/physical', paging: 'next',
      records: 'data', params: { user_id: { in: 'query', type: 'string', description: 'The card owner.' },
        display_name: { in: 'query', type: 'string' }, ...pageSize },
      result: { data: [{ id: 'string', 'display_name?': 'string', 'last_four?': 'string', 'cardholder_id?': 'string',
        'cardholder_name?': 'string', 'state?': 'string', 'is_suspended?': 'boolean', 'created_at?': 'string' }] } },
    'users.list': { docs: `${ref}/users#get-developer-v1-users`, path: '/users', paging: 'next', records: 'data',
      params: { email: { in: 'query', type: 'string' },
        status: { in: 'query', type: 'string', enum: ['USER_ACTIVE', 'USER_DRAFT', 'USER_INACTIVE', 'USER_SUSPENDED'],
          description: 'Active and inactive users when left out.' }, ...pageSize },
      result: { data: [{ id: 'string', 'email?': 'string', 'first_name?': 'string', 'last_name?': 'string', 'role?': 'string',
        'status?': 'string', 'department_id?': 'string', 'manager_id?': 'string' }] } },
    'vendors.list': { docs: `${ref}/vendors#get-developer-v1-vendors`, path: '/vendors', paging: 'next', records: 'data',
      params: { name: { in: 'query', type: 'string' }, is_active: { in: 'query', type: 'boolean' }, ...pageSize },
      result: { data: [vendor] } },
    'vendors.get': { docs: `${ref}/vendors#get-developer-v1-vendors-vendor-id`, path: '/vendors/{vendor_id}', notFound: 'null',
      params: vendorId, result: vendor },
    // Adds a vendor, approved by default; it pays no one, and no payment or tax details are requested from the vendor.
    'vendors.create': { docs: `${ref}/vendors#post-developer-v1-vendors`, method: 'POST', path: '/vendors', kind: 'write',
      params: { name: { in: 'body', type: 'string' },
        business_vendor_contacts: { in: 'body', type: { email: 'string', 'first_name?': 'string', 'last_name?': 'string',
          'phone?': 'string' }, required: true, description: 'The vendor\'s contact.' },
        country: { in: 'body', type: 'string', description: 'Two letters; US when left out.' },
        state: { in: 'body', type: 'string', description: 'A two-letter US state, such as VA; ignored for non-US vendor countries.' },
        address },
      result: vendor },
    // Changes a vendor's name, description, country and state only; never its address, where its checks are mailed.
    'vendors.update': { docs: `${ref}/vendors#patch-developer-v1-vendors-vendor-id`, method: 'PATCH', path: '/vendors/{vendor_id}',
      kind: 'write', params: { ...vendorId, name: { in: 'body', type: 'string' },
        display_name: { in: 'body', type: 'string', description: 'An empty string clears it.' },
        description: { in: 'body', type: 'string' }, country: { in: 'body', type: 'string', description: 'Two letters.' },
        state: { in: 'body', type: 'string', description: 'A two-letter US state; required when the country is US.' } },
      result: vendor },
  },
});
