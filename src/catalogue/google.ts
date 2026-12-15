import { defineProvider } from '../catalogue-helpers.js';
export const google = defineProvider({
  id: 'google', name: 'Google', docs: 'https://developers.google.com/identity/protocols/oauth2/web-server', categories: ['mail', 'calendar'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth', tokenUrl: 'https://oauth2.googleapis.com/token', authorizeParams: { response_type: 'code', access_type: 'offline', prompt: 'consent' }, help: "Google's consent screen lets you untick a permission: keep both Gmail and Calendar ticked, or the connection is refused." }],
  scopes: { default: ['https://www.googleapis.com/auth/gmail.readonly', 'https://www.googleapis.com/auth/calendar.readonly'], requireGranted: true },
  http: { baseUrl: 'https://gmail.googleapis.com/gmail/v1', bases: { calendar: 'https://www.googleapis.com/calendar/v3' }, headers: { accept: 'application/json' }, retry: {}, rateLimit: { defaultWaitMs: 60000, when: [{ status: 429 }, { status: 403, detail: 'rateLimitExceeded' }, { status: 403, detail: 'userRateLimitExceeded' }] } },
  errors: { detail: ['error.errors.0.reason', 'error.status'], rules: [{ when: { status: 403, detail: 'quotaExceeded' }, code: 'rate_limited' }] },
  identify: { request: { path: '/users/me/profile' }, id: 'emailAddress', name: 'emailAddress', lowercase: true },
  paging: { pageToken: { kind: 'cursor', next: 'nextPageToken', send: { query: 'pageToken' } } },
  webhook: { kind: 'token', header: 'x-goog-channel-token' },
});
