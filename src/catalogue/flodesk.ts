import { defineProvider } from '../catalogue.js';

/** Flodesk: OAuth 2 for a partner integration, whose client Flodesk issues once it accepts the partner's application,
 * then the personal API key for your own account (https://help.flodesk.com/en/articles/4477889). A key connection has
 * no account id. A workflow starts when a subscriber joins its segment (https://help.flodesk.com/en/articles/4404865),
 * so no write here adds one to a segment. 100 requests a minute, then a 429. No page states a webhook signature. */
const subscriber = { id: 'string', 'email?': 'string', 'status?': 'string', 'first_name?': 'string', 'last_name?': 'string',
  'source?': 'string', 'segments?': [{ 'id?': 'string', 'name?': 'string' }], 'created_at?': 'string' } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: '20 by default, at most 100.' } } as const;
const ref = 'https://developers.flodesk.com/#tag';

export const flodesk = defineProvider({
  id: 'flodesk', name: 'Flodesk', docs: 'https://developers.flodesk.com/#section/Authentication',
  categories: ['marketing'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://api.flodesk.com/oauth2/authorize', tokenUrl: 'https://api.flodesk.com/oauth2/token',
    clientAuth: 'basic', authorizeParams: { response_type: 'code' },
    help: 'Flodesk issues this app\'s client once it accepts the app as a partner integration. Approving gives the app full access to all API resources of your Flodesk account (its one scope, all).' },
  { kind: 'key', send: { basic: ['{apiKey}', ''] },
    fields: [{ name: 'apiKey', title: 'API key', secret: true,
      help: 'For your own Flodesk account: Flodesk requires OAuth 2 of a partner integration that other members authorize. Create it under My Account, Integrations, API keys, on a paid plan; it is shown once and grants full access to your Flodesk account.' }],
    identify: { request: { path: '/segments', query: { per_page: '1' } } } }],
  // No scope is sent, as in the page's authorize request. A refresh token is single use: a refresh returns a new one.
  scopes: { default: [] },
  // No revoke: its OAuth page documents none an app can call: https://developers.flodesk.com/#section/Authentication
  http: { baseUrl: 'https://api.flodesk.com/v1', bases: { oauth2: 'https://api.flodesk.com/oauth2' }, retry: { defaultWaitMs: 60_000 } },
  identify: { request: { path: '/userinfo', base: 'oauth2' }, id: 'id', name: ['full_name', 'email'] },
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'data' } },
  operations: {
    'segments.list': { docs: `${ref}/segment/operation/listSegments`, path: '/segments', paging: 'page', records: 'data', params: perPage,
      result: { data: [{ id: 'string', 'name?': 'string', 'segment_type?': 'string', 'total_active_subscribers?': 'integer',
        'color?': 'string', 'created_at?': 'string' }] } },
    'subscribers.list': { docs: `${ref}/subscriber/operation/listSubscribers`, path: '/subscribers', paging: 'page', records: 'data',
      params: { ...perPage, status: { in: 'query', type: 'string',
        enum: ['active', 'unsubscribed', 'unconfirmed', 'bounced', 'complained', 'cleaned', 'archived'] },
      segment_id: { in: 'query', type: 'string', description: 'Only subscribers added to this segment.' } },
      result: { data: [subscriber] } },
    'subscribers.get': { docs: `${ref}/subscriber/operation/retrieveSubscriber`, path: '/subscribers/{id_or_email}', notFound: 'null',
      params: { id_or_email: { in: 'path', type: 'string', required: true, description: 'The subscriber\'s id or email address.' } },
      result: subscriber },
    // Creates a subscriber, or updates the one with that id or email. It sends nothing: `double_optin` stays false
    // (true emails a request to confirm; a call that leaves it out relies on Flodesk's stated default of false, and
    // `true` cannot be passed), and no segment is added. It never subscribes again a person who unsubscribed: Flodesk
    // does so only for an opt-in timestamp newer than the one on file, and this write sends none
    // (https://help.flodesk.com/en/articles/11348673).
    'subscribers.create': { docs: `${ref}/subscriber/operation/createOrUpdateSubscriber`, method: 'POST', path: '/subscribers',
      kind: 'write', anyOf: [['email'], ['id']],
      params: { email: { in: 'body', type: 'string' }, id: { in: 'body', type: 'string' },
        first_name: { in: 'body', type: 'string' }, last_name: { in: 'body', type: 'string' },
        custom_fields: { in: 'body', type: 'unknown', description: 'Text values keyed by each custom field\'s key.' },
        double_optin: { in: 'body', type: false,
          description: 'Fixed to false: "Whether or not to require the subscriber to confirm subscription via email".' } },
      result: subscriber },
  },
});
