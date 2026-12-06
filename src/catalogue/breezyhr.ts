import { defineProvider } from '../catalogue.js';
import { bodyReq, bodyStr, pathStr } from '../catalogue-helpers.js';
const candidate = { _id: 'string', 'name?': 'string', 'email_address?': 'string', 'phone_number?': 'string', 'headline?': 'string', 'origin?': 'string', 'creation_date?': 'string', 'updated_date?': 'string' } as const;
const position = { _id: 'string', 'name?': 'string', 'state?': 'string', 'friendly_id?': 'string', 'department?': 'string', 'pipeline_id?': 'string', 'creation_date?': 'string', 'updated_date?': 'string' } as const;
const company = { companyId: { in: 'path', type: 'string', required: true, description: 'A company\'s _id, from companies.list.' } } as const;
const inPosition = { ...company, positionId: pathStr } as const;
const pageSize = { page_size: { in: 'query', type: 'integer', required: true, description: 'Turns paging on; at most 50 a page.' } } as const;
const ref = 'https://developer.breezy.hr/reference';
export const breezyhr = defineProvider({
  id: 'breezyhr', name: 'Breezy HR', docs: `${ref}/authorization`, categories: ['hr'],
  fields: [{ name: 'apiToken', title: 'Personal Access Token', secret: true, help: 'From My Settings > API Keys > Create API Key in Breezy (it starts with breezy_pat_ and is shown once). It acts as your user, in each company you belong to.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.breezy.hr/v3', minIntervalMs: 600, retry: {} },
  errors: { detail: 'error.type' },
  identify: { request: { path: '/user' }, id: '_id', name: ['name', 'email_address'] },
  webhook: { kind: 'hmac', header: 'x-hook-signature', deliveryId: { body: ['_id'] } },
  paging: { page: { kind: 'page', send: { query: 'page' } } },
  operations: {
    'companies.list': { docs: `${ref}/listcompanies`, path: '/companies', result: [{ _id: 'string', 'name?': 'string', 'friendly_id?': 'string', 'creation_date?': 'string', 'updated_date?': 'string' }] },
    'positions.list': { docs: `${ref}/listpositions`, path: '/company/{companyId}/positions', paging: 'page', params: { ...company, ...pageSize, state: { in: 'query', type: 'string', enum: ['published', 'draft', 'archived', 'closed', 'pending'], description: 'Without it, archived positions are left out.' } }, result: [position] },
    'positions.get': { docs: `${ref}/getposition`, path: '/company/{companyId}/position/{positionId}', notFound: 'null', params: inPosition, result: position },
    'candidates.list': { docs: `${ref}/listcandidates`, path: '/company/{companyId}/position/{positionId}/candidates', paging: 'page', params: { ...inPosition, ...pageSize, stage_id: { in: 'query', type: 'string', description: 'Only the candidates in this pipeline stage.' } }, result: [candidate] },
    'candidates.get': { docs: `${ref}/getcandidate`, notFound: 'null', path: '/company/{companyId}/position/{positionId}/candidate/{candidateId}', params: { ...inPosition, candidateId: pathStr }, result: candidate },
    'candidates.create': { docs: `${ref}/addcandidate`, method: 'POST', kind: 'write', path: '/company/{companyId}/position/{positionId}/candidates', params: { ...inPosition, stage_actions_enabled: { in: 'query', type: false, required: true, description: 'Always false: no stage action runs.' }, origin: { in: 'body', type: 'sourced', required: true, description: 'Always sourced: no email goes to the candidate.' }, name: bodyReq, email_address: bodyStr, phone_number: bodyStr, summary: bodyStr, cover_letter: bodyStr, tags: { in: 'body', type: ['string'] }, source: { in: 'body', type: 'string', description: 'A source label, such as LinkedIn.' } }, result: candidate },
    'notes.create': { docs: `${ref}/postcandidatenote`, method: 'POST', kind: 'write', path: '/company/{companyId}/position/{positionId}/candidate/{candidateId}/stream', params: { ...inPosition, candidateId: pathStr, body: bodyReq }, result: { _id: 'string', 'type?': 'string', 'timestamp?': 'string' } },
  },
});
