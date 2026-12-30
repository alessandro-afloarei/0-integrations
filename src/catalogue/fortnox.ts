import { defineProvider, pathStr, queryStr } from '../catalogue-helpers.js';
const ref = 'https://apps.fortnox.se/apidocs#tag';
const customer = { CustomerNumber: 'string', Name: 'string', 'Email?': 'string', 'OrganisationNumber?': 'string', 'City?': 'string', 'ZipCode?': 'string', 'Active?': 'boolean', '@url?': 'string' } as const;
const written = { 'Email?': 'string', 'OrganisationNumber?': 'string', 'Address1?': 'string', 'Address2?': 'string', 'ZipCode?': 'string', 'City?': 'string', 'Country?': 'string', 'CountryCode?': 'string', 'Phone1?': 'string', 'Phone2?': 'string', 'VATNumber?': 'string', 'Type?': 'string', 'YourReference?': 'string', 'OurReference?': 'string' } as const;
const invoice = { DocumentNumber: 'string', 'CustomerNumber?': 'string', 'CustomerName?': 'string', 'InvoiceDate?': 'string', 'DueDate?': 'string', 'Total?': 'number', 'Booked?': 'boolean', 'Cancelled?': 'boolean' } as const;
const supplierInvoice = { GivenNumber: 'string', SupplierNumber: 'string', 'SupplierName?': 'string', 'InvoiceNumber?': 'string', 'InvoiceDate?': 'string', 'DueDate?': 'string', 'Total?': 'string', 'Booked?': 'boolean' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: '100 by default, 1 to 500.' } } as const;
const lastModified = { lastmodified: { in: 'query', type: 'string', description: 'Records changed since this time, such as 2019-03-10 12:30.' } } as const;
const customerNumber = { CustomerNumber: pathStr } as const;
const typeNote = 'Type is PRIVATE or COMPANY.';
const one = 'One resource-specific filter at a time; lastmodified combines with it.';
const search = { in: 'query', type: 'string', description: one } as const;
export const fortnox = defineProvider({
  id: 'fortnox', name: 'Fortnox', docs: 'https://www.fortnox.se/developer/authorization', categories: ['finance'],
  // The client's header, as https://www.fortnox.se/developer/authorization/get-access-token gives it, read 2026-12-30:
  // Credentials is the Base64 encoding of ClientId and Client-Secret, separated with a colon.
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://apps.fortnox.se/oauth-v1/auth', tokenUrl: 'https://apps.fortnox.se/oauth-v1/token', clientAuth: 'basicRaw', authorizeParams: { response_type: 'code', access_type: 'offline' }, help: 'Your Fortnox company needs an integration licence, which you order in Fortnox, and the licence of each area it reaches. Every Fortnox permission reads and writes, and the ones it asks cover your company information, customers, invoices, bookkeeping, supplier invoices and articles.' }],
  scopes: { default: ['companyinformation', 'customer', 'invoice', 'bookkeeping', 'supplierinvoice', 'article'] },
  revoke: { url: 'https://apps.fortnox.se/oauth-v1/revoke', token: ['refresh'] },
  http: { baseUrl: 'https://api.fortnox.se/3', headers: { accept: 'application/json', 'content-type': 'application/json' }, minIntervalMs: 200, retry: { defaultWaitMs: 5000 } },
  errors: { detail: ['ErrorInformation.code', 'ErrorInformation.Code'] },
  identify: { request: { path: '/companyinformation' }, id: 'CompanyInformation.DatabaseNumber', name: 'CompanyInformation.CompanyName' },
  paging: { customers: { kind: 'offset', send: { query: 'offset' }, list: 'Customers' }, invoices: { kind: 'offset', send: { query: 'offset' }, list: 'Invoices' }, accounts: { kind: 'offset', send: { query: 'offset' }, list: 'Accounts' }, supplierInvoices: { kind: 'offset', send: { query: 'offset' }, list: 'SupplierInvoices' }, articles: { kind: 'offset', send: { query: 'offset' }, list: 'Articles' } },
  operations: {
    'customers.list': { docs: `${ref}/fortnox_Customers/operation/CustomerController_doIndex`, path: '/customers', paging: 'customers', records: 'Customers', params: { filter: { in: 'query', type: 'string', enum: ['active', 'inactive'], description: one }, name: search, email: search, organisationnumber: search, ...lastModified, ...limit }, result: { Customers: [customer] } },
    'customers.get': { docs: `${ref}/fortnox_Customers/operation/CustomerController_doShow`, path: '/customers/{CustomerNumber}', notFound: 'null', params: customerNumber, result: { Customer: customer } },
    'customers.create': { docs: `${ref}/fortnox_Customers/operation/CustomerController_doCreate`, kind: 'write', method: 'POST', path: '/customers', params: { Customer: { in: 'body', required: true, type: { Name: 'string', 'CustomerNumber?': 'string', ...written }, description: `CustomerNumber is the next free one when left out. ${typeNote}` } }, result: { Customer: customer } },
    'customers.update': { docs: `${ref}/fortnox_Customers/operation/CustomerController_doUpdate`, kind: 'write', method: 'PUT', path: '/customers/{CustomerNumber}', params: { ...customerNumber, Customer: { in: 'body', required: true, type: { 'Name?': 'string', ...written }, description: typeNote } }, result: { Customer: customer } },
    'invoices.list': { docs: `${ref}/fortnox_Invoices/operation/InvoiceController_doIndex`, path: '/invoices', paging: 'invoices', records: 'Invoices', params: { filter: { in: 'query', type: 'string', enum: ['cancelled', 'fullypaid', 'unpaid', 'unpaidoverdue', 'unbooked'], description: one }, customernumber: search, fromdate: queryStr, todate: queryStr, ...lastModified, ...limit }, result: { Invoices: [invoice] } },
    'invoices.get': { docs: `${ref}/fortnox_Invoices/operation/InvoiceController_doShow`, path: '/invoices/{DocumentNumber}', notFound: 'null', params: { DocumentNumber: pathStr }, result: { Invoice: invoice } },
    'accounts.list': { docs: `${ref}/fortnox_Accounts/operation/AccountController_doIndex`, path: '/accounts', paging: 'accounts', records: 'Accounts', params: { ...lastModified, ...limit }, result: { Accounts: [{ Number: 'integer', Description: 'string', 'Active?': 'boolean', 'VATCode?': 'string', 'Year?': 'integer', '@url?': 'string' }] } },
    'supplierInvoices.list': { docs: `${ref}/fortnox_SupplierInvoices/operation/SupplierInvoiceController_doIndex`, path: '/supplierinvoices', paging: 'supplierInvoices', records: 'SupplierInvoices', params: { filter: { in: 'query', type: 'string', enum: ['cancelled', 'fullypaid', 'unpaid', 'unpaidoverdue', 'unbooked', 'pendingpayment', 'authorizepending'], description: one }, suppliernumber: search, fromdate: queryStr, todate: queryStr, ...lastModified, ...limit }, result: { SupplierInvoices: [supplierInvoice] } },
    'supplierInvoices.get': { docs: `${ref}/fortnox_SupplierInvoices/operation/SupplierInvoiceController_doShow`, path: '/supplierinvoices/{GivenNumber}', notFound: 'null', params: { GivenNumber: pathStr }, result: { SupplierInvoice: supplierInvoice } },
    'articles.list': { docs: `${ref}/fortnox_Articles/operation/ArticleController_doIndex`, path: '/articles', paging: 'articles', records: 'Articles', params: { filter: { in: 'query', type: 'string', enum: ['active', 'inactive'], description: one }, description: search, ...lastModified, ...limit }, result: { Articles: [{ ArticleNumber: 'string', Description: 'string', 'SalesPrice?': 'string', 'Unit?': 'string', 'Active?': 'boolean', 'Type?': 'string', '@url?': 'string' }] } },
  },
});
