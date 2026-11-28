import { defineProvider } from '../catalogue.js';

/** Demio: an API key and an API secret, both sent on every call; the key is a plain field filled into its own header,
 * the secret the sign-in's credential. `/ping` checks the pair, naming no account. Both rate limits (180 a minute per
 * endpoint, a daily allowance) answer 417, stating no wait: https://api-docs.demio.com/openapi.yaml */
const ref = 'https://api-docs.demio.com/';

export const demio = defineProvider({
  id: 'demio', name: 'Demio', docs: ref,
  categories: ['meetings'],
  fields: [{ name: 'apiKey', title: 'API key',
    help: 'From Account Settings, API (an account Owner makes it). Kept as a plain value: it is no use without the API secret.' },
  { name: 'apiSecret', title: 'API secret', secret: true, help: 'From Account Settings, API, beside the API key.' }],
  auth: [{ kind: 'key', send: { header: 'api-secret' } }],
  http: { baseUrl: 'https://my.demio.com/api/v1', headers: { 'api-key': '{apiKey}' }, rateLimit: { when: [{ status: 417 }] } },
  identify: { request: { path: '/ping' } },
  operations: {
    'events.list': { docs: ref, path: '/events',
      params: { type: { in: 'query', type: 'string', enum: ['upcoming', 'past', 'automated'], description: 'Omit it for every event with its nearest date.' } },
      result: [{ id: 'integer', name: 'string', 'labeled_name?': 'string', 'description?': 'string', date_id: 'integer', status: 'string',
        timestamp: 'integer', 'zone?': 'string', registration_url: 'string' }] },
    'events.get': { docs: ref, path: '/event/{id}',
      params: { id: { in: 'path', type: 'integer', required: true },
        active: { in: 'query', type: 'string', enum: ['true', 'false'], description: 'true: only the dates scheduled or running.' } },
      result: { id: 'integer', name: 'string', 'description?': 'string', 'registrants_stay_registered?': 'boolean', registration_url: 'string',
        'next_date_id?': 'integer', dates: [{ date_id: 'integer', status: 'string', 'timestamp?': 'integer', 'datetime?': 'string', 'zone?': 'string' }] } },
  },
});
