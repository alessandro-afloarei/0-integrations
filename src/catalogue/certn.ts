import { defineProvider } from '../catalogue.js';

/** Certn (CertnCentric): the customer account's API key as `Api-Key …` on the region's host, live or sandbox; each
 * region has its own keys. The key also reads applicants' input claims, check results, scores and reports; the entry
 * reads a case's identifiers and status only, and orders nothing. Limits are per IP and a 429 is a block of a minute or
 * a day, so nothing is retried: https://centric-api-docs.certn.co/reference/introduction.md */
const hosts = ['api.ca.certn.co', 'api.uk.certn.co', 'api.au.certn.co',
  'api.sandbox.certn.co', 'api-uk.sandbox.certn.co', 'api-au.sandbox.certn.co'] as const;
const kase = { id: 'string', 'short_id?': 'string', 'overall_status?': 'string', 'group?': 'string', 'created?': 'string',
  'completed_on?': 'string' } as const;
const ref = 'https://centric-api-docs.certn.co/reference';

export const certn = defineProvider({
  id: 'certn', name: 'Certn', docs: `${ref}/authentication.md`,
  categories: ['hr'],
  fields: [{ name: 'host', title: 'Region', choices: hosts, default: 'api.ca.certn.co',
    help: 'The instance the key belongs to: api.ca (North America), api.uk (Europe, Middle East and Africa) or api.au (Asia Pacific), or its sandbox host.' },
  { name: 'apiKey', title: 'API key', secret: true,
    help: 'From the Integrations area of the Certn Client Portal, made in this region. A key belongs to the customer account and expires after a year.' }],
  auth: [{ kind: 'key', send: { header: 'authorization', value: 'Api-Key {token}' } }],
  http: { baseUrl: 'https://{host}/api/public', host: hosts },
  errors: { detail: 'errors.0.code' },
  identify: { request: { path: '/account/' }, id: 'id', name: ['auth0_display_name', 'auth0_name'] },
  // The endpoint check is a GET with `?challenge=`, echoed as text; deliveries carry a case's and a check's status and
  // the steps a check needs, and "Each webhook has a unique event_id":
  // https://centric-api-docs.certn.co/reference/webhooks.md
  webhook: { kind: 'hmac', header: 'x-signature', deliveryId: { body: ['event_id'] },
    challenge: { echo: { query: 'challenge' }, text: true, unsigned: true } },
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'results', total: { pages: 'pagination.page_count' } } },
  operations: {
    'cases.list': { docs: `${ref}/cases.md`, path: '/cases/', paging: 'page', records: 'results',
      params: { email_address: { in: 'query', type: 'string', description: 'Only the cases of this applicant.' },
        order_timeframe_after: { in: 'query', type: 'string', description: 'Only the cases ordered after this date.' },
        page_size: { in: 'query', type: 'integer', description: '10 by default, 100 at most.' } },
      result: { results: [kase] } },
    'cases.get': { docs: `${ref}/cases.md`, path: '/cases/{id}/', notFound: 'null',
      params: { id: { in: 'path', type: 'string', required: true } }, result: kase },
  },
});
