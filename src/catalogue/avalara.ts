import { defineProvider } from '../catalogue.js';

/** Avalara AvaTax REST v2, sales tax (paid services: AvaTaxPro; customers need an exemption-certificate service): the
 * account ID and license key as Basic, the form Avalara recommends for a connector; `ping` names the account. Lists
 * page by `$skip` up to `@recordsetCount`. Transaction writes feed tax returns and are not declared: none moves money.
 * An app may send its own client header: https://developer.avalara.com/avatax/client-headers/ */
const ref = 'https://developer.avalara.com/products/avatax/api.md';
/** Production and the sandbox: https://developer.avalara.com/sales-tax-integration-guide/hvk7450989081223/ */
const hosts = ['rest.avatax.com', 'sandbox-rest.avatax.com'] as const;
const list = { $filter: { in: 'query', type: 'string', description: 'A filter statement (Filtering in REST).' },
  $top: { in: 'query', type: 'integer', description: 'Records a page: 1,000 at most.' },
  $orderBy: { in: 'query', type: 'string', description: 'e.g. id ASC.' } } as const;
const companyId = { in: 'path', type: 'integer', required: true, description: 'The AvaTax company\'s ID number: an id from companies.list.' } as const;
const companyCode = { in: 'path', type: 'string', required: true, description: 'A companyCode from companies.list; replace / with _-ava2f-_, + with _-ava2b-_, ? with _-ava3f-_, % with _-ava25-_, # with _-ava23-_.' } as const;
const customer = { id: 'integer', 'companyId?': 'integer', 'customerCode?': 'string', 'name?': 'string', 'emailAddress?': 'string',
  'country?': 'string', 'region?': 'string', 'modifiedDate?': 'string' } as const;
const transaction = { id: 'integer', 'code?': 'string', 'companyId?': 'integer', 'date?': 'string', 'status?': 'string',
  'type?': 'string', 'customerCode?': 'string', 'currencyCode?': 'string' } as const;

export const avalara = defineProvider({
  id: 'avalara', name: 'Avalara AvaTax', docs: 'https://developer.avalara.com/avatax/authentication-in-rest/',
  categories: ['finance'],
  fields: [{ name: 'apiHost', title: 'Environment', choices: hosts, default: 'rest.avatax.com',
    help: 'Production, or the sandbox: each has its own account and credentials.' },
  { name: 'accountId', title: 'Account ID', help: 'Your AvaTax account ID number.' },
  { name: 'licenseKey', title: 'License key', secret: true,
    help: 'An account administrator generates it under Settings, Reset License Key; an account has one, and a new one revokes the old at once. The API needs AvaTax\'s paid services (AvaTaxPro).' }],
  auth: [{ kind: 'key', send: { basic: ['{accountId}', '{licenseKey}'] } }],
  http: { baseUrl: 'https://{apiHost}/api/v2', host: hosts },
  errors: { detail: 'error.code' },
  // "This API will always succeed and will never return a error": `authenticated` says if the credentials were good.
  identify: { request: { path: '/utilities/ping' }, id: 'authenticatedAccountId', name: 'authenticatedUserName',
    rejectWhen: [{ path: 'authenticated', equals: false }] },
  paging: { skip: { kind: 'offset', send: { query: '$skip' }, list: 'value', total: { entries: '@recordsetCount' } } },
  operations: {
    // The list every company id and code is chosen from.
    'companies.list': { docs: ref, path: '/companies', paging: 'skip', records: 'value', params: list,
      result: { value: [{ id: 'integer', 'companyCode?': 'string', 'name?': 'string' }] } },
    'customers.list': { docs: ref, path: '/companies/{companyId}/customers', paging: 'skip', records: 'value',
      params: { companyId, ...list }, result: { value: [customer] } },
    'customers.get': { docs: ref, path: '/companies/{companyId}/customers/{customerCode}',
      params: { companyId, customerCode: { in: 'path', type: 'string', required: true } }, result: customer },
    'transactions.list': { docs: ref, path: '/companies/{companyCode}/transactions', paging: 'skip', records: 'value',
      params: { companyCode, ...list, $filter: { in: 'query', type: 'string',
        description: 'A filter statement; without a date criterion, only the past 30 days.' } },
      result: { value: [transaction] } },
    'transactions.get': { docs: ref, path: '/companies/{companyCode}/transactions/{transactionCode}',
      params: { companyCode, transactionCode: { in: 'path', type: 'string', required: true,
          description: 'Replace / with _-ava2f-_, + with _-ava2b-_, ? with _-ava3f-_, % with _-ava25-_, # with _-ava23-_.' },
        documentType: { in: 'query', type: 'string', description: 'Which one, where several share the code (SalesInvoices by default).' } },
      result: transaction },
    'items.list': { docs: ref, path: '/companies/{companyId}/items', paging: 'skip', records: 'value',
      params: { companyId, ...list },
      result: { value: [{ id: 'integer', 'companyId?': 'integer', 'itemCode?': 'string', 'taxCode?': 'string', 'description?': 'string',
        'itemGroup?': 'string', 'category?': 'string', 'modifiedDate?': 'string' }] } },
    'taxCodes.list': { docs: ref, path: '/definitions/taxcodes', paging: 'skip', records: 'value', params: list,
      result: { value: [{ id: 'integer', 'taxCode?': 'string', 'taxCodeTypeId?': 'string', 'description?': 'string',
        'parentTaxCode?': 'string', 'isActive?': 'boolean' }] } },
  },
});
