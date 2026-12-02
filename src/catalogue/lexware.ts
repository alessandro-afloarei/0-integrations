import { defineProvider } from '../catalogue.js';

/** Lexware Office (formerly lexoffice), live: OAuth 2 for an app that connects other accounts, the provider issues the
 * client after its partner review ("Please contact us for getting yours": https://developers.lexware.io/partner/docs/);
 * or your own private API key, the terms forbid asking for another licensee's key:
 * https://agb.lexware.de/lexware-office/public-api-lizenz--und-nutzungsbedingungen */
const contact = { id: 'string', 'version?': 'integer',
  'roles?': { 'customer?': { 'number?': 'integer' }, 'vendor?': { 'number?': 'integer' } },
  'company?': { 'name?': 'string' }, 'person?': { 'firstName?': 'string', 'lastName?': 'string' }, 'note?': 'string',
  'archived?': 'boolean' } as const;
const listed = { id: 'string', 'voucherStatus?': 'string', 'voucherNumber?': 'string', 'voucherDate?': 'string',
  'contactId?': 'string', 'contactName?': 'string', 'totalAmount?': 'number', 'currency?': 'string' } as const;
const invoice = { id: 'string', 'version?': 'integer', 'voucherStatus?': 'string', 'voucherNumber?': 'string',
  'voucherDate?': 'string', 'address?': { 'contactId?': 'string', 'name?': 'string' },
  'totalPrice?': { 'currency?': 'string', 'totalNetAmount?': 'number', 'totalGrossAmount?': 'number' } } as const;
const voucher = { id: 'string', 'type?': 'string', 'voucherStatus?': 'string', 'voucherNumber?': 'string',
  'voucherDate?': 'string', 'dueDate?': 'string', 'totalGrossAmount?': 'number', 'contactName?': 'string' } as const;
const article = { id: 'string', 'title?': 'string', 'description?': 'string', 'type?': 'string', 'articleNumber?': 'string',
  'unitName?': 'string', 'archived?': 'boolean' } as const;
const created = { id: 'string', 'resourceUri?': 'string', 'createdDate?': 'string', 'updatedDate?': 'string', 'version?': 'integer' } as const;
const address = { countryCode: 'string', 'supplement?': 'string', 'street?': 'string', 'zip?': 'string', 'city?': 'string' } as const;
const size = { size: { in: 'query', type: 'integer', description: 'Records per page: 25 by default.' } } as const;
const id = { id: { in: 'path', type: 'string', required: true } } as const;
const status = { voucherStatus: { in: 'query', type: 'string', required: true,
  description: 'A comma-separated list of statuses (draft, open, paid, voided …), or any.' } } as const;
const docs = 'https://developers.lexware.io/partner/docs/';

export const lexware = defineProvider({
  id: 'lexware', name: 'Lexware Office', docs,
  categories: ['finance'],
  // The token, refresh and revoke requests take HTTP Basic as the page writes it, "BASE64({clientId}:{clientSecret})":
  // the pair raw, not form-encoded first. No real exchange has been recorded yet.
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://app.lexware.de/oauth2/authorize', tokenUrl: 'https://app.lexware.de/oauth2/token',
    clientAuth: 'basicRaw', authorizeParams: { response_type: 'code' } },
  { kind: 'key', fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'For your own Lexware Office account: the private API key from https://app.lexware.de/addons/public-api. An app for other accounts connects with OAuth 2: the API terms forbid asking for another licensee\'s key.' }] }],
  // One connection per Lexware user and client: a new authorization code revokes the earlier connection.
  scopes: { default: ['profile.read', 'contacts.read', 'contacts.write', 'invoices.read', 'invoices.write', 'voucherlist.read',
    'vouchers.read', 'articles.read'] },
  // "When calling revoke with a refresh token, the current access token will be deleted in Lexware along with the
  // refresh token." The page names no token to send: the refresh token first (RFC 7009 §2.1).
  revoke: { url: 'https://app.lexware.de/oauth2/revoke', token: ['refresh', 'access'] },
  // A 429 is retried later, "possibly using exponential backoff"; the per-second limits differ by sign-in: no pacing.
  http: { baseUrl: 'https://api.lexware.io', retry: {} },
  identify: { request: { path: '/v1/profile' }, id: 'organizationId', name: 'companyName' },
  // Contacts and vouchers answer the legacy `IssueList`; the other endpoints the regular error with `details`.
  errors: { detail: ['IssueList.0.i18nKey', 'details.0.violation'] },
  // Pages count from 0; `totalPages` is the number of pages for the search. Every list here stops at 10,000 entries
  // ("For paged resources such as the voucher list, there is a technical limit"): past it, "Maximum search window size
  // exceeded"; the page's way round it is narrower criteria.
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'content', zeroBased: true, total: { pages: 'totalPages' } } },
  // "an RSA-SHA512 encrypted signature of the JSON request body … in a base64 encoded header called X-Lxo-Signature"
  // ("Verify Authenticity"), checked with the public key the docs link for the sign-in. OAuth 2: the partner docs'
  // production key, https://developers.lexware.io/webhookSignature/partner/public_key_prod.pub (their sandbox has its
  // own, partner/public_key_sandbox.pub). The private API key, as https://developers.lexware.io/docs/ links it:
  // https://developers.lexware.io/webhookSignature/public/public_key.pub
  // Neither page shows the file's form: pass it as SPKI PEM, converting a file that begins BEGIN RSA PUBLIC KEY first.
  // A delivery's headers carry no timestamp and no id, and no page asks a check of the body's `eventDate` (when the
  // event was triggered), so an identical delivery verifies again, as a signature of the body alone does.
  webhook: { kind: 'publicKey', header: 'x-lxo-signature', algorithm: 'rsa-sha512' },
  operations: {
    'contacts.list': { docs: `${docs}#contacts-endpoint-filtering-contacts`, path: '/v1/contacts', paging: 'page', records: 'content',
      params: { ...size, email: { in: 'query', type: 'string' }, name: { in: 'query', type: 'string' },
        customer: { in: 'query', type: 'boolean' }, vendor: { in: 'query', type: 'boolean' } },
      result: { content: [contact] } },
    'contacts.get': { docs: `${docs}#contacts-endpoint-retrieve-a-contact`, path: '/v1/contacts/{id}', notFound: 'null', params: id,
      result: contact },
    // Adds a contact (a customer or a vendor) to the account; it sends nothing. No bank account is offered.
    'contacts.create': { docs: `${docs}#contacts-endpoint-create-a-contact`, method: 'POST', path: '/v1/contacts', kind: 'write',
      params: { version: { in: 'body', type: 'integer', required: true, description: 'Set to 0.' },
        roles: { in: 'body', required: true, description: 'Each role an empty object.', type: { 'customer?': {}, 'vendor?': {} } },
        company: { in: 'body', description: 'A company contact: no person beside it.',
          type: { name: 'string', 'taxNumber?': 'string', 'vatRegistrationId?': 'string' } },
        person: { in: 'body', description: 'A private person: no company beside it.',
          type: { lastName: 'string', 'firstName?': 'string', 'salutation?': 'string' } },
        addresses: { in: 'body', type: { 'billing?': [address], 'shipping?': [address] }, description: 'At most one of each.' },
        emailAddresses: { in: 'body', type: { 'business?': ['string'], 'office?': ['string'], 'private?': ['string'], 'other?': ['string'] } },
        phoneNumbers: { in: 'body', type: { 'business?': ['string'], 'office?': ['string'], 'mobile?': ['string'], 'private?': ['string'] } },
        note: { in: 'body', type: 'string' } },
      anyOf: [['company', 'roles.customer'], ['company', 'roles.vendor'], ['person', 'roles.customer'], ['person', 'roles.vendor']],
      result: created },
    'invoices.list': { docs: `${docs}#voucherlist-endpoint`, path: '/v1/voucherlist', paging: 'page', records: 'content',
      params: { voucherType: { in: 'query', type: 'invoice', required: true }, ...status, ...size }, result: { content: [listed] } },
    'invoices.get': { docs: `${docs}#invoices-endpoint-retrieve-an-invoice`, path: '/v1/invoices/{id}', notFound: 'null', params: id,
      result: invoice },
    // Creates a draft and sends and charges nothing: an invoice is a draft unless `finalize` is sent, which this
    // operation never sends. Its scope, invoices.write, also lets a token finalize one ("To create a finalized invoice
    // with status open the optional query parameter finalize has to be set"); the entry declares no finalize, no send.
    'invoices.create': { docs: `${docs}#invoices-endpoint-create-an-invoice`, method: 'POST', path: '/v1/invoices', kind: 'write',
      params: { voucherDate: { in: 'body', type: 'string', required: true },
        address: { in: 'body', required: true,
          type: { 'contactId?': 'string', 'name?': 'string', 'street?': 'string', 'zip?': 'string', 'city?': 'string', 'countryCode?': 'string' } },
        lineItems: { in: 'body', required: true, description: 'quantity, unitName and unitPrice for custom, service and material items; id for service and material.',
          type: [{ type: 'string', name: 'string', 'id?': 'string', 'description?': 'string', 'quantity?': 'number', 'unitName?': 'string',
            'unitPrice?': { currency: 'string', taxRatePercentage: 'number', 'netAmount?': 'number', 'grossAmount?': 'number' } }] },
        totalPrice: { in: 'body', required: true, type: { currency: 'string' } },
        taxConditions: { in: 'body', required: true, type: { taxType: 'string' } },
        shippingConditions: { in: 'body', required: true, description: 'shippingDate for service, serviceperiod, delivery and deliveryperiod.',
          type: { shippingType: 'string', 'shippingDate?': 'string', 'shippingEndDate?': 'string' } },
        title: { in: 'body', type: 'string' }, introduction: { in: 'body', type: 'string' }, remark: { in: 'body', type: 'string' } },
      anyOf: [['address.contactId'], ['address.name', 'address.countryCode']], result: created },
    // Posting categories: no scope is needed.
    'accounts.list': { docs: `${docs}#posting-categories-endpoint`, path: '/v1/posting-categories',
      result: [{ id: 'string', 'name?': 'string', 'type?': 'string', 'contactRequired?': 'boolean', 'splitAllowed?': 'boolean',
        'groupName?': 'string' }] },
    'bills.list': { docs: `${docs}#voucherlist-endpoint`, path: '/v1/voucherlist', paging: 'page', records: 'content',
      params: { voucherType: { in: 'query', type: 'purchaseinvoice', required: true }, ...status, ...size }, result: { content: [listed] } },
    'bills.get': { docs: `${docs}#vouchers-endpoint-retrieve-a-voucher`, path: '/v1/vouchers/{id}', notFound: 'null', params: id,
      result: voucher },
    'items.list': { docs: `${docs}#articles-endpoint-filtering-articles`, path: '/v1/articles', paging: 'page', records: 'content',
      params: size, result: { content: [article] } },
  },
});
