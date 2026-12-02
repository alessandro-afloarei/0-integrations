import { defineProvider } from '../catalogue.js';

/** Fatture in Cloud: OAuth 2 (a private app serves up to 20 whitelisted users; a public app is verified by Fatture in
 * Cloud's team), then a token the person makes for the app's Client ID; calls name the company in the path. A 429 or a
 * spent quota names its wait in `Retry-After`: https://developers.fattureincloud.it/docs/basics/limits-and-quotas/.
 * No invoice is created or sent here: a created document is issued. Reference: the OpenAPI file it links (below). */
const spec = 'https://github.com/fattureincloud/openapi-fattureincloud/blob/master/openapi.yaml';
const client = { id: 'integer', 'code?': 'string', 'name?': 'string', 'type?': 'string', 'vat_number?': 'string',
  'tax_code?': 'string', 'email?': 'string', 'updated_at?': 'string' } as const;
const document = { id: 'integer', 'type?': 'string', 'number?': 'integer', 'numeration?': 'string', 'date?': 'string',
  'entity?': { 'id?': 'integer', 'name?': 'string' }, 'amount_gross?': 'number', 'updated_at?': 'string' } as const;
const expense = { id: 'integer', 'type?': 'string', 'date?': 'string', 'category?': 'string',
  'entity?': { 'id?': 'integer', 'name?': 'string' }, 'amount_gross?': 'number', 'updated_at?': 'string' } as const;
const list = { sort: { in: 'query', type: 'string', description: 'Comma-separated fields; a leading - descends.' },
  q: { in: 'query', type: 'string', description: 'A query that filters the results.' },
  per_page: { in: 'query', type: 'integer', description: 'At most 100.' } } as const;
const pages = { kind: 'page', send: { query: 'page' }, list: 'data', total: { pages: 'last_page' } } as const;

export const fattureincloud = defineProvider({
  id: 'fattureincloud', name: 'Fatture in Cloud', docs: 'https://developers.fattureincloud.it/docs/authentication/code-flow/vanilla-code/',
  categories: ['finance'],
  fields: [{ name: 'companyId', title: 'Company ID',
    help: 'The company\'s number: in the Fatture in Cloud web app, at the top left of the page, next to the company name.' },
  { name: 'accessToken', title: 'Access token', secret: true,
    help: 'Made in Fatture in Cloud under Settings, then Connected Applications, for the app\'s Client ID, with the company and these permissions: clients read and write, issued invoices read, received documents read, products read and settings read. It never expires.' }],
  // The apps (https://developers.fattureincloud.it/docs/basics/create-an-app/) and the person's token
  // (https://developers.fattureincloud.it/docs/authentication/manual-authentication/).
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://api-v2.fattureincloud.it/oauth/authorize',
    tokenUrl: 'https://api-v2.fattureincloud.it/oauth/token', json: true, authorizeParams: { response_type: 'code' } }, { kind: 'key' }],
  // https://developers.fattureincloud.it/docs/basics/scopes/
  scopes: { default: ['entity.clients:r', 'entity.clients:a', 'issued_documents.invoices:r', 'received_documents:r', 'products:r',
    'settings:r'] },
  // No revoke: its OAuth page documents none an app can call: https://developers.fattureincloud.it/docs/authentication/code-flow/vanilla-code/
  http: { baseUrl: 'https://api-v2.fattureincloud.it/c/{companyId}', headers: { accept: 'application/json', 'content-type': 'application/json' },
    retry: {} },
  identify: { request: { path: '/company/info' }, id: 'data.id', name: 'data.name' },
  paging: { pages },
  operations: {
    'clients.list': { docs: spec, path: '/entities/clients', paging: 'pages', records: 'data', params: list, result: { data: [client] } },
    'clients.get': { docs: spec, path: '/entities/clients/{client_id}', params: { client_id: { in: 'path', type: 'integer', required: true } },
      result: { data: client } },
    // Creates a client; nothing is sent to it.
    'clients.create': { docs: spec, kind: 'write', method: 'POST', path: '/entities/clients',
      params: { data: { in: 'body', required: true,
        type: { name: 'string', 'code?': 'string', 'type?': 'string', 'first_name?': 'string', 'last_name?': 'string',
          'contact_person?': 'string', 'vat_number?': 'string', 'tax_code?': 'string', 'address_street?': 'string',
          'address_postal_code?': 'string', 'address_city?': 'string', 'address_province?': 'string', 'country?': 'string',
          'country_iso?': 'string', 'email?': 'string', 'certified_email?': 'string', 'phone?': 'string', 'notes?': 'string' },
        description: 'type is company, person, pa or condo.' } },
      result: { data: client } },
    'invoices.list': { docs: spec, path: '/issued_documents', paging: 'pages', records: 'data',
      params: { type: { in: 'query', type: 'invoice', required: true, description: 'Issued documents of type invoice.' }, ...list },
      result: { data: [document] } },
    'invoices.get': { docs: spec, path: '/issued_documents/{document_id}',
      params: { document_id: { in: 'path', type: 'integer', required: true } }, result: { data: document } },
    'expenses.list': { docs: spec, path: '/received_documents', paging: 'pages', records: 'data',
      params: { type: { in: 'query', type: 'expense', required: true, description: 'Received documents of type expense.' }, ...list },
      result: { data: [expense] } },
    'expenses.get': { docs: spec, path: '/received_documents/{document_id}',
      params: { document_id: { in: 'path', type: 'integer', required: true } }, result: { data: expense } },
    'products.list': { docs: spec, path: '/products', paging: 'pages', records: 'data', params: list,
      result: { data: [{ id: 'integer', 'name?': 'string', 'code?': 'string', 'net_price?': 'number', 'gross_price?': 'number',
        'measure?': 'string', 'category?': 'string' }] } },
    'vatTypes.list': { docs: spec, path: '/info/vat_types',
      result: { data: [{ id: 'integer', 'value?': 'number', 'description?': 'string', 'notes?': 'string', 'e_invoice?': 'boolean' }] } },
  },
});
