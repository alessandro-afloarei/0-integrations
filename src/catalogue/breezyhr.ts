import { defineProvider } from '../catalogue.js';

/** Breezy HR: a Personal Access Token as Bearer, acting as its user in every company the user belongs to; each path
 * names the company. The token also reads candidates' home addresses, resumes, background checks and positions'
 * salaries; the entry declares none. 100 requests a minute per token, a 429 with Retry-After (the API's description:
 * https://developer.breezy.hr/reference/getuser). Webhooks are available on Pro plans only. */
const candidate = { _id: 'string', 'name?': 'string', 'email_address?': 'string', 'phone_number?': 'string',
  'headline?': 'string', 'origin?': 'string', 'creation_date?': 'string', 'updated_date?': 'string' } as const;
const position = { _id: 'string', 'name?': 'string', 'state?': 'string', 'friendly_id?': 'string', 'department?': 'string',
  'pipeline_id?': 'string', 'creation_date?': 'string', 'updated_date?': 'string' } as const;
const company = { companyId: { in: 'path', type: 'string', required: true, description: 'A company\'s _id, from companies.list.' } } as const;
const inPosition = { ...company, positionId: { in: 'path', type: 'string', required: true } } as const;
const pageSize = { page_size: { in: 'query', type: 'integer', required: true,
  description: 'Turns paging on; at most 50 a page.' } } as const;
const ref = 'https://developer.breezy.hr/reference';

export const breezyhr = defineProvider({
  id: 'breezyhr', name: 'Breezy HR', docs: `${ref}/authorization`,
  categories: ['hr'],
  fields: [{ name: 'apiToken', title: 'Personal Access Token', secret: true,
    help: 'From My Settings > API Keys > Create API Key in Breezy (it starts with breezy_pat_ and is shown once). It acts as your user, in each company you belong to.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.breezy.hr/v3', minIntervalMs: 600, retry: {} },
  errors: { detail: 'error.type' },
  identify: { request: { path: '/user' }, id: '_id', name: ['name', 'email_address'] },
  // Hex HMAC-SHA256 of the raw body in `X-Hook-Signature`, keyed by the endpoint's secret as UTF-8; dedupe on the
  // envelope's `_id`. A delivery holds a candidate's name, email_address, phone_number, profile_photo_url and tags, and
  // a team note's body and attachments: https://developer.breezy.hr/reference/webhook-security,
  // https://developer.breezy.hr/reference/webhook-events
  webhook: { kind: 'hmac', header: 'x-hook-signature', deliveryId: { body: ['_id'] } },
  paging: { page: { kind: 'page', send: { query: 'page' } } },
  operations: {
    'companies.list': { docs: `${ref}/listcompanies`, path: '/companies',
      result: [{ _id: 'string', 'name?': 'string', 'friendly_id?': 'string', 'creation_date?': 'string',
        'updated_date?': 'string' }] },
    'positions.list': { docs: `${ref}/listpositions`, path: '/company/{companyId}/positions', paging: 'page',
      params: { ...company, ...pageSize, state: { in: 'query', type: 'string',
        enum: ['published', 'draft', 'archived', 'closed', 'pending'], description: 'Without it, archived positions are left out.' } },
      result: [position] },
    'positions.get': { docs: `${ref}/getposition`, path: '/company/{companyId}/position/{positionId}', notFound: 'null',
      params: inPosition, result: position },
    'candidates.list': { docs: `${ref}/listcandidates`, path: '/company/{companyId}/position/{positionId}/candidates',
      paging: 'page', params: { ...inPosition, ...pageSize,
        stage_id: { in: 'query', type: 'string', description: 'Only the candidates in this pipeline stage.' } },
      result: [candidate] },
    'candidates.get': { docs: `${ref}/getcandidate`, notFound: 'null',
      path: '/company/{companyId}/position/{positionId}/candidate/{candidateId}',
      params: { ...inPosition, candidateId: { in: 'path', type: 'string', required: true } }, result: candidate },
    // Adds a sourced candidate to the position's Applied stage. `origin: applied` "emails the candidate a link", so the
    // origin is fixed to sourced, and stage actions on add stay off (stage_actions_enabled false).
    'candidates.create': { docs: `${ref}/addcandidate`, method: 'POST', kind: 'write',
      path: '/company/{companyId}/position/{positionId}/candidates',
      params: { ...inPosition,
        stage_actions_enabled: { in: 'query', type: false, required: true, description: 'Always false: no stage action runs.' },
        origin: { in: 'body', type: 'sourced', required: true, description: 'Always sourced: no email goes to the candidate.' },
        name: { in: 'body', type: 'string', required: true }, email_address: { in: 'body', type: 'string' },
        phone_number: { in: 'body', type: 'string' }, summary: { in: 'body', type: 'string' },
        cover_letter: { in: 'body', type: 'string' }, tags: { in: 'body', type: ['string'] },
        source: { in: 'body', type: 'string', description: 'A source label, such as LinkedIn.' } },
      result: candidate },
    // A note on the candidate's stream: "internal to your team — they are not sent to or visible by the candidate".
    'notes.create': { docs: `${ref}/postcandidatenote`, method: 'POST', kind: 'write',
      path: '/company/{companyId}/position/{positionId}/candidate/{candidateId}/stream',
      params: { ...inPosition, candidateId: { in: 'path', type: 'string', required: true },
        body: { in: 'body', type: 'string', required: true } },
      result: { _id: 'string', 'type?': 'string', 'timestamp?': 'string' } },
  },
});
