import { defineProvider } from '../catalogue.js';

/** Mollie: OAuth 2 through an app made in the Web app (Developers > Your apps), then a profile's API key for your own
 * account. A 429 carries Retry-After in seconds: https://docs.mollie.com/reference/rate-limiting. Lists follow
 * `_links.next`: https://docs.mollie.com/reference/pagination. Webhooks are not declared: the page shows a 32-character
 * signature and two signature headers (https://docs.mollie.com/reference/webhooks-new). */
const ref = 'https://docs.mollie.com/reference';
const money = { 'currency?': 'string', 'value?': 'string' } as const;
const customer = { id: 'string', 'name?': 'string', 'email?': 'string', 'mode?': 'string', 'createdAt?': 'string' } as const;
const invoice = { id: 'string', 'invoiceNumber?': 'string', 'status?': 'string', 'recipientIdentifier?': 'string',
  'totalAmount?': money, 'profileId?': 'string', 'createdAt?': 'string', 'issuedAt?': 'string' } as const;
const payment = { id: 'string', 'status?': 'string', 'description?': 'string', 'amount?': money, 'customerId?': 'string',
  'subscriptionId?': 'string', 'profileId?': 'string', 'createdAt?': 'string' } as const;
const subscription = { id: 'string', status: 'string', amount: money, interval: 'string', startDate: 'string',
  'nextPaymentDate?': 'string', customerId: 'string', createdAt: 'string' } as const;
const testmode = { in: 'query', type: 'boolean',
  description: 'OAuth only: true reads test mode. A live or test API key must not send it.' } as const;
const limit = { in: 'query', type: 'integer', description: '50 by default, at most 250.' } as const;
const profile = 'Required with OAuth (an organization-level credential); an API key must not send it.';

export const mollie = defineProvider({
  id: 'mollie', name: 'Mollie', docs: 'https://docs.mollie.com/reference/authentication',
  categories: ['finance'],
  // https://docs.mollie.com/reference/authorize-endpoint, https://docs.mollie.com/reference/oauth-generate-tokens:
  // the client by Basic, an access token for 60 minutes and a refresh token that does not expire.
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://my.mollie.com/oauth2/authorize', tokenUrl: 'https://api.mollie.com/oauth2/tokens',
    clientAuth: 'basic', authorizeParams: { response_type: 'code' } },
  { kind: 'key', fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'For your own Mollie account: a profile\'s Live or Test API key, under Developers > API keys in the Web app. Mollie asks that third party integrations use OAuth instead of API keys.' }],
  identify: { request: { path: '/profiles/me' }, id: 'id', name: 'name' } }],
  scopes: { default: ['organizations.read', 'customers.read', 'customers.write', 'payments.read', 'subscriptions.read',
    'sales-invoices.read', 'sales-invoices.write'] },
  // Revoking the refresh token "revokes all access tokens that were created using the same authorization": a
  // DELETE, the client by Basic, the token in a JSON body. https://docs.mollie.com/reference/oauth-revoke-tokens
  revoke: { client: { url: 'https://api.mollie.com/oauth2/tokens', method: 'DELETE', token: 'refresh',
    body: { token_type_hint: 'refresh_token', token: '{token}' }, json: true, basic: ['{clientId}', '{clientSecret}'] } },
  http: { baseUrl: 'https://api.mollie.com/v2', retry: {} },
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
        testmode: { in: 'body', type: 'boolean', description: 'OAuth only: true creates it in test mode.' } },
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
        profileId: { in: 'body', type: 'string', description: profile },
        testmode: { in: 'body', type: 'boolean', description: 'OAuth only: true creates it in test mode.' } },
      result: invoice },
    'payments.list': { docs: `${ref}/list-payments`, path: '/payments', paging: 'next', records: '_embedded.payments',
      params: { limit, profileId: { in: 'query', type: 'string', description: profile }, testmode }, result: { _embedded: { payments: [payment] } } },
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
