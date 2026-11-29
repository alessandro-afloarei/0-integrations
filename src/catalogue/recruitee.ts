import { defineProvider } from '../catalogue.js';

/** Recruitee: a personal API token as Bearer, acting in its user's name with that user's role in one company, whose
 * id is in every path. The token also reads jobs' salaries and candidates' CVs, cover letters and answers; the entry
 * declares none. 1000 requests a minute per token; a 429 states no wait (linked from the API changes help article):
 * https://www.tellent.com/hubfs/API%20Changes_Rate%20Limiting.pdf */
const candidate = { id: 'integer', 'name?': 'string', 'emails?': ['string'], 'phones?': ['string'], 'source?': 'string',
  'is_hired?': 'boolean', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const offer = { id: 'integer', 'title?': 'string', 'status?': 'string', 'slug?': 'string', 'department_id?': 'integer',
  'pipeline_template_id?': 'integer', 'published_at?': 'string', 'closed_at?': 'string' } as const;
const ref = 'https://apidocs.recruitee.com/';
const docs = 'https://docs.recruitee.com/reference';

export const recruitee = defineProvider({
  id: 'recruitee', name: 'Recruitee', docs: `${docs}/getting-started`,
  categories: ['hr'],
  fields: [{ name: 'companyId', title: 'Company ID',
    help: 'Shown on the Personal API Tokens page (Settings > Apps and plugins); the company subdomain also works.' },
  { name: 'apiToken', title: 'Personal API token', secret: true,
    help: 'From Settings > Apps and plugins > Personal API Tokens, made while signed in to this company. It acts in your name with your role in the company; its access level cannot be narrowed.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.recruitee.com/c/{companyId}', minIntervalMs: 60, retry: { defaultWaitMs: 60_000 } },
  errors: { detail: 'error_code' },
  // A token is per user and per company, so the account is the admin in this company.
  identify: { request: { path: '/admin' }, id: '{admin.company_id}:{admin.id}', name: 'admin.email' },
  // A delivery's candidate carries its emails and phones; a disqualification carries its reason. Its body `id`
  // "Uniquely identifies the event. Subsequent delivery retries will have the same id":
  // https://docs.recruitee.com/docs/webhooks
  webhook: { kind: 'hmac', header: 'x-recruitee-signature', deliveryId: { body: ['id'] } },
  paging: { offset: { kind: 'offset', send: { query: 'offset' }, list: 'candidates' },
    offers: { kind: 'page', send: { query: 'page' }, list: 'offers' },
    placements: { kind: 'page', send: { query: 'page' }, list: 'placements' } },
  operations: {
    'offers.list': { docs: `${ref}#offer.web.offer-offer.web.offer-get`, path: '/offers', paging: 'offers', records: 'offers',
      params: { limit: { in: 'query', type: 'integer', description: '1000 by default.' } },
      result: { offers: [offer] } },
    'offers.get': { docs: `${docs}/offersid-get`, path: '/offers/{id}', notFound: 'null',
      params: { id: { in: 'path', type: 'string', required: true, description: 'The job\'s (or talent pool\'s) id.' } },
      result: { offer } },
    'candidates.list': { docs: `${ref}#candidate.web.candidate-candidate.web.candidate-get`, path: '/candidates',
      paging: 'offset', records: 'candidates',
      params: { offer_id: { in: 'query', type: 'string', description: 'Only the candidates of this job.' },
        query: { in: 'query', type: 'string', description: 'Searches the candidate\'s name or job.' },
        created_after: { in: 'query', type: 'string', description: 'Only the candidates created after this date.' },
        limit: { in: 'query', type: 'integer', description: '100 by default, 1000 at most.' } },
      result: { candidates: [candidate] } },
    'candidates.get': { docs: `${ref}#candidate.web.candidate-candidate.web.candidate-get-1`, path: '/candidates/{id}',
      notFound: 'null', params: { id: { in: 'path', type: 'integer', required: true } }, result: { candidate } },
    // Adds a candidate by hand, in no job: "the candidate will not receive the auto-confirmation email". `offers` is
    // left out: it places them in a job's first stage, whose stage actions may run. An account with GDPR AutoConsent
    // on mails its own candidates near expiry, not this call: "in 30 days we'll have to delete your personal data".
    'candidates.create': { docs: `${docs}/candidates-post`, method: 'POST', kind: 'write', path: '/candidates',
      params: { candidate: { in: 'body', required: true, type: { name: 'string', 'emails?': ['string'], 'phones?': ['string'],
        'links?': ['string'], 'cover_letter?': 'string', 'sources?': ['string'] },
      description: 'sources: source tags. The profile says the candidate was added by the token\'s user.' } },
      result: { candidate } },
    'placements.list': { docs: `${ref}#pipeline.web.placement-pipeline.web.placement-get-2`,
      path: '/offers/{offer_id}/stages/{stage_id}/placements', paging: 'placements', records: 'placements',
      params: { offer_id: { in: 'path', type: 'string', required: true, description: 'The job\'s id or slug.' },
        stage_id: { in: 'path', type: 'integer', required: true, description: 'A stage of the job\'s pipeline.' },
        limit: { in: 'query', type: 'integer', description: '20 by default, 1000 at most.' } },
      result: { placements: [{ id: 'integer', 'candidate_id?': 'integer', 'offer_id?': 'integer', 'stage_id?': 'integer',
        'hired_at?': 'string', 'created_at?': 'string', 'updated_at?': 'string' }] } },
    'stages.list': { docs: `${ref}#pipeline.web.pipelinetemplate-pipeline.web.pipelinetemplate-get-1`,
      path: '/pipeline_templates/{pipeline_template_id}',
      params: { pipeline_template_id: { in: 'path', type: 'integer', required: true, description: 'A job\'s pipeline_template_id.' } },
      result: { pipeline_template: { id: 'integer', 'title?': 'string', 'stages?': [{ id: 'integer', 'name?': 'string',
        'category?': 'string', 'group?': 'string', 'position?': 'integer' }] } } },
  },
});
