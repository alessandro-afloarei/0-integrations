import { defineProvider } from '../catalogue.js';

/** Xero's Accounting API on OAuth 2, a self-serve app; new apps start on the Starter tier (5 connections, 1,000 calls a
 * day per organisation): https://developer.xero.com/documentation/guides/oauth2/limits. The account is the first tenant
 * the grant reaches, its id saved and sent as `xero-tenant-id`; an app may name another tenant in its own headers.
 * An invoice or bill create is a draft: the call sends nothing, charges nothing and posts no journal. */
const ref = 'https://developer.xero.com/documentation/api/accounting';
const contact = { ContactID: 'string', 'Name?': 'string', 'FirstName?': 'string', 'LastName?': 'string', 'EmailAddress?': 'string',
  'ContactNumber?': 'string', 'ContactStatus?': 'string', 'UpdatedDateUTC?': 'string' } as const;
const invoice = { InvoiceID: 'string', 'InvoiceNumber?': 'string', 'Type?': 'string', 'Status?': 'string', 'Reference?': 'string',
  'Contact?': { 'ContactID?': 'string', 'Name?': 'string' }, 'DueDateString?': 'string', 'UpdatedDateUTC?': 'string' } as const;
const contactFields = { FirstName: { in: 'body', type: 'string' }, LastName: { in: 'body', type: 'string' },
  EmailAddress: { in: 'body', type: 'string' }, ContactNumber: { in: 'body', type: 'string' },
  AccountNumber: { in: 'body', type: 'string' }, CompanyNumber: { in: 'body', type: 'string' },
  Phones: { in: 'body', type: [{ 'PhoneType?': 'string', 'PhoneNumber?': 'string', 'PhoneAreaCode?': 'string', 'PhoneCountryCode?': 'string' }],
    description: 'PhoneType: DEFAULT, DDI, MOBILE or FAX.' },
  Addresses: { in: 'body', type: [{ 'AddressType?': 'string', 'AddressLine1?': 'string', 'AddressLine2?': 'string', 'City?': 'string',
    'Region?': 'string', 'PostalCode?': 'string', 'Country?': 'string', 'AttentionTo?': 'string' }],
    description: 'AddressType: POBOX or STREET.' } } as const;
const pageSize = { pageSize: { in: 'query', type: 'integer', description: '100 by default, at most 1000.' } } as const;
const where = { where: { in: 'query', type: 'string', description: 'A filter on an element, such as Status=="ACTIVE".' } } as const;

export const xero = defineProvider({
  id: 'xero', name: 'Xero', docs: 'https://developer.xero.com/documentation/guides/oauth2/auth-flow',
  categories: ['finance'],
  // Revoking the refresh token removes all of the person's connections to the app, an earlier one included: a failed
  // connect revokes nothing (`reusesGrant`), so a connection the app already holds stays.
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.xero.com/identity/connect/authorize', tokenUrl: 'https://identity.xero.com/connect/token',
    clientAuth: 'basic', authorizeParams: { response_type: 'code' }, reusesGrant: true,
    help: 'Its invoice permission also lets it change, delete and void invoices and bills, email sales invoices out of Xero, and manage credit notes, quotes, purchase orders and repeating invoices; its contact permission also manages contact groups.' }],
  // Accounts, items and tax rates are organisation settings; the entry declares none of what the OAuth 2 help names:
  // https://developer.xero.com/documentation/guides/oauth2/scopes
  scopes: { default: ['offline_access', 'accounting.contacts', 'accounting.invoices', 'accounting.settings.read'] },
  revoke: { url: 'https://identity.xero.com/connect/revocation', token: ['refresh'] },
  // JSON on request (XML otherwise), and a read retried only on a stated Retry-After:
  // https://developer.xero.com/documentation/api/accounting/requests-and-responses
  http: { baseUrl: 'https://api.xero.com/api.xro/2.0', bases: { api: 'https://api.xero.com' },
    headers: { accept: 'application/json', 'xero-tenant-id': '{tenantId}' }, retry: { onlyStated: true } },
  identify: { request: { base: 'api', path: '/connections' }, id: '0.tenantId', name: '0.tenantName' },
  save: { tenantId: '0.tenantId' },
  errors: { detail: 'Type' },
  // HMAC-SHA256 of the body with the app's webhook key, base64:
  // https://developer.xero.com/documentation/guides/webhooks/overview
  webhook: { kind: 'hmac', header: 'x-xero-signature', encoding: 'base64' },
  paging: {
    contacts: { kind: 'page', first: 1, send: { query: 'page' }, list: 'Contacts', total: { pages: 'pagination.pageCount' } },
    invoices: { kind: 'page', first: 1, send: { query: 'page' }, list: 'Invoices', total: { pages: 'pagination.pageCount' } },
  },
  operations: {
    'contacts.list': { docs: `${ref}/contacts`, path: '/Contacts', paging: 'contacts', records: 'Contacts',
      params: { searchTerm: { in: 'query', type: 'string', description: 'Searches Name, FirstName, LastName, ContactNumber, CompanyNumber and EmailAddress.' },
        includeArchived: { in: 'query', type: 'boolean' }, ...pageSize, ...where },
      result: { Contacts: [contact] } },
    'contacts.get': { docs: `${ref}/contacts`, path: '/Contacts/{ContactID}', notFound: 'null',
      params: { ContactID: { in: 'path', type: 'string', required: true } }, result: { Contacts: [contact] } },
    // Creates a contact (PUT only creates); it reaches no one.
    'contacts.create': { docs: `${ref}/contacts`, kind: 'write', method: 'PUT', path: '/Contacts',
      params: { Name: { in: 'body', type: 'string', required: true }, ...contactFields }, result: { Contacts: [contact] } },
    // Changes the fields given; the others keep their values.
    'contacts.update': { docs: `${ref}/contacts`, kind: 'write', method: 'POST', path: '/Contacts/{ContactID}',
      params: { ContactID: { in: 'path', type: 'string', required: true }, Name: { in: 'body', type: 'string' }, ...contactFields },
      result: { Contacts: [contact] } },
    'invoices.list': { docs: `${ref}/invoices`, path: '/Invoices', paging: 'invoices', records: 'Invoices',
      params: { Statuses: { in: 'query', type: 'string', description: 'A comma-separated list, such as DRAFT,AUTHORISED.' },
        ContactIDs: { in: 'query', type: 'string', description: 'A comma-separated list of contact ids.' },
        SearchTerm: { in: 'query', type: 'string', description: 'Searches InvoiceNumber and Reference.' }, ...pageSize,
        where: { in: 'query', type: 'string', description: 'A filter on an element: Type=="ACCPAY" lists bills, Type=="ACCREC" sales invoices.' } },
      result: { Invoices: [invoice] } },
    'invoices.get': { docs: `${ref}/invoices`, path: '/Invoices/{InvoiceID}', notFound: 'null',
      params: { InvoiceID: { in: 'path', type: 'string', required: true } }, result: { Invoices: [invoice] } },
    // Creates a DRAFT sales invoice (ACCREC) or purchase bill (ACCPAY): no journal is made and nothing is emailed.
    'invoices.create': { docs: `${ref}/invoices`, kind: 'write', method: 'PUT', path: '/Invoices',
      params: { Type: { in: 'body', type: 'string', required: true, enum: ['ACCREC', 'ACCPAY'], description: 'ACCREC a sales invoice, ACCPAY a bill.' },
        Contact: { in: 'body', type: { ContactID: 'string' }, required: true },
        LineItems: { in: 'body', type: [{ 'Description?': 'string', 'Quantity?': 'string', 'UnitAmount?': 'string', 'AccountCode?': 'string',
          'ItemCode?': 'string', 'TaxType?': 'string' }], required: true,
          description: 'At least one line; Quantity and UnitAmount as decimal strings ("100.00"), as the page shows them.' },
        Status: { in: 'body', type: 'DRAFT', required: true },
        Date: { in: 'body', type: 'string', description: 'YYYY-MM-DD; today by default.' },
        DueDate: { in: 'body', type: 'string', description: 'YYYY-MM-DD.' },
        InvoiceNumber: { in: 'body', type: 'string' }, Reference: { in: 'body', type: 'string' },
        CurrencyCode: { in: 'body', type: 'string' },
        LineAmountTypes: { in: 'body', type: 'string', enum: ['Exclusive', 'Inclusive', 'NoTax'] } },
      result: { Invoices: [invoice] } },
    'accounts.list': { docs: `${ref}/accounts`, path: '/Accounts', params: where,
      result: { Accounts: [{ AccountID: 'string', 'Code?': 'string', 'Name?': 'string', 'Type?': 'string', 'Status?': 'string',
        'Class?': 'string', 'TaxType?': 'string', 'UpdatedDateUTC?': 'string' }] } },
    'items.list': { docs: `${ref}/items`, path: '/Items', params: where,
      result: { Items: [{ ItemID: 'string', 'Code?': 'string', 'Name?': 'string', 'Description?': 'string', 'IsSold?': 'boolean',
        'IsPurchased?': 'boolean', 'UpdatedDateUTC?': 'string' }] } },
    'taxRates.list': { docs: `${ref}/taxrates`, path: '/TaxRates', params: where,
      result: { TaxRates: [{ TaxType: 'string', 'Name?': 'string', 'Status?': 'string', 'ReportTaxType?': 'string' }] } },
  },
});
