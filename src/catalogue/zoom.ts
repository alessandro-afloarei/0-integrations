import { bodyStr, defineProvider, pathInt, queryInt } from '../catalogue-helpers.js';
const meeting = { id: 'integer', 'topic?': 'string', 'start_time?': 'string', 'duration?': 'integer', 'timezone?': 'string', 'join_url?': 'string' } as const;
const listed = { ...meeting, 'uuid?': 'string', 'type?': 'integer' } as const;
const recorded = { uuid: 'string', 'id?': 'integer', 'topic?': 'string', 'start_time?': 'string', 'duration?': 'integer', 'recording_count?': 'integer' } as const;
const meetingFields = {
  topic: bodyStr,
  start_time: { in: 'body', type: 'string', description: 'yyyy-MM-ddTHH:mm:ssZ in GMT, or yyyy-MM-ddTHH:mm:ss in `timezone`.' },
  duration: { in: 'body', type: 'integer', description: 'Minutes, from 1 to 1440.' },
  timezone: { in: 'body', type: 'string', description: 'A Zoom time zone ID for `start_time`.' },
  settings: { in: 'body', type: { 'email_notification?': 'boolean' }, description: '`email_notification: false` sends no email to alternative hosts and users with scheduling privileges; true by default.' },
} as const;
const dates = { from: { in: 'query', type: 'string', description: 'yyyy-mm-dd.' }, to: { in: 'query', type: 'string', description: 'yyyy-mm-dd.' } } as const;
const ref = 'https://developers.zoom.us/docs/api/meetings/#tag';
const user = { userId: { in: 'path', type: 'string', required: true, description: '`me` for a user-managed OAuth 2 app; a user ID or email address for an admin-managed app or the Server-to-Server token.' } } as const;
export const zoom = defineProvider({
  id: 'zoom', name: 'Zoom', docs: 'https://developers.zoom.us/docs/integrations/oauth/', categories: ['meetings'],
  auth: [
    { kind: 'oauth2', authorizeUrl: 'https://zoom.us/oauth/authorize', tokenUrl: 'https://zoom.us/oauth/token', clientAuth: 'basicRaw', authorizeParams: { response_type: 'code' }, help: 'A Zoom account may require a Marketplace admin to pre-approve the app before you can authorize it.' },
    { kind: 'token', request: { url: 'https://zoom.us/oauth/token', body: { grant_type: 'account_credentials', account_id: '{accountId}' }, basic: ['{clientId}', '{clientSecret}'] },
      fields: [{ name: 'accountId', title: 'Account ID' }, { name: 'clientId', title: 'Client ID' }, { name: 'clientSecret', title: 'Client secret', secret: true }],
      identify: { id: '{connection.accountId}' } },
  ],
  scopes: { default: ['meeting:write:meeting', 'meeting:update:meeting', 'user:read:user'],
    sets: { read: ['meeting:read:list_meetings', 'meeting:read:meeting', 'cloud_recording:read:list_user_recordings'], delete: ['meeting:delete:meeting'] } },
  revoke: { url: 'https://zoom.us/oauth/revoke', token: ['access'] },
  http: { baseUrl: 'https://api.zoom.us/v2', retry: {} },
  identify: { request: { path: '/users/me' }, id: 'id', name: ['display_name', 'email'] },
  webhook: { kind: 'hmac', header: 'x-zm-signature', signed: 'v0:{timestamp}:{body}', prefix: 'v0=',
    challenge: { when: { path: 'event', equals: 'endpoint.url_validation' }, echo: 'payload.plainToken', hmac: 'encryptedToken' },
    deauthorize: { when: { path: 'event', equals: 'app_deauthorized' }, account: 'payload.user_id', at: 'payload.deauthorization_time' },
    timestamp: { header: 'x-zm-request-timestamp' },
    deliveryId: { body: ['payload.signature'] } },
  paging: { cursor: { kind: 'cursor', next: 'next_page_token', send: { query: 'next_page_token' } } },
  operations: {
    'meetings.list': { docs: `${ref}/meetings/GET/users/%7BuserId%7D/meetings`, path: '/users/{userId}/meetings', paging: 'cursor', records: 'meetings', params: { ...user, type: { in: 'query', type: 'string', enum: ['scheduled', 'live', 'upcoming', 'upcoming_meetings', 'previous_meetings'], description: 'scheduled by default.' }, ...dates, timezone: { in: 'query', type: 'string', description: 'The time zone of `from` and `to`.' }, page_size: queryInt }, result: { meetings: [listed] } },
    'meetings.get': { docs: `${ref}/meetings/GET/meetings/%7BmeetingId%7D`, path: '/meetings/{meetingId}', params: { meetingId: pathInt }, result: meeting },
    'recordings.list': { docs: 'https://developers.zoom.us/docs/api/meetings/', path: '/users/{userId}/recordings', paging: 'cursor', records: 'meetings', params: { ...user, from: { in: 'query', type: 'string', description: 'yyyy-mm-dd UTC; today by default; at most a month before `to`.' }, to: dates.to, page_size: queryInt }, result: { meetings: [recorded] } },
    'meetings.create': { docs: `${ref}/meetings/POST/users/%7BuserId%7D/meetings`, method: 'POST', path: '/users/{userId}/meetings', params: { ...user, ...meetingFields, type: { in: 'body', type: 'integer', description: '2, a scheduled meeting, by default.' } }, result: meeting },
    'meetings.update': { docs: `${ref}/meetings/PATCH/meetings/%7BmeetingId%7D`, method: 'PATCH', path: '/meetings/{meetingId}', params: { meetingId: pathInt, ...meetingFields } },
    'meetings.delete': { docs: `${ref}/meetings/DELETE/meetings/%7BmeetingId%7D`, method: 'DELETE', path: '/meetings/{meetingId}', notFound: 'null', params: { meetingId: pathInt, schedule_for_reminder: { in: 'query', type: 'boolean', description: '`true` emails the host and alternative hosts that the meeting was cancelled; `false` sends no email.' } } },
  },
});
