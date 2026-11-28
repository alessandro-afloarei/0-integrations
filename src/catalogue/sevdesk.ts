import { defineProvider } from '../catalogue.js';

/** sevdesk: an administrator's API token, sent bare in `Authorization`; no page names the account, so identify only
 * checks the token. Lists page by an offset counted from 0. No invoice is created, sent or booked here (the create
 * names its positions two ways and needs keys of both bookkeeping versions), and no contact update: no page says it
 * merges. Everything is in https://api.sevdesk.de/openapi.yaml, shown at https://api.sevdesk.de/. */
const ref = 'https://api.sevdesk.de/#tag';
const contact = { id: 'string', 'name?': 'string', 'surename?': 'string', 'familyname?': 'string', 'customerNumber?': 'string',
  'status?': 'string', 'create?': 'string', 'update?': 'string' } as const;
const invoice = { id: 'string', 'invoiceNumber?': 'string', 'contact?': { 'id?': 'string', 'objectName?': 'string' },
  'status?': 'string', 'invoiceDate?': 'string', 'sumGross?': 'string', 'currency?': 'string', 'update?': 'string' } as const;
const voucher = { id: 'string', 'description?': 'string', 'voucherDate?': 'string', 'status?': 'string', 'creditDebit?': 'string',
  'sumGross?': 'string', 'supplierName?': 'string', 'update?': 'string' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: '1 to 1000.' } } as const;
const contactFilter = {
  'contact[id]': { in: 'query', type: 'integer', description: 'A contact\'s id; contact[objectName] must be sent with it.' },
  'contact[objectName]': { in: 'query', type: 'string', description: 'Contact, when contact[id] is sent.' } } as const;
const dates = { startDate: { in: 'query', type: 'integer', description: 'A timestamp: dated on or after it.' },
  endDate: { in: 'query', type: 'integer', description: 'A timestamp: dated on or before it.' } } as const;

export const sevdesk = defineProvider({
  id: 'sevdesk', name: 'sevdesk', docs: 'https://api.sevdesk.de/#section/Authentication-and-Authorization',
  categories: ['finance'],
  fields: [{ name: 'apiToken', title: 'API token', secret: true,
    help: 'The API token of a sevdesk administrator: 32 hexadecimal characters, valid as long as that user exists.' }],
  auth: [{ kind: 'key', send: { header: 'authorization' } }],
  http: { baseUrl: 'https://my.sevdesk.de/api/v1', headers: { accept: 'application/json', 'content-type': 'application/json' } },
  identify: { request: { path: '/Tools/bookkeepingSystemVersion' } },
  paging: { offset: { kind: 'offset', send: { query: 'offset' }, list: 'objects' } },
  operations: {
    'contacts.list': { docs: `${ref}/Contact/operation/getContacts`, path: '/Contact', paging: 'offset', records: 'objects',
      params: { depth: { in: 'query', type: 'string', enum: ['0', '1'], description: '0 lists organisations only (the default), 1 persons too.' },
        customerNumber: { in: 'query', type: 'string' }, ...limit },
      result: { objects: [contact] } },
    'contacts.get': { docs: `${ref}/Contact/operation/getContactById`, path: '/Contact/{contactId}',
      params: { contactId: { in: 'path', type: 'integer', required: true } }, result: { objects: [contact] } },
    // Creates a contact; nothing is sent to it. Addresses and emails have their own endpoints.
    'contacts.create': { docs: `${ref}/Contact/operation/createContact`, kind: 'write', method: 'POST', path: '/Contact',
      params: { category: { in: 'body', required: true, type: { id: 'integer', objectName: 'Category' },
        description: 'The category: 2 supplier, 3 customer, 4 partner, 28 prospect customer.' },
      name: { in: 'body', type: 'string', description: 'An organisation\'s name: a contact with one is an organisation.' },
      surename: { in: 'body', type: 'string', description: 'A person\'s first name.' },
      familyname: { in: 'body', type: 'string', description: 'A person\'s last name.' },
      name2: { in: 'body', type: 'string' }, titel: { in: 'body', type: 'string' }, academicTitle: { in: 'body', type: 'string' },
      customerNumber: { in: 'body', type: 'string' },
      status: { in: 'body', type: 'integer', description: '100 lead (the default), 500 pending, 1000 active.' },
      description: { in: 'body', type: 'string' }, vatNumber: { in: 'body', type: 'string' }, taxNumber: { in: 'body', type: 'string' } },
      result: { objects: [contact] } },
    'invoices.list': { docs: `${ref}/Invoice/operation/getInvoices`, path: '/Invoice', paging: 'offset', records: 'objects',
      params: { status: { in: 'query', type: 'integer', description: '100 draft, 200 open or due, 1000 paid.' },
        invoiceNumber: { in: 'query', type: 'string' }, ...dates, ...contactFilter, ...limit },
      result: { objects: [invoice] } },
    'invoices.get': { docs: `${ref}/Invoice/operation/getInvoiceById`, path: '/Invoice/{invoiceId}',
      params: { invoiceId: { in: 'path', type: 'integer', required: true } }, result: { objects: [invoice] } },
    'accounts.list': { docs: `${ref}/Voucher/operation/forAllAccounts`, path: '/ReceiptGuidance/forAllAccounts',
      result: { objects: [{ accountDatevId: 'integer', 'accountNumber?': 'string', 'accountName?': 'string', 'description?': 'string' }] } },
    'vouchers.list': { docs: `${ref}/Voucher/operation/getVouchers`, path: '/Voucher', paging: 'offset', records: 'objects',
      params: { creditDebit: { in: 'query', type: 'string', enum: ['C', 'D'], description: 'C an expense, D a revenue.' },
        status: { in: 'query', type: 'integer', description: '50 draft, 100 unpaid, 1000 paid.' },
        descriptionLike: { in: 'query', type: 'string' }, ...dates, ...contactFilter, ...limit },
      result: { objects: [voucher] } },
    'vouchers.get': { docs: `${ref}/Voucher/operation/getVoucherById`, path: '/Voucher/{voucherId}',
      params: { voucherId: { in: 'path', type: 'integer', required: true } }, result: { objects: [voucher] } },
    'parts.list': { docs: `${ref}/Part/operation/getParts`, path: '/Part', paging: 'offset', records: 'objects',
      params: { partNumber: { in: 'query', type: 'string' }, name: { in: 'query', type: 'string' }, ...limit },
      result: { objects: [{ id: 'integer', 'name?': 'string', 'partNumber?': 'string', 'priceNet?': 'number', 'taxRate?': 'number',
        'status?': 'integer', 'update?': 'string' }] } },
  },
});
