import { defineProvider } from '../catalogue.js';

/** Personio, API v2: the customer's own API credentials (client credentials, one request) for a token stable 24 hours.
 * Personio asks an integration's customers to create a dedicated credential with only the permissions it needs:
 * https://developer.personio.de/page/api-security-policy-and-api-use-policy. A credential also reads whitelisted
 * attributes, custom ones too (an IBAN), and compensations; the entry declares none. No data-endpoint limit stated. */
const person = { id: 'string', 'email?': 'string', 'first_name?': 'string', 'last_name?': 'string', 'preferred_name?': 'string',
  'status?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const absence = { id: 'string', 'person?': { 'id?': 'string' }, 'starts_from?': { 'date_time?': 'string' },
  'ends_at?': { 'date_time?': 'string' }, 'absence_type?': { 'id?': 'string' }, 'approval?': { 'status?': 'string' },
  'created_at?': 'string', 'updated_at?': 'string' } as const;
const id = { id: { in: 'path', type: 'string', required: true } } as const;
const ref = 'https://developer.personio.de/reference';

export const personio = defineProvider({
  id: 'personio', name: 'Personio', docs: `${ref}/post_v2-auth-token`,
  categories: ['hr'],
  fields: [{ name: 'clientId', title: 'Client ID' }, { name: 'clientSecret', title: 'Client secret', secret: true,
    help: 'From a dedicated credential: Create custom integration under Marketplace, Connected integrations. Give it read access to persons, absences, org units and workplaces, and whitelist only the readable employee attributes you need.' }],
  auth: [{ kind: 'token', request: { url: 'https://api.personio.de/v2/auth/token',
    body: { grant_type: 'client_credentials', client_id: '{clientId}', client_secret: '{clientSecret}' } } }],
  http: { baseUrl: 'https://api.personio.de/v2' },
  // No endpoint names the company: a credential check on the smallest persons read.
  identify: { request: { path: '/persons', query: { limit: '1' } } },
  // Comma-separated hex signatures, one per secret in use (two while a secret rotates), over `{timestamp}.{body}` with
  // the secret verbatim; "A 5-minute tolerance is recommended". The envelope carries no delivery id, so nothing dedupes
  // a redelivery. Its `payload`, "The contents of the webhook event, varies per event type", names records by id alone
  // in every catalogue example (a person, an employment, an absence period, a document):
  // https://developer.personio.de/reference/webhooks
  webhook: { kind: 'hmac', header: 'x-personio-webhook-signature', between: ',', signed: '{timestamp}.{body}',
    timestamp: { header: 'x-personio-webhook-timestamp', unit: 'iso8601' } },
  paging: { next: { kind: 'nextUrl', next: '_meta.links.next.href' } },
  operations: {
    'persons.list': { docs: `${ref}/get_v2-persons`, path: '/persons', paging: 'next', records: '_data',
      params: { email: { in: 'query', type: 'string' },
        status: { in: 'query', type: 'string', enum: ['ACTIVE', 'INACTIVE'], description: 'ACTIVE includes leave and onboarding.' },
        limit: { in: 'query', type: 'integer', description: '1 to 50, 10 by default.' } },
      result: { _data: [person] } },
    'persons.get': { docs: `${ref}/get_v2-persons-id`, path: '/persons/{id}', notFound: 'null', params: id, result: person },
    'orgUnits.list': { docs: `${ref}/listorgunits`, path: '/org-units', paging: 'next', records: '_data',
      params: { type: { in: 'query', type: 'string', required: true, description: '`team` or `department`.' },
        limit: { in: 'query', type: 'integer', description: '1 to 100, 20 by default.' } },
      result: { _data: [{ id: 'string', type: 'string', name: 'string', create_time: 'string', 'abbreviation?': 'string',
        'parent_id?': 'string' }] } },
    'workplaces.list': { docs: `${ref}/listworkplaces`, path: '/workplaces', paging: 'next', records: '_data',
      params: { name: { in: 'query', type: 'string' }, limit: { in: 'query', type: 'integer', description: '1 to 100, 50 by default.' } },
      result: { _data: [{ id: 'string', name: 'string' }] } },
    'absencePeriods.list': { docs: `${ref}/get_v2-absence-periods`, path: '/absence-periods', paging: 'next', records: '_data',
      params: { 'person.id': { in: 'query', type: 'string', description: 'One person\'s id.' },
        'absence_type.id': { in: 'query', type: 'string' },
        'starts_from.date_time.gte': { in: 'query', type: 'string', description: 'Periods starting from this date-time.' },
        limit: { in: 'query', type: 'integer', description: '100 at most and by default.' } },
      result: { _data: [absence] } },
    'absencePeriods.get': { docs: `${ref}/get_v2-absence-periods-id`, path: '/absence-periods/{id}', notFound: 'null', params: id,
      result: absence },
    'absenceTypes.list': { docs: `${ref}/get_v2-absence-types`, path: '/absence-types', paging: 'next', records: '_data',
      params: { limit: { in: 'query', type: 'integer', description: '100 at most and by default.' } },
      result: { _data: [{ id: 'string', 'name?': 'string', 'category?': 'string', 'unit?': 'string' }] } },
  },
});
