import { defineProvider } from '../catalogue.js';

/** Cronofy: OAuth 2 (Individual Connect) in each of its six data centres; an app made in each data centre's developer
 * account works free in development, and Cronofy switches it to production once its billing details and redirect URIs
 * are sent to support: https://docs.cronofy.com/developers/faqs/application-management/verify-application/. Each user
 * who authorizes a production app is billed monthly: https://docs.cronofy.com/support/ */
const event = { event_uid: 'string', 'calendar_id?': 'string', 'summary?': 'string', 'start?': 'string', 'end?': 'string',
  'status?': 'string', 'event_id?': 'string', 'updated?': 'string' } as const;
const ref = 'https://docs.cronofy.com/api-reference';
// Each data centre pairs its API host, which serves the token, the revoke and the calls, with its site host, which
// serves the authorization: https://docs.cronofy.com/developers/temporal-grid/data-centers/
const appHosts = { 'api-au.cronofy.com': 'app-au.cronofy.com', 'api-ca.cronofy.com': 'app-ca.cronofy.com',
  'api-de.cronofy.com': 'app-de.cronofy.com', 'api-sg.cronofy.com': 'app-sg.cronofy.com', 'api-uk.cronofy.com': 'app-uk.cronofy.com',
  'api.cronofy.com': 'app.cronofy.com' } as const;

export const cronofy = defineProvider({
  id: 'cronofy', name: 'Cronofy', docs: `${ref}/authorization/individual-connect/request-authorization/`,
  categories: ['calendar'],
  fields: [{ name: 'apiHost', title: 'Data centre', choices: ['api-au.cronofy.com', 'api-ca.cronofy.com', 'api-de.cronofy.com',
    'api-sg.cronofy.com', 'api-uk.cronofy.com', 'api.cronofy.com'], default: 'api.cronofy.com',
    help: "The data centre of the app's Cronofy developer account, which the app sets: Australia api-au.cronofy.com, Canada api-ca.cronofy.com, Germany api-de.cronofy.com, Singapore api-sg.cronofy.com, United Kingdom api-uk.cronofy.com or United States api.cronofy.com. Cronofy's data centres operate as entirely separate instances, and developer accounts need to be created for each data centre an app uses: the app registers a client in each one and passes the client of the data centre set here.",
    hosts: { appHost: appHosts } }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{appHost}/oauth/authorize', tokenUrl: 'https://{apiHost}/oauth/token',
    authorizeParams: { response_type: 'code' },
    help: "Connects calendars through the Cronofy data centre the app uses: its six data centres operate as entirely separate instances, and no personally identifiable information flows between them. The app reads the events of every connected calendar, creates events and changes the events it created; whatever the app asks, Cronofy asks the calendar provider for full access to the calendar account." }],
  // A refresh token is advised: revoking either token ends the authorization and all its access tokens.
  revoke: { url: 'https://{apiHost}/oauth/token/revoke', token: ['refresh', 'access'] },
  scopes: { default: ['read_events', 'create_event'] },
  // 50 requests a second and 500 a minute, per application: a 429 states no wait, so the one-minute window is waited.
  // https://docs.cronofy.com/api-reference/fundamentals/error-codes/
  http: { baseUrl: 'https://{apiHost}', host: [...Object.keys(appHosts), ...Object.values(appHosts)], retry: { defaultWaitMs: 60_000 } },
  identify: { request: { path: '/v1/userinfo' }, id: 'sub', name: ['name', 'email'] },
  // Keyed by the app's client secret; one HMAC per active secret, comma-separated. Nothing is timestamped and a
  // delivery has no id, so a replay of the same bytes verifies.
  // https://docs.cronofy.com/api-reference/authorization/webhook-authentication/
  webhook: { kind: 'hmac', header: 'cronofy-hmac-sha256', encoding: 'base64', between: ',' },
  paging: { next: { kind: 'nextUrl', next: 'pages.next_page' } },
  operations: {
    // Superseded by userinfo, which nests calendars under each profile.
    'calendars.list': { docs: `${ref}/calendar-control/calendars/list-calendars/`, path: '/v1/calendars',
      result: { calendars: [{ calendar_id: 'string', 'calendar_name?': 'string', 'profile_id?': 'string', 'profile_name?': 'string',
        'provider_name?': 'string', 'calendar_readonly?': 'boolean', 'calendar_deleted?': 'boolean', 'calendar_primary?': 'boolean' }] } },
    'events.list': { docs: `${ref}/calendar-control/calendar-events/read-events/`, path: '/v1/events', paging: 'next', records: 'events',
      params: { tzid: { in: 'query', type: 'string', required: true, description: 'An IANA time zone, such as Europe/Paris.' },
        from: { in: 'query', type: 'string', description: 'The first day, within the last 42 days (the default).' },
        to: { in: 'query', type: 'string', description: 'The day after the last, at most 201 days ahead (the default).' },
        'calendar_ids[]': { in: 'query', type: 'string', description: 'One calendar; all of them when left out.' },
        include_managed: { in: 'query', type: 'boolean', description: 'Also the events the app manages (left out by default).' },
        only_managed: { in: 'query', type: 'boolean', description: 'Only the events the app manages.' },
        last_modified: { in: 'query', type: 'string', description: 'Only events changed in the calendar since this time.' },
        include_deleted: { in: 'query', type: 'boolean' } },
      result: { events: [event] }, since: { param: 'last_modified', field: 'updated' } },
    // Creates the event in the calendar; a later call with the same calendar and `event_id` updates it. No attendee is
    // offered: an invite emails them, and no parameter stops it. Answers 202 with no body.
    'events.create': { docs: `${ref}/calendar-control/calendar-events/upsert-event/`, method: 'POST',
      path: '/v1/calendars/{calendar_id}/events', kind: 'write',
      params: { calendar_id: { in: 'path', type: 'string', required: true, description: 'A calendar that is not read-only or deleted.' },
        event_id: { in: 'body', type: 'string', required: true, description: "The app's own id for the event." },
        summary: { in: 'body', type: 'string', required: true, description: 'Up to 1024 characters.' },
        start: { in: 'body', type: 'string', required: true, description: 'A time in UTC, or a date for an all-day event.' },
        end: { in: 'body', type: 'string', required: true, description: 'Exclusive: a time when start is a time, a date when it is a date.' },
        tzid: { in: 'body', type: 'string', required: true, description: "The event's IANA time zone." },
        description: { in: 'body', type: 'string', description: 'Plain text, up to 4096 characters; left out, kept on an update.' },
        location: { in: 'body', type: { description: 'string' } },
        transparency: { in: 'body', type: 'string', enum: ['opaque', 'transparent'] } } },
  },
});
