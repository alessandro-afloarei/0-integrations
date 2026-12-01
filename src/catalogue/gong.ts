import { defineProvider } from '../catalogue.js';

/** Gong: a company's API key (Basic, the access key and its secret) on the company's own API host; its sign-in checks
 * the key on the users list, naming no account, so a connection has no account id. A list with no match answers 404.
 * 3 calls a second and 10,000 a day per company; a 429 carries `Retry-After`. Calls also carry their page `url` and the
 * web conference's `meetingUrl`; the entry declares neither. */
const call = { id: 'string', 'title?': 'string', 'scheduled?': 'string', 'started?': 'string', 'duration?': 'integer',
  'direction?': 'string', 'system?': 'string', 'workspaceId?': 'string' } as const;
const ref = 'https://help.gong.io/apidocs';

export const gong = defineProvider({
  id: 'gong', name: 'Gong', docs: 'https://help.gong.io/apidocs/introduction',
  categories: ['meetings'],
  fields: [{ name: 'host', title: 'API host',
    help: "Your company's Gong API host: Gong's API page in the Admin center shows your base URL for all API calls (a host such as company-17.api.gong.io). Copy its host exactly as that page shows it, without https://: the key and its secret go to the host typed here." },
  { name: 'accessKey', title: 'Access key',
    help: 'From the Admin center, Settings, API under Ecosystem, Get API key (tech admins, as their seat allows; any Gong plan). The key may be given an expiry and limited to trusted IP addresses: the app must call from one of them.' },
  { name: 'accessKeySecret', title: 'Access key secret', secret: true,
    help: "For your own Gong account: Gong's terms keep the service to your company's own use and benefit, and an app that other Gong customers install reaches their data with Gong's OAuth 2, which this connection does not offer. The key's secret, shown once. The key is the company's and is not limited by scope: it reads all your company's calls, transcripts, users, stats, settings, libraries and audit logs, and can add calls and recordings, upload CRM data, targets and digital interactions, remove the CRM integration and its data, change who can access calls and edit permission profiles, create, change and delete Gong meetings, add prospects to Engage flows, update tasks, run AI questions and briefs that spend Gong credits, and delete every call and email that references an email address or phone number." }],
  auth: [{ kind: 'key', send: { basic: ['{accessKey}', '{accessKeySecret}'] } }],
  http: { baseUrl: 'https://{host}', host: '*', retry: {} },
  identify: { request: { path: '/v2/users' } },
  paging: { query: { kind: 'cursor', next: 'records.cursor', send: { query: 'cursor' } },
    body: { kind: 'cursor', next: 'records.cursor', send: { body: 'cursor' } } },
  operations: {
    'calls.list': { docs: `${ref}/list-all-calls`, path: '/v2/calls', paging: 'query', records: 'calls',
      params: { fromDateTime: { in: 'query', type: 'string', required: true, description: 'Calls that started on or after this ISO 8601 date-time.' },
        toDateTime: { in: 'query', type: 'string', required: true, description: 'Calls that started before this ISO 8601 date-time.' },
        workspaceId: { in: 'query', type: 'string', description: 'One workspace; all of them by default.' } },
      result: { calls: [call] } },
    'calls.get': { docs: `${ref}/retrieve-data-for-a-specific-call`, path: '/v2/calls/{id}',
      params: { id: { in: 'path', type: 'string', required: true } }, result: { call } },
    // Transcripts are read by filter: the calls' ids, a date range, both, or neither (every call the key reads).
    'transcripts.list': { docs: `${ref}/retrieve-transcripts-of-calls`, method: 'POST', path: '/v2/calls/transcript', kind: 'read',
      paging: 'body', records: 'callTranscripts',
      params: { filter: { in: 'body', type: { 'fromDateTime?': 'string', 'toDateTime?': 'string', 'workspaceId?': 'string',
        'callIds?': ['string'] }, required: true, description: 'callIds cannot be sent with workspaceId.' } },
      result: { callTranscripts: [{ callId: 'string', 'transcript?': [{ 'speakerId?': 'string', 'topic?': 'string',
        'sentences?': [{ 'start?': 'integer', 'end?': 'integer', 'text?': 'string' }] }] }] } },
  },
});
