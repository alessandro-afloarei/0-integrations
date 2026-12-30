import { bodyReq, bodyStr, defineProvider } from '../catalogue-helpers.js';
const ref = 'https://developer.intuit.com/app/developer/qbo/docs';
const queries = `${ref}/learn/explore-the-quickbooks-online-api/data-queries`;
const meta = { 'MetaData?': { 'CreateTime?': 'string', 'LastUpdatedTime?': 'string' } } as const;
const customer = { Id: 'string', 'SyncToken?': 'string', 'DisplayName?': 'string', 'GivenName?': 'string', 'FamilyName?': 'string', 'CompanyName?': 'string', 'Active?': 'boolean', ...meta } as const;
const invoice = { Id: 'string', 'SyncToken?': 'string', 'DocNumber?': 'string', 'TxnDate?': 'string', 'DueDate?': 'string', 'CustomerRef?': { 'value?': 'string', 'name?': 'string' }, 'TotalAmt?': 'number', ...meta } as const;
const bill = { Id: 'string', 'DocNumber?': 'string', 'TxnDate?': 'string', 'DueDate?': 'string', 'VendorRef?': { 'value?': 'string', 'name?': 'string' }, 'TotalAmt?': 'number', ...meta } as const;
const id = { id: { in: 'path', type: 'string', required: true, description: 'The entity\'s id, a string.' } } as const;
const contactFields = { DisplayName: { in: 'body', type: 'string', description: 'Unique across customers, vendors and employees.' }, GivenName: bodyStr, FamilyName: bodyStr, CompanyName: bodyStr, BillAddr: { in: 'body', type: { 'Line1?': 'string', 'City?': 'string', 'Country?': 'string', 'PostalCode?': 'string' } } } as const;
export const quickbooks = defineProvider({
  id: 'quickbooks', name: 'QuickBooks Online', docs: `${ref}/develop/authentication-and-authorization/oauth-2.0`, categories: ['finance'],
  // The client's header, as https://developer.intuit.com/app/developer/qbo/docs/develop/authentication-and-authorization/oauth-2.0 gives it, read 2026-12-30:
  // "Basic " + base64encode(client_id + ":" + client_secret)
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://appcenter.intuit.com/connect/oauth2', tokenUrl: 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer', clientAuth: 'basicRaw', authorizeParams: { response_type: 'code' } }],
  scopes: { default: ['com.intuit.quickbooks.accounting'] },
  revoke: { url: 'https://developer.api.intuit.com/v2/oauth2/tokens/revoke', token: ['refresh'] },
  save: { realmId: 'callback.realmId' },
  http: { baseUrl: 'https://quickbooks.api.intuit.com/v3/company/{realmId}', headers: { accept: 'application/json' }, retry: { defaultWaitMs: 60000 } },
  identify: { request: { path: '/query', query: { query: 'select * from CompanyInfo' } }, id: 'callback.realmId', name: 'QueryResponse.CompanyInfo.0.CompanyName', rejectWhen: [{ path: 'Fault' }, { path: 'QueryResponse.Fault' }] },
  errors: { detail: ['Fault.Error.0.code', 'QueryResponse.Fault.Error.0.code', 'Fault.type', 'QueryResponse.Fault.type'], failed: { detail: true } },
  operations: {
    'customers.list': { docs: queries, path: '/query', params: { query: { in: 'query', type: 'SELECT * FROM Customer MAXRESULTS 1000', required: true, description: 'The statement, fixed: the first 1,000 active customers.' } }, result: { QueryResponse: { 'Customer?': [customer] } } },
    'customers.get': { docs: `${ref}/learn/learn-basic-field-definitions`, path: '/customer/{id}', params: id, result: { Customer: customer } },
    'customers.create': { docs: `${ref}/learn/rest-api-features`, kind: 'write', method: 'POST', path: '/customer', params: contactFields, anyOf: [['DisplayName'], ['GivenName'], ['FamilyName']], result: { Customer: customer } },
    'customers.update': { docs: `${ref}/learn/explore-the-quickbooks-online-api`, kind: 'write', method: 'POST', path: '/customer', params: { Id: bodyReq, SyncToken: { in: 'body', type: 'string', required: true, description: 'The customer\'s current SyncToken.' }, sparse: { in: 'body', type: true, required: true }, ...contactFields }, result: { Customer: customer } },
    'invoices.list': { docs: queries, path: '/query', params: { query: { in: 'query', type: 'SELECT * FROM Invoice MAXRESULTS 1000', required: true, description: 'The statement, fixed: the first 1,000 invoices.' } }, result: { QueryResponse: { 'Invoice?': [invoice] } } },
    'invoices.get': { docs: `${ref}/learn/rest-api-features`, path: '/invoice/{id}', params: id, result: { Invoice: invoice } },
    'accounts.list': { docs: queries, path: '/query', params: { query: { in: 'query', type: 'SELECT * FROM Account MAXRESULTS 1000', required: true, description: 'The statement, fixed: the first 1,000 active accounts.' } }, result: { QueryResponse: { 'Account?': [{ Id: 'string', 'Name?': 'string', 'AccountType?': 'string', 'AccountSubType?': 'string', 'Classification?': 'string', 'Active?': 'boolean', ...meta }] } } },
    'bills.list': { docs: queries, path: '/query', params: { query: { in: 'query', type: 'SELECT * FROM Bill MAXRESULTS 1000', required: true, description: 'The statement, fixed: the first 1,000 bills.' } }, result: { QueryResponse: { 'Bill?': [bill] } } },
    'bills.get': { docs: `${ref}/learn/rest-api-features`, path: '/bill/{id}', params: id, result: { Bill: bill } },
    'items.list': { docs: queries, path: '/query', params: { query: { in: 'query', type: 'SELECT * FROM Item MAXRESULTS 1000', required: true, description: 'The statement, fixed: the first 1,000 active items.' } }, result: { QueryResponse: { 'Item?': [{ Id: 'string', 'Name?': 'string', 'Description?': 'string', 'Type?': 'string', 'UnitPrice?': 'number', 'Active?': 'boolean', ...meta }] } } },
    'taxRates.list': { docs: queries, path: '/query', params: { query: { in: 'query', type: 'SELECT * FROM TaxRate MAXRESULTS 1000', required: true, description: 'The statement, fixed: the first 1,000 active tax rates.' } }, result: { QueryResponse: { 'TaxRate?': [{ 'Id?': 'string', 'Name?': 'string', 'Description?': 'string', 'RateValue?': 'number', 'Active?': 'boolean', ...meta }] } } },
  },
});
