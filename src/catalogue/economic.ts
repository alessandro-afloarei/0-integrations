import { defineProvider } from '../catalogue.js';
import { pathInt } from '../catalogue-helpers.js';
export const economic = defineProvider({
  id: 'economic', name: 'Visma e-conomic', docs: 'https://restdocs.e-conomic.com/', categories: ['finance'],
  fields: [{ name: 'agreementGrantToken', title: 'Agreement grant token', secret: true, help: 'The token e-conomic shows once an accounting user approves this app from its installation link; that user needs the permissions of the role this app was made with. The role decides what the token reaches: only an app made with the Superuser or Sales role can connect, since the Bookkeeping and Project employee roles cannot read the company details the connection checks. Customers and booked invoices need Superuser or Sales, accounts Superuser or Bookkeeping: only Superuser reaches all three.' }],
  auth: [{ kind: 'key', send: { header: 'x-agreementgranttoken' } }],
  http: { baseUrl: 'https://restapi.e-conomic.com', headers: { 'x-appsecrettoken': '{appKey}', 'content-type': 'application/json' } },
  identify: { request: { path: '/self' }, id: 'agreementNumber', name: 'company.name' },
  operations: {
    'accounts.get': { docs: 'https://restdocs.e-conomic.com/#accounts', path: '/accounts/{accountNumber}', notFound: 'null', params: { accountNumber: pathInt }, result: { 'accountNumber?': 'integer', 'name?': 'string', 'accountType?': 'string', 'balance?': 'number', 'barred?': 'boolean' } },
    'customers.get': { docs: 'https://restdocs.e-conomic.com/#get-customers-customernumber', path: '/customers/{customerNumber}', notFound: 'null', params: { customerNumber: pathInt }, result: { customerNumber: 'integer', name: 'string', 'email?': 'string', currency: 'string', 'barred?': 'boolean', 'lastUpdated?': 'string' } },
    'invoices.get': { docs: 'https://restdocs.e-conomic.com/#get-invoices-booked-bookedinvoicenumber', path: '/invoices/booked/{bookedInvoiceNumber}', notFound: 'null', params: { bookedInvoiceNumber: pathInt }, result: { bookedInvoiceNumber: 'integer', 'date?': 'string', 'dueDate?': 'string', 'currency?': 'string', 'grossAmount?': 'number', 'remainder?': 'number', 'customer?': { 'customerNumber?': 'integer' } } },
  },
});
