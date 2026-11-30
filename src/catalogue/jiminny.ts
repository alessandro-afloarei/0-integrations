import { defineProvider } from '../catalogue.js';

/** Jiminny: an organization's API key, Bearer; private conversations are left out of every read. 120 requests a minute
 * per organization, 30 for the activities list; a 429 asks to retry after a minute. Webhooks carry no signature, and
 * activities also carry participants, the organizer, a CRM link and media, none declared. Only admins and owners make
 * the key: https://help.jiminny.com/en/articles/9527212-what-is-the-jiminny-api */
const hosts = ['app.jiminny.com', 'app.jiminny.eu'] as const;
const activity = { id: 'string', type: 'string', status: 'string', 'title?': 'string', 'duration?': 'integer',
  'actualStartTime?': 'string', 'actualEndTime?': 'string', 'updatedAt?': 'string' } as const;
const activityId = { activityId: { in: 'query', type: 'string', required: true } } as const;
const ref = 'https://jiminny.github.io/customer-api-docs/';

export const jiminny = defineProvider({
  id: 'jiminny', name: 'Jiminny', docs: 'https://jiminny.github.io/customer-api-docs/swagger.yaml',
  categories: ['meetings'],
  fields: [{ name: 'apiHost', title: 'Region', choices: hosts, default: 'app.jiminny.com',
    help: 'Where your organization lives: app.jiminny.com for the US, app.jiminny.eu for the EU.' },
  { name: 'apiKey', title: 'API key', secret: true,
    help: 'From Settings, Organization Settings, Integrations, the API Key section (admins and owners only). The key belongs to the organization: it reads all its conversations but private ones, with their transcripts, summaries, action items, scorecards, comments and coaching feedback, its users, and its AI reports (which can include private conversations their creator could see), and it can upload activities and add or delete webhooks. Regenerating it stops the old key.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://{apiHost}/customer/api/v1', host: hosts, retry: { defaultWaitMs: 60_000 } },
  identify: { request: { path: '/me' }, id: 'id', name: 'name' },
  // Pages from 1; a page past the last answers the last again, so the walk stops at `maxPage`.
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'results', total: { pages: 'metadata.maxPage' } } },
  operations: {
    'activities.list': { docs: ref, path: '/getActivities', paging: 'page', records: 'results',
      anyOf: [['fromDate', 'toDate'], ['updatedFrom'], ['updatedTo']],
      params: { fromDate: { in: 'query', type: 'string', description: 'Activities after this UTC date-time, before toDate; a range of less than six months.' },
        toDate: { in: 'query', type: 'string', description: 'Activities until this UTC date-time, not in the future.' },
        updatedFrom: { in: 'query', type: 'string', description: 'Activities updated after this UTC date-time; a range of less than six months.' },
        updatedTo: { in: 'query', type: 'string', description: 'Activities updated until this UTC date-time; now by default.' },
        pageSize: { in: 'query', type: 'integer', description: '500 by default, from 1 to 500.' } },
      result: { results: [activity] } },
    'activities.get': { docs: ref, path: '/getActivity', notFound: 'null', params: activityId, result: activity },
    'transcriptions.get': { docs: ref, path: '/getTranscription', notFound: 'null', params: activityId,
      result: [{ 'startsAt?': 'number', 'endsAt?': 'number', 'transcript?': 'string', 'username?': 'string' }] },
  },
});
