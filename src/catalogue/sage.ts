import { defineProvider } from '../catalogue.js';

/** Sage Accounting (API v3.1) on OAuth 2, a self-serve app. The account is the person's lead business: its id is saved
 * and sent as `X-Business` on every call, as Sage asks of production apps (a lead business can change); an app may
 * name another business in its own headers. A sales invoice create is a DRAFT: it sends nothing, charges nothing and
 * posts no transaction. Lists answer `id` and `displayed_as` unless `attributes` names more. */
const ref = 'https://developer.sage.com/accounting/apis/sagebusinesscloudaccounting/3.1.0/accounting/groups';
const named = { id: 'string', 'displayed_as?': 'string' } as const;
const contact = { ...named, 'name?': 'string', 'reference?': 'string', 'email?': 'string', 'contact_types?': [{ 'id?': 'string' }],
  'created_at?': 'string', 'updated_at?': 'string' } as const;
const party = { 'contact?': named, 'date?': 'string', 'due_date?': 'string', 'status?': { 'id?': 'string', 'displayed_as?': 'string' } } as const;
const salesInvoice = { ...named, 'invoice_number?': 'string', ...party, 'total_amount?': 'number' } as const;
const purchaseInvoice = { ...named, 'vendor_reference?': 'string', ...party, 'total_amount?': 'unknown' } as const;
const list = { items_per_page: { in: 'query', type: 'integer', description: '20 by default, at most 200.' },
  attributes: { in: 'query', type: 'string', description: 'Attributes to answer beside id and displayed_as, comma-separated, or all.' } } as const;
const key = { key: { in: 'path', type: 'string', required: true } } as const;
const filters = { search: { in: 'query', type: 'string', description: 'The invoice reference or the contact name.' },
  contact_id: { in: 'query', type: 'string' }, status_id: { in: 'query', type: 'string' },
  from_date: { in: 'query', type: 'string' }, to_date: { in: 'query', type: 'string' } } as const;

export const sage = defineProvider({
  id: 'sage', name: 'Sage Accounting', docs: 'https://developer.sage.com/accounting/docs/v1.0.0/guides/learning/authenticating/authentication.md',
  categories: ['finance'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://www.sageone.com/oauth2/auth/central', tokenUrl: 'https://oauth.accounting.sage.com/token',
    authorizeParams: { filter: 'apiv3.1', response_type: 'code' },
    help: "It asks for Sage's full access, not read-only, so it can also change your business's accounting data, such as releasing a draft sales invoice into an unpaid one." }],
  // The entry declares no release, nor anything else the OAuth 2 help names:
  // https://developer.sage.com/accounting/docs/v1.0.0/guides/learning/key-concepts/artefact-statuses.md
  scopes: { default: ['full_access'] },
  // "you cannot revoke access tokens"; `token` is "The refresh token you wish to revoke.":
  // https://developer.sage.com/accounting/docs/v1.0.0/guides/learning/authenticating/authentication.md
  revoke: { url: 'https://oauth.accounting.sage.com/revoke', token: ['refresh'] },
  // A 429 may hold for up to 24 hours: a read is retried only on a stated wait.
  // https://developer.sage.com/accounting/docs/v1.0.0/guides/learning/key-concepts/response-codes.md
  http: { baseUrl: 'https://api.accounting.sage.com/v3.1', headers: { 'x-business': '{business}' }, retry: { onlyStated: true } },
  // https://developer.sage.com/accounting/docs/v1.0.0/guides/learning/key-concepts/multi-business.md
  identify: { request: { path: '/businesses/lead' }, id: 'id', name: 'displayed_as' },
  save: { business: 'id' },
  errors: { detail: '0.$dataCode' },
  // A page past the last answers the last page again, so a walk ends at `$total`:
  // https://developer.sage.com/accounting/docs/v1.0.0/guides/learning/response-efficiencies/pagination.md
  paging: { items: { kind: 'page', send: { query: 'page' }, list: '$items', total: { entries: '$total' } } },
  operations: {
    'contacts.list': { docs: `${ref}/contacts/tags/contacts/paths/getcontacts.md`, path: '/contacts', paging: 'items', records: '$items',
      params: { search: { in: 'query', type: 'string', description: 'The contact name, company name or reference.' },
        email: { in: 'query', type: 'string', description: "A contact person's email address." },
        contact_type_id: { in: 'query', type: 'string', description: 'CUSTOMER or VENDOR.' }, ...list },
      result: { $items: [contact] } },
    'contacts.get': { docs: `${ref}/contacts/tags/contacts/paths/getcontactskey.md`, path: '/contacts/{key}', params: key, result: contact },
    // Creates a customer or a vendor; it reaches no one.
    'contacts.create': { docs: `${ref}/contacts/tags/contacts/paths/postcontacts.md`, kind: 'write', method: 'POST', path: '/contacts',
      params: { contact: { in: 'body', required: true, description: 'contact_type_ids: one of CUSTOMER or VENDOR.',
        type: { name: 'string', contact_type_ids: ['string'], 'reference?': 'string', 'tax_number?': 'string', 'notes?': 'string',
          'main_address?': { 'address_line_1?': 'string', 'address_line_2?': 'string', 'city?': 'string', 'region?': 'string',
            'postal_code?': 'string', 'country_id?': 'string' },
          'main_contact_person?': { 'name?': 'string', 'email?': 'string', 'telephone?': 'string', 'mobile?': 'string' } } } },
      result: contact },
    'salesInvoices.list': { docs: `${ref}/sales-transactions/tags/sales-invoices/paths/getsalesinvoices.md`, path: '/sales_invoices',
      paging: 'items', records: '$items', params: { ...filters, ...list }, result: { $items: [salesInvoice] } },
    // Sage marks a read invoice as sent unless told not to ("Defaulted to 'true'"): a read here never marks it.
    'salesInvoices.get': { docs: `${ref}/sales-transactions/tags/sales-invoices/paths/getsalesinvoiceskey.md`, path: '/sales_invoices/{key}',
      params: { ...key, mark_as_sent: { in: 'query', type: false, required: true, description: 'Always false: the read marks nothing as sent.' } },
      result: salesInvoice },
    // Creates a DRAFT sales invoice: no transaction is made, nothing is sent, and only a separate release turns it into
    // an invoice.
    'salesInvoices.create': { docs: `${ref}/sales-transactions/tags/sales-invoices/paths/postsalesinvoices.md`, kind: 'write', method: 'POST',
      path: '/sales_invoices',
      params: { sales_invoice: { in: 'body', required: true,
        description: 'Amounts and quantities as decimal strings, as Sage asks; tax_amount is required unless the tax rate is zero, exempt or no tax.',
        type: { contact_id: 'string', date: 'string', status_id: 'DRAFT', 'due_date?': 'string', 'reference?': 'string', 'notes?': 'string',
          invoice_lines: [{ description: 'string', ledger_account_id: 'string', quantity: 'string', unit_price: 'string', tax_rate_id: 'string',
            'tax_amount?': 'string', 'discount_amount?': 'string', 'product_id?': 'string', 'service_id?': 'string' }] } } },
      result: salesInvoice },
    'ledgerAccounts.list': { docs: `${ref}/chart-of-accounts/tags/ledger-accounts/paths/getledgeraccounts.md`, path: '/ledger_accounts',
      paging: 'items', records: '$items',
      params: { visible_in: { in: 'query', type: 'string', enum: ['sales', 'banking', 'expenses', 'other_payments', 'other_receipts', 'journals', 'reporting'] },
        ...list },
      result: { $items: [{ ...named, 'name?': 'string', 'nominal_code?': 'integer', 'ledger_account_type?': named }] } },
    'purchaseInvoices.list': { docs: `${ref}/purchase-transactions/tags/purchase-invoices/paths/getpurchaseinvoices.md`, path: '/purchase_invoices',
      paging: 'items', records: '$items', params: { ...filters, ...list }, result: { $items: [purchaseInvoice] } },
    'purchaseInvoices.get': { docs: `${ref}/purchase-transactions/tags/purchase-invoices/paths/getpurchaseinvoiceskey.md`,
      path: '/purchase_invoices/{key}', params: key, result: purchaseInvoice },
    'products.list': { docs: `${ref}/products-and-services/tags/products/paths/getproducts.md`, path: '/products', paging: 'items', records: '$items',
      params: { search: { in: 'query', type: 'string', description: 'The item code or description.' }, active: { in: 'query', type: 'boolean' }, ...list },
      result: { $items: [{ ...named, 'item_code?': 'string', 'description?': 'string', 'active?': 'boolean' }] } },
    'taxRates.list': { docs: `${ref}/taxes/tags/tax-rates/paths/gettaxrates.md`, path: '/tax_rates', paging: 'items', records: '$items',
      params: { usage: { in: 'query', type: 'string', enum: ['sales', 'purchase'] }, ...list },
      result: { $items: [{ ...named, 'name?': 'string', 'percentage?': 'unknown', 'is_visible?': 'boolean' }] } },
  },
});
