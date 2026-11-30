import { defineProvider } from '../catalogue.js';

/** tl;dv's API (alpha, v1alpha1): a person's key; its sign-in checks the key on the folders list, naming no account,
 * so a connection has no account id. A meetings walk stops at 10,000 results (narrow the dates). No rate limit is
 * stated, and webhooks carry no signature. Meetings also carry the organizer's and invitees' names and emails and a
 * phone number; the entry declares none of them. */
const meeting = { id: 'string', name: 'string', happenedAt: 'string', url: 'string', duration: 'number' } as const;
const meetingId = { meetingId: { in: 'path', type: 'string', required: true } } as const;
const ref = 'https://doc.tldv.io/index.html';

export const tldv = defineProvider({
  id: 'tldv', name: 'tl;dv', docs: 'https://doc.tldv.io/index.html',
  categories: ['meetings'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'For your own tl;dv account, from Settings, Personal settings, API keys. It reads the meetings you can see whose organizer is on a Pro, Business or Enterprise plan (a meeting a Free organizer recorded is not readable through the API), and it can import and upload meetings.' }],
  auth: [{ kind: 'key', send: { header: 'x-api-key' } }],
  // tl;dv asks each request to name its integration in `User-Agent`; this is the library's own.
  http: { baseUrl: 'https://pasta.tldv.io/v1alpha1',
    headers: { 'user-agent': '0-integrations (https://www.npmjs.com/package/0-integrations)' } },
  errors: { detail: 'name' },
  identify: { request: { path: '/folders' } },
  // Pages from 1; the answer counts its pages.
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'results', total: { pages: 'pages' } } },
  operations: {
    'meetings.list': { docs: ref, path: '/meetings', paging: 'page', records: 'results',
      params: { from: { in: 'query', type: 'string', description: 'Meetings from this date or date-time.' },
        to: { in: 'query', type: 'string', description: 'Meetings up to this date or date-time.' },
        limit: { in: 'query', type: 'integer', description: '50 by default, at most 100.' } },
      result: { results: [meeting] } },
    'meetings.get': { docs: ref, path: '/meetings/{meetingId}',
      notFound: 'null', params: meetingId, result: meeting },
    'transcripts.get': { docs: ref,
      path: '/meetings/{meetingId}/transcript', notFound: 'null', params: meetingId,
      result: { id: 'string', meetingId: 'string', data: [{ speaker: 'string', text: 'string', startTime: 'number', endTime: 'number' }] } },
  },
});
