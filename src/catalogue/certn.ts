import { defineProvider } from '../catalogue.js';

/** Certn (CertnCentric): the customer account's API key as `Api-Key …`, per region, live or sandbox; its Service
 * Agreement: https://certn.co/service-agreement/ The key also reads applicants' input claims, check results, scores
 * and reports; the entry reads a case's identifiers only and orders nothing. Limits are per IP and a 429 is a block of
 * a minute or a day, so nothing is retried: https://centric-api-docs.certn.co/reference/introduction.md */
const hosts = ['api.ca.certn.co', 'api.uk.certn.co', 'api.au.certn.co',
  'api.sandbox.certn.co', 'api-uk.sandbox.certn.co', 'api-au.sandbox.certn.co'] as const;
// A background check's case: its own ids, its group's and its orderer's; no applicant data, status or score.
const kase = { id: 'string', short_id: 'string', group: 'string', 'ordered_by?': 'string' } as const;
const ref = 'https://centric-api-docs.certn.co/reference';
const date = { in: 'query', type: 'string', description: 'A date, YYYY-MM-DD.' } as const;

export const certn = defineProvider({
  id: 'certn', name: 'Certn', docs: `${ref}/authentication.md`,
  categories: ['hr'],
  fields: [{ name: 'host', title: 'Region', choices: hosts,
    help: "The key's instance: api.ca (North America), api.uk (Europe, Middle East and Africa) or api.au "
      + '(Asia Pacific), or its sandbox host. Keys are made per region.' },
  { name: 'apiKey', title: 'API key', secret: true,
    help: "For your own Certn account: Certn's Service Agreement bars sharing the key with anyone unauthorized, "
      + 'your service providers included, unless Certn approves it in writing, so an app another company runs for you '
      + 'needs that approval. Made in the Integrations area of the Client Portal, in this region; it belongs to the '
      + 'customer account rather than a user and expires after a year. It reaches the whole account: it can order '
      + 'background checks, which invite the applicant by email, SMS or WhatsApp and may send them the report, cancel '
      + 'cases, respond to checks with identity documents, upload files, generate case reports, create packages, '
      + 'groups, tags and users (a new user gets an invitation email), activate and deactivate packages, deactivate '
      + "groups, update, demote, deactivate and move users, and read applicants' input claims, check results, scores, "
      + "reports, supplementary information, files, legacy cases and their reports, the account's users, audit and "
      + 'system events, and invoices.' }],
  auth: [{ kind: 'key', send: { header: 'authorization', value: 'Api-Key {token}' } }],
  http: { baseUrl: 'https://{host}/api/public', host: hosts },
  errors: { detail: 'errors.0.code' },
  identify: { request: { path: '/account/' }, id: 'id', name: ['auth0_display_name', 'auth0_name'] },
  // The endpoint check is a GET with `?challenge=`, echoed as text. Deliveries carry a case's status, a check's type
  // and status, and the steps a check needing action asks for; "Each webhook has a unique event_id":
  // https://centric-api-docs.certn.co/reference/webhooks.md
  webhook: { kind: 'hmac', header: 'x-signature', deliveryId: { body: ['event_id'] },
    challenge: { echo: { query: 'challenge' }, text: true, unsigned: true } },
  // Pages count from 1; `pagination.page_count` is the total of pages.
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'results',
    total: { pages: 'pagination.page_count' } } },
  operations: {
    'cases.list': { docs: `${ref}/cases.md`, path: '/cases/', paging: 'page', records: 'results',
      params: { order_timeframe_after: date, order_timeframe_before: date,
        page_size: { in: 'query', type: 'integer', description: '10 by default, 100 at most.' } },
      result: { results: [kase] } },
    'cases.get': { docs: `${ref}/cases.md`, path: '/cases/{id}/', notFound: 'null',
      params: { id: { in: 'path', type: 'string', required: true } }, result: kase },
  },
});
