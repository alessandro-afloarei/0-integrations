import { bodyStr, defineProvider, pathStr } from '../catalogue-helpers.js';
const ref = 'https://docs.mollie.com/reference';
const money = { 'currency?': 'string', 'value?': 'string' } as const;
const customer = { id: 'string', 'name?': 'string', 'email?': 'string', 'mode?': 'string', 'createdAt?': 'string' } as const;
const invoice = { id: 'string', 'invoiceNumber?': 'string', 'status?': 'string', 'recipientIdentifier?': 'string', 'totalAmount?': money, 'profileId?': 'string', 'createdAt?': 'string', 'issuedAt?': 'string' } as const;
const payment = { id: 'string', 'status?': 'string', 'description?': 'string', 'amount?': money, 'customerId?': 'string', 'subscriptionId?': 'string', 'profileId?': 'string', 'createdAt?': 'string' } as const;
const subscription = { id: 'string', status: 'string', amount: money, interval: 'string', startDate: 'string', 'nextPaymentDate?': 'string', customerId: 'string', createdAt: 'string' } as const;
const testmode = { in: 'query', type: 'boolean', description: 'true reads test mode.' } as const;
const limit = { in: 'query', type: 'integer', description: '50 by default, at most 250.' } as const;
const profile = 'The profile (pfl_…) it belongs to.';
// Every POST takes one, for an hour and for the same access token: https://docs.mollie.com/reference/api-idempotency, read 2026-12-31.
const once = { name: 'idempotency-key' } as const;
export const mollie = defineProvider({
  id: 'mollie', name: 'Mollie', docs: 'https://docs.mollie.com/reference/authentication', categories: ['finance'],
  // The client's header, as https://docs.mollie.com/reference/oauth-generate-tokens.md gives it, read 2026-12-30:
  // toBase64(client_id + ":" + client_secret)
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://my.mollie.com/oauth2/authorize', tokenUrl: 'https://api.mollie.com/oauth2/tokens', clientAuth: 'basicRaw', authorizeParams: { response_type: 'code' }, reusesGrant: true, help: 'Its customer permission also lets it change and delete customers, which cancels their mandates and subscriptions; its sales invoice permission lets it change and delete draft invoices, and issue an invoice by email or mark it paid.' }, { kind: 'key', fields: [{ name: 'accessToken', title: 'Advanced access token', secret: true, help: 'For your own Mollie organization: an advanced access token (access_…) made under Developers > API access tokens in the Web app (only an Admin can make one), with the permissions organizations.read, which sign-in reads, and customers.read, customers.write, payments.read, subscriptions.read, sales-invoices.read and sales-invoices.write. An app that talks to the Mollie API on behalf of other users connects with the OAuth 2 sign-in.' }] }],
  scopes: { default: ['organizations.read', 'customers.read', 'customers.write', 'payments.read', 'subscriptions.read', 'sales-invoices.read', 'sales-invoices.write'] },
  revoke: { client: { url: 'https://api.mollie.com/oauth2/tokens', method: 'DELETE', token: 'refresh', body: { token_type_hint: 'refresh_token', token: '{token}' }, json: true, basic: ['{clientId}', '{clientSecret}'] } },
  http: { baseUrl: 'https://api.mollie.com/v2', retry: {} },
  identify: { request: { path: '/organizations/me' }, id: 'id', name: 'name' },
  paging: { next: { kind: 'nextUrl', next: '_links.next.href' } },
  operations: {
    'customers.list': { docs: `${ref}/list-customers`, path: '/customers', paging: 'next', records: '_embedded.customers', params: { limit, testmode }, result: { _embedded: { customers: [customer] } } },
    'customers.get': { docs: `${ref}/get-customer`, path: '/customers/{customerId}', notFound: 'null', params: { customerId: pathStr, testmode }, result: customer },
    'customers.create': { docs: `${ref}/create-customer`, method: 'POST', path: '/customers', kind: 'write', once, params: { name: bodyStr, email: bodyStr, testmode: { in: 'body', type: 'boolean', description: 'true creates it in test mode.' } }, result: customer },
    'salesInvoices.list': { docs: `${ref}/list-sales-invoices`, path: '/sales-invoices', paging: 'next', records: '_embedded.invoices', params: { limit, testmode }, result: { _embedded: { invoices: [invoice] } } },
    'salesInvoices.get': { docs: `${ref}/get-sales-invoice`, path: '/sales-invoices/{salesInvoiceId}', notFound: 'null', params: { salesInvoiceId: pathStr, testmode }, result: invoice },
    'salesInvoices.create': { docs: `${ref}/create-sales-invoice`, method: 'POST', path: '/sales-invoices', kind: 'write', once, params: { status: { in: 'body', type: 'draft', required: true, description: 'draft: not sent, not paid, editable.' }, recipientIdentifier: { in: 'body', type: 'string', required: true, description: 'Your own unique id for the recipient.' }, recipient: { in: 'body', required: true, description: 'type is consumer (givenName, familyName) or business (organizationName, with organizationNumber or vatNumber).', type: { type: 'string', 'givenName?': 'string', 'familyName?': 'string', 'organizationName?': 'string', 'organizationNumber?': 'string', 'vatNumber?': 'string', email: 'string', 'phone?': 'string', streetAndNumber: 'string', 'streetAdditional?': 'string', postalCode: 'string', city: 'string', 'region?': 'string', country: 'string', locale: 'string' } }, lines: { in: 'body', required: true, description: 'Every line in the invoice\'s one currency.', type: [{ description: 'string', quantity: 'integer', vatRate: 'string', unitPrice: { currency: 'string', value: 'string' } }] }, paymentTerm: { in: 'body', type: 'string', enum: ['7 days', '14 days', '30 days', '45 days', '60 days', '90 days', '120 days'] }, vatMode: { in: 'body', type: 'string', enum: ['exclusive', 'inclusive'] }, memo: { in: 'body', type: 'string', description: 'Shown on the invoice PDF.' }, profileId: { in: 'body', type: 'string', required: true, description: profile }, testmode: { in: 'body', type: 'boolean', description: 'true creates it in test mode.' } }, result: invoice },
    'payments.list': { docs: `${ref}/list-payments`, path: '/payments', paging: 'next', records: '_embedded.payments', params: { limit, profileId: { in: 'query', type: 'string', required: true, description: profile }, testmode }, result: { _embedded: { payments: [payment] } } },
    'payments.get': { docs: `${ref}/get-payment`, path: '/payments/{paymentId}', notFound: 'null', params: { paymentId: pathStr, testmode }, result: payment },
    'subscriptions.list': { docs: `${ref}/list-all-subscriptions`, path: '/subscriptions', paging: 'next', records: '_embedded.subscriptions', params: { limit, profileId: { in: 'query', type: 'string', description: 'With OAuth, one profile; left out, every profile.' }, testmode }, result: { _embedded: { subscriptions: [subscription] } } },
    'subscriptions.get': { docs: `${ref}/get-subscription`, path: '/customers/{customerId}/subscriptions/{subscriptionId}', notFound: 'null', params: { customerId: pathStr, subscriptionId: pathStr, testmode }, result: subscription },
  },
});
