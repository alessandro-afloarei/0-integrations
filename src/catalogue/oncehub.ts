import { defineProvider } from '../catalogue.js';

/** OnceHub (Booking Calendars API v2): an API key in `API-Key`; no OAuth 2. Its API terms say "You may not sell, share,
 * or sublicense your credentials": https://www.oncehub.com/trustcenter/legal/api-terms-of-use. A connection has no
 * account id: its sign-in is the key check. A booking emails the guest a confirmation and, by default, a reminder:
 * https://help.oncehub.com/product/booking-calendars/notifications/booking-calendar-guest-notifications/ */
const booking = { id: 'string', 'subject?': 'string', 'status?': 'string', 'starting_time?': 'string', 'duration_minutes?': 'integer',
  'booking_calendar?': 'string', 'creation_time?': 'string', 'last_updated_time?': 'string' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: '10 by default, 1 to 100.' } } as const;
const ref = 'https://help.oncehub.com/developers/api/#tag';

export const oncehub = defineProvider({
  id: 'oncehub', name: 'OnceHub', docs: 'https://help.oncehub.com/developers/overview/authentication/',
  categories: ['calendar'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: "For your own OnceHub account: OnceHub's API terms bar sharing the key, so no app for other accounts connects this way. The API needs the Enterprise plan or a trial account. Make a key under the gear icon, Account Integrations, then APIs & Webhooks (shown once). The key reaches the whole account: besides what this connection reads and books, it can cancel, reassign and mark bookings as no-shows, ask guests to reschedule, make one-time booking links, add, change and delete users and contacts, change users' availability, read SMS notifications and manage webhooks. A booking emails the guest." }],
  auth: [{ kind: 'key', send: { header: 'api-key' } }],
  // 5 requests a second per account and 200 per 5 minutes per IP address; a 429 asks for a backoff, with no wait:
  // https://help.oncehub.com/developers/overview/rate-limits/
  http: { baseUrl: 'https://api.oncehub.com/v2', retry: {} },
  // https://help.oncehub.com/developers/overview/error-handling/
  errors: { detail: 'type' },
  identify: { request: { path: '/test' } },
  // HMAC-SHA256 hex of `t.body` with the endpoint's secret (webhooks made with v2); the page asks for a time check
  // and gives no window, so the library's 300 seconds hold:
  // https://help.oncehub.com/developers/webhooks/webhook-signatures/
  webhook: { kind: 'hmac', header: 'oncehub-signature', signed: '{timestamp}.{body}', part: 's', timestamp: { part: 't' },
    deliveryId: { body: ['id'] } },
  // The next page is `after` the last record's id: https://help.oncehub.com/developers/overview/pagination/
  paging: { after: { kind: 'last', next: 'id', send: { query: 'after' }, list: 'data', more: 'has_more' } },
  operations: {
    'bookingCalendars.list': { docs: `${ref}/booking-calendars/GET/booking-calendars`, path: '/booking-calendars', paging: 'after',
      records: 'data', params: { host: { in: 'query', type: 'string', description: 'A user or team id.' }, ...limit },
      result: { data: [{ id: 'string', 'name?': 'string', 'subject?': 'string', 'host?': 'string', 'published?': 'boolean',
        'duration_minutes?': 'number', 'url?': 'string' }] } },
    'bookings.list': { docs: `${ref}/bookings/GET/bookings`, path: '/bookings', paging: 'after', records: 'data',
      params: { status: { in: 'query', type: 'string', description: 'requested, scheduled, rescheduled, completed, canceled or no_show.' },
        booking_calendar: { in: 'query', type: 'string' }, 'starting_time.gt': { in: 'query', type: 'string' },
        'starting_time.lt': { in: 'query', type: 'string' }, 'last_updated_time.gt': { in: 'query', type: 'string' }, ...limit },
      result: { data: [booking] } },
    'bookings.get': { docs: `${ref}/bookings/GET/bookings/{id}`, path: '/bookings/{id}', notFound: 'null',
      params: { id: { in: 'path', type: 'string', required: true } }, result: booking },
    // Books the time slot on the booking calendar: OnceHub emails the guest a confirmation and, by default, a reminder
    // an hour before; no parameter stops them.
    'bookings.create': { docs: `${ref}/booking-calendars/POST/booking-calendars/{id}/schedule`, method: 'POST',
      path: '/booking-calendars/{id}/schedule', kind: 'write',
      params: { id: { in: 'path', type: 'string', required: true, description: 'The booking calendar.' },
        start_time: { in: 'body', type: 'string', required: true, description: 'An available time slot, in full ISO 8601.' },
        guest_time_zone: { in: 'body', type: 'string', required: true, description: "The guest's IANA time zone." },
        booking_form: { in: 'body', type: { name: 'string', email: 'string' }, required: true, description: "The guest's name and email." } },
      result: { id: 'string' } },
  },
});
