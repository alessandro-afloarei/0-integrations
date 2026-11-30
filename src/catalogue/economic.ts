import { defineProvider } from '../catalogue.js';

/** Visma e-conomic: two tokens on every call (https://www.e-conomic.com/developer/connect). The app's own App Secret
 * Token, made in the developer agreement and the same for every connection, goes as `appKey`; the accounting user's
 * Agreement Grant Token, which the app's installation URL issues once they approve it, is what the person gives. The
 * grant reaches what the role chosen for the app allows. Using the API is free; the developer agreement's own terms
 * are not on a public page. No list is declared: the REST page names no key for a collection's records or its next
 * page. */
export const economic = defineProvider({
  id: 'economic', name: 'Visma e-conomic', docs: 'https://restdocs.e-conomic.com/',
  categories: ['finance'],
  fields: [{ name: 'agreementGrantToken', title: 'Agreement grant token', secret: true,
    help: 'The token e-conomic shows once an accounting user approves this app from its installation link. It reaches what the role this app asked for allows in that accounting agreement.' }],
  auth: [{ kind: 'key', send: { header: 'x-agreementgranttoken' } }],
  http: { baseUrl: 'https://restapi.e-conomic.com', headers: { 'x-appsecrettoken': '{appKey}', 'content-type': 'application/json' } },
  identify: { request: { path: '/self' }, id: 'agreementNumber', name: 'company.name' },
  operations: {
    'accounts.get': { docs: 'https://restdocs.e-conomic.com/#accounts', path: '/accounts/{accountNumber}',
      params: { accountNumber: { in: 'path', type: 'integer', required: true } },
      result: { 'accountNumber?': 'integer', 'name?': 'string', 'accountType?': 'string', 'balance?': 'number', 'barred?': 'boolean' } },
    'customers.get': { docs: 'https://restdocs.e-conomic.com/#get-customers-customernumber', path: '/customers/{customerNumber}',
      params: { customerNumber: { in: 'path', type: 'integer', required: true } },
      result: { customerNumber: 'integer', name: 'string', 'email?': 'string', currency: 'string', 'barred?': 'boolean', 'lastUpdated?': 'string' } },
    // A booked invoice; the drafts are their own collection, `/invoices/drafts`.
    'invoices.get': { docs: 'https://restdocs.e-conomic.com/#get-invoices-booked-bookedinvoicenumber', path: '/invoices/booked/{bookedInvoiceNumber}',
      params: { bookedInvoiceNumber: { in: 'path', type: 'integer', required: true } },
      result: { bookedInvoiceNumber: 'integer', 'date?': 'string', 'dueDate?': 'string', 'currency?': 'string', 'grossAmount?': 'number',
        'remainder?': 'number', 'customer?': { 'customerNumber?': 'integer' } } },
  },
});
