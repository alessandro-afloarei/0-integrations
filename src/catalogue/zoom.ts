import { defineProvider } from '../catalogue.js';
import { pathInt, queryInt } from '../catalogue-helpers.js';
// The OAuth 2 sign-in is a General app each person adds for their own Zoom account; identify names that person.
// The Server-to-Server token, second, is another principal: the account owner's, for the account ID typed.
// Zoom's revoke takes the access token: "`token` | Your `access_token`."
const meeting = { id: 'integer', 'topic?': 'string', 'start_time?': 'string', 'duration?': 'integer', 'timezone?': 'string', 'join_url?': 'string' } as const;
const listed = { ...meeting, 'uuid?': 'string', 'type?': 'integer' } as const;
const recorded = { uuid: 'string', 'id?': 'integer', 'topic?': 'string', 'start_time?': 'string', 'duration?': 'integer', 'recording_count?': 'integer' } as const;
const meetingFields = {
  topic: { in: 'body', type: 'string' },
  start_time: { in: 'body', type: 'string', description: 'yyyy-MM-ddTHH:mm:ssZ in GMT, or yyyy-MM-ddTHH:mm:ss in `timezone`.' },
  duration: { in: 'body', type: 'integer', description: 'Minutes, from 1 to 1440.' },
  timezone: { in: 'body', type: 'string', description: 'A Zoom time zone ID for `start_time`.' },
  settings: { in: 'body', type: { 'email_notification?': 'boolean' }, description: '`email_notification: false` sends no email to alternative hosts and users with scheduling privileges; true by default.' },
} as const;
const dates = { from: { in: 'query', type: 'string', description: 'yyyy-mm-dd.' }, to: { in: 'query', type: 'string', description: 'yyyy-mm-dd.' } } as const;
const ref = 'https://developers.zoom.us/docs/api/meetings/#tag';
// https://developers.zoom.us/docs/api/using-zoom-apis/: a user-level app must use `me`, a Server-to-Server app may not.
const user = { userId: { in: 'path', type: 'string', required: true, description: '`me` for a user-managed OAuth 2 app; a user ID or email address for an admin-managed app or the Server-to-Server token.' } } as const;
export const zoom = defineProvider({
  id: 'zoom', name: 'Zoom', docs: 'https://developers.zoom.us/docs/integrations/oauth/', categories: ['meetings'],
  auth: [
    // The entry cannot tell a user-managed app from an admin-managed one, which reaches the account's users: the
    // type is set on the app (https://developers.zoom.us/docs/build-flow/basic-info/app-mgmt/). Unpublished, only the
    // developer's account adds it (https://developers.zoom.us/docs/integrations/create/), or testers through an
    // authorization URL Zoom approves: https://developers.zoom.us/docs/distribute/app-submission/authorization-url-faq/
    { kind: 'oauth2', authorizeUrl: 'https://zoom.us/oauth/authorize', tokenUrl: 'https://zoom.us/oauth/token', clientAuth: 'basicRaw', authorizeParams: { response_type: 'code' }, help: 'A Zoom account may require a Marketplace admin to pre-approve the app before you can authorize it.' },
    // Server-to-Server OAuth: https://developers.zoom.us/docs/internal-apps/s2s-oauth/
    { kind: 'token', request: { url: 'https://zoom.us/oauth/token', body: { grant_type: 'account_credentials', account_id: '{accountId}' }, basic: ['{clientId}', '{clientSecret}'] },
      fields: [{ name: 'accountId', title: 'Account ID' }, { name: 'clientId', title: 'Client ID' }, { name: 'clientSecret', title: 'Client secret', secret: true }],
      identify: { id: '{connection.accountId}' } },
  ],
  // `delete`: the scope of `meetings.delete`.
  scopes: { default: ['meeting:write:meeting', 'meeting:update:meeting', 'user:read:user'],
    sets: { read: ['meeting:read:list_meetings', 'meeting:read:meeting', 'cloud_recording:read:list_user_recordings'], delete: ['meeting:delete:meeting'] } },
  revoke: { url: 'https://zoom.us/oauth/revoke', token: ['access'] },
  http: { baseUrl: 'https://api.zoom.us/v2', retry: {} },
  identify: { request: { path: '/users/me' }, id: 'id', name: ['display_name', 'email'] },
  // Every event notification, deauthorization included: https://developers.zoom.us/docs/api/webhooks/. The endpoint
  // validation answers `plainToken` and `encryptedToken`, "HMAC SHA-256" of it keyed with the secret token, in hex.
  webhook: { kind: 'hmac', header: 'x-zm-signature', signed: 'v0:{timestamp}:{body}', prefix: 'v0=',
    challenge: { when: { path: 'event', equals: 'endpoint.url_validation' }, echo: 'payload.plainToken', hmac: 'encryptedToken' },
    // "triggered every time a user uninstalls or deauthorizes your app", naming `user_id`, the id identify keeps:
    // https://developers.zoom.us/docs/api/marketplace/events/
    deauthorize: { when: { path: 'event', equals: 'app_deauthorized' }, account: 'payload.user_id', at: 'payload.deauthorization_time' },
    // Five minutes: https://developers.zoom.us/blueprints/transcripts-to-mcp/. No page says whether a retry (5, 20 and
    // 60 minutes later) keeps its first timestamp; if it does, the window refuses every retry.
    timestamp: { header: 'x-zm-request-timestamp' },
    // Only `app_deauthorized` names its instance (https://developers.zoom.us/docs/api/marketplace/events/): other
    // events have no delivery id, so they are not deduped and may reach the app more than once.
    deliveryId: { body: ['payload.signature'] } },
  paging: { cursor: { kind: 'cursor', next: 'next_page_token', send: { query: 'next_page_token' } } },
  // Creates and updates can email alternative hosts and schedulers (`settings.email_notification`). They share 100 a
  // day (UTC) per user (https://developers.zoom.us/docs/api/rate-limits/).
  operations: {
    'meetings.list': { docs: `${ref}/meetings/GET/users/%7BuserId%7D/meetings`, path: '/users/{userId}/meetings', paging: 'cursor', records: 'meetings', params: { ...user, type: { in: 'query', type: 'string', enum: ['scheduled', 'live', 'upcoming', 'upcoming_meetings', 'previous_meetings'], description: 'scheduled by default.' }, ...dates, timezone: { in: 'query', type: 'string', description: 'The time zone of `from` and `to`.' }, page_size: queryInt }, result: { meetings: [listed] } },
    'meetings.get': { docs: `${ref}/meetings/GET/meetings/%7BmeetingId%7D`, path: '/meetings/{meetingId}', params: { meetingId: pathInt }, result: meeting },
    'recordings.list': { docs: 'https://developers.zoom.us/docs/api/meetings/', path: '/users/{userId}/recordings', paging: 'cursor', records: 'meetings', params: { ...user, from: { in: 'query', type: 'string', description: 'yyyy-mm-dd UTC; today by default; at most a month before `to`.' }, to: dates.to, page_size: queryInt }, result: { meetings: [recorded] } },
    'meetings.create': { docs: `${ref}/meetings/POST/users/%7BuserId%7D/meetings`, method: 'POST', path: '/users/{userId}/meetings', params: { ...user, ...meetingFields, type: { in: 'body', type: 'integer', description: '2, a scheduled meeting, by default.' } }, result: meeting },
    'meetings.update': { docs: `${ref}/meetings/PATCH/meetings/%7BmeetingId%7D`, method: 'PATCH', path: '/meetings/{meetingId}', params: { meetingId: pathInt, ...meetingFields } },
    // A 404 is "Meeting does not exist", so a meeting gone already is done. Without `occurrence_id` a recurring
    // meeting's whole series goes.
    'meetings.delete': { docs: `${ref}/meetings/DELETE/meetings/%7BmeetingId%7D`, method: 'DELETE', path: '/meetings/{meetingId}', notFound: 'null', params: { meetingId: pathInt, schedule_for_reminder: { in: 'query', type: 'boolean', description: '`true` emails the host and alternative hosts that the meeting was cancelled; `false` sends no email.' } } },
  },
});
