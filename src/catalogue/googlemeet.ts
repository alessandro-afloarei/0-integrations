import { defineProvider } from '../catalogue.js';

/** Google Meet's REST API on a person's grant, on Google's sign-in server as `google` signs in, with no revoke:
 * Google's "removes all OAuth 2.0 scopes previously granted to a project". `meetings.space.readonly` is Sensitive: it
 * asks Google's additional app verification. A recording's playback link (`exportUri`) is left out. Quotas count per
 * minute: https://developers.google.com/workspace/meet/api/guides/limits */
const ref = 'https://developers.google.com/workspace/meet/api/reference/rest/v2';
const record = { name: 'string', startTime: 'string', 'endTime?': 'string', 'expireTime?': 'string', 'space?': 'string' } as const;
const conferenceRecord = { in: 'path', type: 'string', required: true,
  description: 'The id after `conferenceRecords/` in a conference record\'s `name`.' } as const;

export const googlemeet = defineProvider({
  id: 'googlemeet', name: 'Google Meet', docs: 'https://developers.google.com/workspace/meet/api/guides/authenticate-authorize',
  categories: ['meetings'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth', tokenUrl: 'https://oauth2.googleapis.com/token',
    authorizeParams: { response_type: 'code', access_type: 'offline', prompt: 'consent' },
    help: 'Reads every Meet meeting space you can reach, its members and its conferences: who took part, transcripts with the words spoken, and the details of recordings and of Gemini\'s notes. It also gives the app your Google account\'s id and email address.' }],
  scopes: { default: ['openid', 'email', 'https://www.googleapis.com/auth/meetings.space.readonly'] },
  http: { baseUrl: 'https://meet.googleapis.com/v2', bases: { userinfo: 'https://openidconnect.googleapis.com/v1' },
    retry: { defaultWaitMs: 60_000 } },
  // `sub` is "unique among all Google Accounts and never reused"; the address may change:
  // https://developers.google.com/identity/openid-connect/openid-connect
  identify: { request: { base: 'userinfo', path: '/userinfo' }, id: 'sub', name: 'email' },
  paging: { pageToken: { kind: 'cursor', next: 'nextPageToken', send: { query: 'pageToken' } } },
  operations: {
    'conferenceRecords.list': { docs: `${ref}/conferenceRecords/list`, path: '/conferenceRecords', paging: 'pageToken',
      records: 'conferenceRecords', params: { pageSize: { in: 'query', type: 'integer', description: '25 by default, at most 100.' } }, result: { conferenceRecords: [record] } },
    'conferenceRecords.get': { docs: `${ref}/conferenceRecords/get`, path: '/conferenceRecords/{conferenceRecord}',
      params: { conferenceRecord }, result: record },
    'recordings.list': { docs: `${ref}/conferenceRecords.recordings/list`, path: '/conferenceRecords/{conferenceRecord}/recordings',
      paging: 'pageToken', records: 'recordings', params: { conferenceRecord, pageSize: { in: 'query', type: 'integer', description: '10 by default, at most 100.' } },
      result: { recordings: [{ name: 'string', 'state?': 'string', 'startTime?': 'string', 'endTime?': 'string',
        'driveDestination?': { 'file?': 'string' } }] } },
  },
});
