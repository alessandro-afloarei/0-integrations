import { defineProvider } from '../catalogue.js';
import { pathStr } from '../catalogue-helpers.js';
const meeting = { id: 'string', name: 'string', happenedAt: 'string', duration: 'number' } as const;
const meetingId = { meetingId: pathStr } as const;
const ref = 'https://doc.tldv.io/index.html';
export const tldv = defineProvider({
  id: 'tldv', name: 'tl;dv', docs: 'https://doc.tldv.io/index.html', categories: ['meetings'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'From Settings, Personal settings, API keys. It reads the meetings you can see whose organizer is on a Pro, Business or Enterprise plan (a meeting whose organizer is on the Free plan is not readable through the API), and it can import and upload meetings.' }],
  auth: [{ kind: 'key', send: { header: 'x-api-key' } }],
  http: { baseUrl: 'https://pasta.tldv.io/v1alpha1', headers: { 'user-agent': '0-integrations (https://www.npmjs.com/package/0-integrations)' } },
  errors: { detail: 'name' },
  identify: { request: { path: '/folders' } },
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'results', total: { pages: 'pages' } } },
  operations: {
    'meetings.list': { docs: ref, path: '/meetings', paging: 'page', records: 'results', params: { from: { in: 'query', type: 'string', description: 'Meetings from this date or date-time.' }, to: { in: 'query', type: 'string', description: 'Meetings up to this date or date-time.' }, limit: { in: 'query', type: 'integer', description: '50 by default, at most 100.' } }, result: { results: [meeting] } },
    'meetings.get': { docs: ref, path: '/meetings/{meetingId}', notFound: 'null', params: meetingId, result: meeting },
    'transcripts.get': { docs: ref, path: '/meetings/{meetingId}/transcript', notFound: 'null', params: meetingId, result: { id: 'string', meetingId: 'string', data: [{ speaker: 'string', text: 'string', startTime: 'number', endTime: 'number' }] } },
  },
});
