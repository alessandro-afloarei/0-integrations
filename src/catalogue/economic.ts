import { defineProvider } from '../catalogue.js';

/** Visma e-conomic: the app's own App Secret Token goes as `appKey` beside the person's Agreement Grant Token
 * (https://www.e-conomic.com/developer/connect). Production access needs "formal onboarding, identity approval, and the
 * executed developer agreement (per application)", and installations stop at 20 until e-conomic verifies the app:
 * https://www.e-conomic.com/developer/api-terms-of-service. No list: the REST page names no key for its records. */
export const economic = defineProvider({
  id: 'economic', name: 'Visma e-conomic', docs: 'https://restdocs.e-conomic.com/',
  categories: ['finance'],
  fields: [{ name: 'agreementGrantToken', title: 'Agreement grant token', secret: true,
    help: 'The token e-conomic shows once an accounting user approves this app from its installation link; that user needs the permissions of the role this app was made with. The role decides what the token reaches: only an app made with the Superuser or Sales role can connect, since the Bookkeeping and Project employee roles cannot read the company details the connection checks. Customers and booked invoices need Superuser or Sales, accounts Superuser or Bookkeeping: only Superuser reaches all three.' }],
  auth: [{ kind: 'key', send: { header: 'x-agreementgranttoken' } }],
  http: { baseUrl: 'https://restapi.e-conomic.com', headers: { 'x-appsecrettoken': '{appKey}', 'content-type': 'application/json' } },
  identify: { request: { path: '/self' }, id: 'agreementNumber', name: 'company.name' },
  operations: {
    'accounts.get': { docs: 'https://restdocs.e-conomic.com/#accounts', path: '/accounts/{accountNumber}', notFound: 'null',
      params: { accountNumber: { in: 'path', type: 'integer', required: true } },
      result: { 'accountNumber?': 'integer', 'name?': 'string', 'accountType?': 'string', 'balance?': 'number', 'barred?': 'boolean' } },
    'customers.get': { docs: 'https://restdocs.e-conomic.com/#get-customers-customernumber', path: '/customers/{customerNumber}',
      notFound: 'null', params: { customerNumber: { in: 'path', type: 'integer', required: true } },
      result: { customerNumber: 'integer', name: 'string', 'email?': 'string', currency: 'string', 'barred?': 'boolean', 'lastUpdated?': 'string' } },
    // A booked invoice; the drafts are their own collection, `/invoices/drafts`.
    'invoices.get': { docs: 'https://restdocs.e-conomic.com/#get-invoices-booked-bookedinvoicenumber', path: '/invoices/booked/{bookedInvoiceNumber}',
      notFound: 'null', params: { bookedInvoiceNumber: { in: 'path', type: 'integer', required: true } },
      result: { bookedInvoiceNumber: 'integer', 'date?': 'string', 'dueDate?': 'string', 'currency?': 'string', 'grossAmount?': 'number',
        'remainder?': 'number', 'customer?': { 'customerNumber?': 'integer' } } },
  },
});
