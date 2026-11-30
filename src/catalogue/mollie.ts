import { defineProvider } from '../catalogue.js';

/** Mollie: OAuth 2, then an advanced access token for your own organization; both reach the organization. A 429 carries
 * Retry-After in seconds: https://docs.mollie.com/reference/rate-limiting. Lists follow `_links.next`:
 * https://docs.mollie.com/reference/pagination. Webhooks are not declared: the page shows a 32-character signature and
 * two signature headers (https://docs.mollie.com/reference/webhooks-new). */
const ref = 'https://docs.mollie.com/reference';
const money = { 'currency?': 'string', 'value?': 'string' } as const;
const customer = { id: 'string', 'name?': 'string', 'email?': 'string', 'mode?': 'string', 'createdAt?': 'string' } as const;
const invoice = { id: 'string', 'invoiceNumber?': 'string', 'status?': 'string', 'recipientIdentifier?': 'string',
  'totalAmount?': money, 'profileId?': 'string', 'createdAt?': 'string', 'issuedAt?': 'string' } as const;
const payment = { id: 'string', 'status?': 'string', 'description?': 'string', 'amount?': money, 'customerId?': 'string',
  'subscriptionId?': 'string', 'profileId?': 'string', 'createdAt?': 'string' } as const;
const subscription = { id: 'string', status: 'string', amount: money, interval: 'string', startDate: 'string',
  'nextPaymentDate?': 'string', customerId: 'string', createdAt: 'string' } as const;
const testmode = { in: 'query', type: 'boolean', description: 'true reads test mode.' } as const;
const limit = { in: 'query', type: 'integer', description: '50 by default, at most 250.' } as const;
// Both sign-ins are organization-level credentials, for which "the profileId parameter is required" (the payments
// list, a sales invoice create): https://docs.mollie.com/reference/list-payments
const profile = 'The profile (pfl_…) it belongs to.';

export const mollie = defineProvider({
  id: 'mollie', name: 'Mollie', docs: 'https://docs.mollie.com/reference/authentication',
  categories: ['finance'],
  // https://docs.mollie.com/reference/authorize-endpoint, https://docs.mollie.com/reference/oauth-generate-tokens:
  // the client by Basic, an access token for 60 minutes and a refresh token that does not expire. The app is made
  // under Developers > Your apps: https://docs.mollie.com/docs/authentication-via-oauth. A forced approval "revokes"
  // earlier authorizations, and a connect may get the organization's live one back, so a failed connect revokes
  // nothing (`reusesGrant`). The second sign-in is an advanced access token: a profile's API key acts for one profile.
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://my.mollie.com/oauth2/authorize', tokenUrl: 'https://api.mollie.com/oauth2/tokens',
    clientAuth: 'basic', authorizeParams: { response_type: 'code' }, reusesGrant: true,
    help: 'Its customer permission also lets it change and delete customers, which cancels their mandates and subscriptions; its sales invoice permission lets it change and delete draft invoices, and issue an invoice by email or mark it paid.' },
  { kind: 'key', fields: [{ name: 'accessToken', title: 'Advanced access token', secret: true,
    help: 'For your own Mollie organization: an advanced access token (access_…) made under Developers > API access tokens in the Web app (only an Admin can make one), with the permissions organizations.read, which sign-in reads, and customers.read, customers.write, payments.read, subscriptions.read, sales-invoices.read and sales-invoices.write. An app that talks to the Mollie API on behalf of other users connects with the OAuth 2 sign-in.' }] }],
  // The entry declares none of what the OAuth 2 help names: https://docs.mollie.com/reference/update-sales-invoice
  scopes: { default: ['organizations.read', 'customers.read', 'customers.write', 'payments.read', 'subscriptions.read',
    'sales-invoices.read', 'sales-invoices.write'] },
  // Revoking the refresh token "revokes all access tokens that were created using the same authorization", the
  // organization's authorization of the app: a DELETE, the client by Basic, the token in a JSON body.
  // https://docs.mollie.com/reference/oauth-revoke-tokens
  revoke: { client: { url: 'https://api.mollie.com/oauth2/tokens', method: 'DELETE', token: 'refresh',
    body: { token_type_hint: 'refresh_token', token: '{token}' }, json: true, basic: ['{clientId}', '{clientSecret}'] } },
  http: { baseUrl: 'https://api.mollie.com/v2', retry: {} },
  // The current organization, for either sign-in: https://docs.mollie.com/reference/get-current-organization
  identify: { request: { path: '/organizations/me' }, id: 'id', name: 'name' },
  paging: { next: { kind: 'nextUrl', next: '_links.next.href' } },
  operations: {
    'customers.list': { docs: `${ref}/list-customers`, path: '/customers', paging: 'next', records: '_embedded.customers',
      params: { limit, testmode }, result: { _embedded: { customers: [customer] } } },
    'customers.get': { docs: `${ref}/get-customer`, path: '/customers/{customerId}', notFound: 'null',
      params: { customerId: { in: 'path', type: 'string', required: true }, testmode }, result: customer },
    // Makes a customer from a name and an email address.
    'customers.create': { docs: `${ref}/create-customer`, method: 'POST', path: '/customers', kind: 'write',
      params: { name: { in: 'body', type: 'string' }, email: { in: 'body', type: 'string' },
        testmode: { in: 'body', type: 'boolean', description: 'true creates it in test mode.' } },
      result: customer },
    'salesInvoices.list': { docs: `${ref}/list-sales-invoices`, path: '/sales-invoices', paging: 'next',
      records: '_embedded.invoices', params: { limit, testmode }, result: { _embedded: { invoices: [invoice] } } },
    'salesInvoices.get': { docs: `${ref}/get-sales-invoice`, path: '/sales-invoices/{salesInvoiceId}', notFound: 'null',
      params: { salesInvoiceId: { in: 'path', type: 'string', required: true }, testmode }, result: invoice },
    // Makes a draft sales invoice: `status` is fixed to draft, neither sent nor paid; no email field is offered.
    'salesInvoices.create': { docs: `${ref}/create-sales-invoice`, method: 'POST', path: '/sales-invoices', kind: 'write',
      params: { status: { in: 'body', type: 'draft', required: true, description: 'draft: not sent, not paid, editable.' },
        recipientIdentifier: { in: 'body', type: 'string', required: true,
          description: 'Your own unique id for the recipient.' },
        recipient: { in: 'body', required: true, description: 'type is consumer (givenName, familyName) or business (organizationName, with organizationNumber or vatNumber).',
          type: { type: 'string', 'givenName?': 'string', 'familyName?': 'string', 'organizationName?': 'string',
            'organizationNumber?': 'string', 'vatNumber?': 'string', email: 'string', 'phone?': 'string',
            streetAndNumber: 'string', 'streetAdditional?': 'string', postalCode: 'string', city: 'string',
            'region?': 'string', country: 'string', locale: 'string' } },
        lines: { in: 'body', required: true, description: 'Every line in the invoice\'s one currency.',
          type: [{ description: 'string', quantity: 'integer', vatRate: 'string',
            unitPrice: { currency: 'string', value: 'string' } }] },
        paymentTerm: { in: 'body', type: 'string', enum: ['7 days', '14 days', '30 days', '45 days', '60 days', '90 days', '120 days'] },
        vatMode: { in: 'body', type: 'string', enum: ['exclusive', 'inclusive'] },
        memo: { in: 'body', type: 'string', description: 'Shown on the invoice PDF.' },
        profileId: { in: 'body', type: 'string', required: true, description: profile },
        testmode: { in: 'body', type: 'boolean', description: 'true creates it in test mode.' } },
      result: invoice },
    'payments.list': { docs: `${ref}/list-payments`, path: '/payments', paging: 'next', records: '_embedded.payments',
      params: { limit, profileId: { in: 'query', type: 'string', required: true, description: profile }, testmode }, result: { _embedded: { payments: [payment] } } },
    'payments.get': { docs: `${ref}/get-payment`, path: '/payments/{paymentId}', notFound: 'null',
      params: { paymentId: { in: 'path', type: 'string', required: true }, testmode }, result: payment },
    'subscriptions.list': { docs: `${ref}/list-all-subscriptions`, path: '/subscriptions', paging: 'next',
      records: '_embedded.subscriptions',
      params: { limit, profileId: { in: 'query', type: 'string', description: 'With OAuth, one profile; left out, every profile.' },
        testmode },
      result: { _embedded: { subscriptions: [subscription] } } },
    'subscriptions.get': { docs: `${ref}/get-subscription`, path: '/customers/{customerId}/subscriptions/{subscriptionId}',
      notFound: 'null',
      params: { customerId: { in: 'path', type: 'string', required: true },
        subscriptionId: { in: 'path', type: 'string', required: true }, testmode },
      result: subscription },
  },
});
