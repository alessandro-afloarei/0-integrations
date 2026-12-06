import { defineProvider } from '../catalogue.js';
import { pathStr, queryBool, queryStr } from '../catalogue-helpers.js';
const ref = 'https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups';
const named = { id: 'string', 'displayed_as?': 'string' } as const;
const contact = { ...named, 'name?': 'string', 'reference?': 'string', 'email?': 'string', 'contact_types?': [{ 'id?': 'string' }], 'created_at?': 'string', 'updated_at?': 'string' } as const;
const party = { 'contact?': named, 'date?': 'string', 'due_date?': 'string', 'status?': { 'id?': 'string', 'displayed_as?': 'string' } } as const;
const salesInvoice = { ...named, 'invoice_number?': 'string', ...party, 'total_amount?': 'number' } as const;
const purchaseInvoice = { ...named, 'vendor_reference?': 'string', ...party, 'total_amount?': 'unknown' } as const;
const list = { items_per_page: { in: 'query', type: 'integer', description: '20 by default, at most 200.' }, attributes: { in: 'query', type: 'string', description: 'Attributes to answer beside id and displayed_as, comma-separated, or all.' } } as const;
const key = { key: pathStr } as const;
const filters = { search: { in: 'query', type: 'string', description: 'The invoice reference or the contact name.' }, contact_id: queryStr, status_id: queryStr, from_date: queryStr, to_date: queryStr } as const;
export const sage = defineProvider({
  id: 'sage', name: 'Sage Accounting', docs: 'https://developer.sage.com/accounting/docs/v1.0.0/guides/learning/authenticating/authentication.md', categories: ['finance'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://www.sageone.com/oauth2/auth/central', tokenUrl: 'https://oauth.accounting.sage.com/token', authorizeParams: { filter: 'apiv3.1', response_type: 'code' }, help: "It asks for Sage's full access, not read-only, so it can also change your business's accounting data, such as releasing a draft sales invoice into an unpaid one." }],
  scopes: { default: ['full_access'] },
  revoke: { url: 'https://oauth.accounting.sage.com/revoke', token: ['refresh'] },
  http: { baseUrl: 'https://api.accounting.sage.com/v3.1', headers: { 'x-business': '{business}' }, retry: { onlyStated: true } },
  identify: { request: { path: '/businesses/lead' }, id: 'id', name: 'displayed_as' },
  save: { business: 'id' },
  errors: { detail: '0.$dataCode' },
  paging: { items: { kind: 'page', send: { query: 'page' }, list: '$items', total: { entries: '$total' } } },
  operations: {
    'contacts.list': { docs: `${ref}/contacts/tags/contacts/paths/getcontacts.md`, path: '/contacts', paging: 'items', records: '$items', params: { search: { in: 'query', type: 'string', description: 'The contact name, company name or reference.' }, email: { in: 'query', type: 'string', description: "A contact person's email address." }, contact_type_id: { in: 'query', type: 'string', description: 'CUSTOMER or VENDOR.' }, ...list }, result: { $items: [contact] } },
    'contacts.get': { docs: `${ref}/contacts/tags/contacts/paths/getcontactskey.md`, path: '/contacts/{key}', params: key, result: contact },
    'contacts.create': { docs: `${ref}/contacts/tags/contacts/paths/postcontacts.md`, kind: 'write', method: 'POST', path: '/contacts', params: { contact: { in: 'body', required: true, description: 'contact_type_ids: one of CUSTOMER or VENDOR.', type: { name: 'string', contact_type_ids: ['string'], 'reference?': 'string', 'tax_number?': 'string', 'notes?': 'string', 'main_address?': { 'address_line_1?': 'string', 'address_line_2?': 'string', 'city?': 'string', 'region?': 'string', 'postal_code?': 'string', 'country_id?': 'string' }, 'main_contact_person?': { 'name?': 'string', 'email?': 'string', 'telephone?': 'string', 'mobile?': 'string' } } } }, result: contact },
    'salesInvoices.list': { docs: `${ref}/sales-transactions/tags/sales-invoices/paths/getsalesinvoices.md`, path: '/sales_invoices', paging: 'items', records: '$items', params: { ...filters, ...list }, result: { $items: [salesInvoice] } },
    'salesInvoices.get': { docs: `${ref}/sales-transactions/tags/sales-invoices/paths/getsalesinvoiceskey.md`, path: '/sales_invoices/{key}', params: { ...key, mark_as_sent: { in: 'query', type: false, required: true, description: 'Always false: the read marks nothing as sent.' } }, result: salesInvoice },
    'salesInvoices.create': { docs: `${ref}/sales-transactions/tags/sales-invoices/paths/postsalesinvoices.md`, kind: 'write', method: 'POST', path: '/sales_invoices', params: { sales_invoice: { in: 'body', required: true, description: 'Amounts and quantities as decimal strings, as Sage asks; tax_amount is required unless the tax rate is zero, exempt or no tax.', type: { contact_id: 'string', date: 'string', status_id: 'DRAFT', 'due_date?': 'string', 'reference?': 'string', 'notes?': 'string', invoice_lines: [{ description: 'string', ledger_account_id: 'string', quantity: 'string', unit_price: 'string', tax_rate_id: 'string', 'tax_amount?': 'string', 'discount_amount?': 'string', 'product_id?': 'string', 'service_id?': 'string' }] } } }, result: salesInvoice },
    'ledgerAccounts.list': { docs: `${ref}/chart-of-accounts/tags/ledger-accounts/paths/getledgeraccounts.md`, path: '/ledger_accounts', paging: 'items', records: '$items', params: { visible_in: { in: 'query', type: 'string', enum: ['sales', 'banking', 'expenses', 'other_payments', 'other_receipts', 'journals', 'reporting'] }, ...list }, result: { $items: [{ ...named, 'name?': 'string', 'nominal_code?': 'integer', 'ledger_account_type?': named }] } },
    'purchaseInvoices.list': { docs: `${ref}/purchase-transactions/tags/purchase-invoices/paths/getpurchaseinvoices.md`, path: '/purchase_invoices', paging: 'items', records: '$items', params: { ...filters, ...list }, result: { $items: [purchaseInvoice] } },
    'purchaseInvoices.get': { docs: `${ref}/purchase-transactions/tags/purchase-invoices/paths/getpurchaseinvoiceskey.md`, path: '/purchase_invoices/{key}', params: key, result: purchaseInvoice },
    'products.list': { docs: `${ref}/products-and-services/tags/products/paths/getproducts.md`, path: '/products', paging: 'items', records: '$items', params: { search: { in: 'query', type: 'string', description: 'The item code or description.' }, active: queryBool, ...list }, result: { $items: [{ ...named, 'item_code?': 'string', 'description?': 'string', 'active?': 'boolean' }] } },
    'taxRates.list': { docs: `${ref}/taxes/tags/tax-rates/paths/gettaxrates.md`, path: '/tax_rates', paging: 'items', records: '$items', params: { usage: { in: 'query', type: 'string', enum: ['sales', 'purchase'] }, ...list }, result: { $items: [{ ...named, 'name?': 'string', 'percentage?': 'unknown', 'is_visible?': 'boolean' }] } },
  },
});
