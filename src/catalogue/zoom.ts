import { defineProvider } from '../catalogue.js';
import { pathInt } from '../catalogue-helpers.js';
// The OAuth 2 sign-in is a General app that each person adds for their own Zoom account (user-managed): identify names
// that person. An admin-managed app is made the same way but reaches the account's users; the entry cannot tell the two
// apart (the type is set on the app in the Marketplace). Until Zoom reviews and publishes the app, only members of the
// developer's own account can add it. The Server-to-Server token, second, is the account owner's, for the account typed.
// Writes reach people: a meeting's create, update and delete can email its alternative hosts and the host's schedulers
// (`settings.email_notification`, `schedule_for_reminder`). A create and an update are each limited to 100 a day.
// The webhook covers every event notification, the deauthorization notice (`app_deauthorized`) included. Zoom asks no
// check of its timestamp and states no window; it signs no delivery id (`x-zm-request-id` is an unsigned header), so
// an app dedupes on its own. Zoom's endpoint validation (`endpoint.url_validation`) is answered by the app itself.
// Zoom's revoke takes the access token: "`token` | Your `access_token`."
const meeting = { id: 'integer', 'topic?': 'string', 'start_time?': 'string', 'duration?': 'integer', 'timezone?': 'string', 'join_url?': 'string' } as const;
const fields = {
  topic: { in: 'body', type: 'string' },
  start_time: { in: 'body', type: 'string', description: 'yyyy-MM-ddTHH:mm:ssZ in GMT, or yyyy-MM-ddTHH:mm:ss in `timezone`.' },
  duration: { in: 'body', type: 'integer', description: 'Minutes, from 1 to 1440.' },
  timezone: { in: 'body', type: 'string', description: 'A Zoom time zone ID for `start_time`.' },
  settings: { in: 'body', type: { 'email_notification?': 'boolean' }, description: '`email_notification: false` sends no email to alternative hosts and users with scheduling privileges; true by default.' },
} as const;
const ref = 'https://developers.zoom.us/docs/api/meetings/#tag/meetings';
export const zoom = defineProvider({
  id: 'zoom', name: 'Zoom', docs: 'https://developers.zoom.us/docs/integrations/oauth/', categories: ['meetings'],
  auth: [
    { kind: 'oauth2', authorizeUrl: 'https://zoom.us/oauth/authorize', tokenUrl: 'https://zoom.us/oauth/token', clientAuth: 'basicRaw', authorizeParams: { response_type: 'code' }, help: 'A Zoom account may require a Marketplace admin to pre-approve the app before you can authorize it.' },
    { kind: 'token', request: { url: 'https://zoom.us/oauth/token', body: { grant_type: 'account_credentials', account_id: '{accountId}' }, basic: ['{clientId}', '{clientSecret}'] },
      fields: [{ name: 'accountId', title: 'Account ID' }, { name: 'clientId', title: 'Client ID' }, { name: 'clientSecret', title: 'Client secret', secret: true }],
      identify: { id: '{connection.accountId}' } },
  ],
  scopes: { default: ['meeting:write:meeting', 'meeting:update:meeting', 'meeting:delete:meeting', 'user:read:user'] },
  revoke: { url: 'https://zoom.us/oauth/revoke', token: ['access'] },
  http: { baseUrl: 'https://api.zoom.us/v2', retry: {} },
  identify: { request: { path: '/users/me' }, id: 'id', name: ['display_name', 'email'] },
  webhook: { kind: 'hmac', header: 'x-zm-signature', signed: 'v0:{timestamp}:{body}', prefix: 'v0=', timestamp: { header: 'x-zm-request-timestamp', unchecked: true } },
  operations: {
    'meetings.create': { docs: `${ref}/POST/users/%7BuserId%7D/meetings`, method: 'POST', path: '/users/me/meetings', params: { ...fields, type: { in: 'body', type: 'integer', description: '2, a scheduled meeting, by default.' } }, result: meeting },
    'meetings.update': { docs: `${ref}/PATCH/meetings/%7BmeetingId%7D`, method: 'PATCH', path: '/meetings/{meetingId}', params: { meetingId: pathInt, ...fields } },
    'meetings.delete': { docs: `${ref}/DELETE/meetings/%7BmeetingId%7D`, method: 'DELETE', path: '/meetings/{meetingId}', params: { meetingId: pathInt, schedule_for_reminder: { in: 'query', type: 'boolean', description: 'false sends no email; true emails the host and alternative hosts about the cancellation.' } } },
  },
});
