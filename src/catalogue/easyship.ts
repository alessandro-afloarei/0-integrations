import { defineProvider } from '../catalogue.js';

/** Easyship (Public API 2024-09): OAuth 2 for partner apps, whose client Easyship's representative issues, then the
 * account's own token, for its own use. Shipments also carry `origin_address`, `sender_address`, `return_address`,
 * `destination_address`, `shipping_documents`, `tracking_page_url` and `rates`: the entry declares none.
 * https://developers.easyship.com/reference/authentication.md */
const shipment = { easyship_shipment_id: 'string', 'shipment_state?': 'string', 'label_state?': 'string',
  'delivery_state?': 'string', 'pickup_state?': 'string', 'courier_service?': { 'id?': 'string', 'name?': 'string' },
  'created_at?': 'string', 'updated_at?': 'string' } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: '20 by default.' } } as const;
const ref = 'https://developers.easyship.com/reference';

export const easyship = defineProvider({
  id: 'easyship', name: 'Easyship', docs: 'https://developers.easyship.com/docs/how-to-authorize-easyship-user',
  categories: ['ecommerce'],
  fields: [{ name: 'apiToken', title: 'API access token', secret: true,
    help: 'For your own Easyship account: Easyship\'s terms bar sharing account access with a third party, and an app many accounts use connects with OAuth 2, the first way to connect, as a partner app. Create an API connection under APIs & Webhooks on API version 2024-09 and select only public.shipment:read and public.courier:read: read scopes reach only GET endpoints, which Easyship says do not create or modify data. Easyship controls some of a connection\'s scopes, so check what the token reaches under its access token. A write scope lets it create, modify or destroy data: public.label:write confirms shipments and generates labels charged to your account balance, public.pickup:write schedules and cancels pickups. A connection on version 2023-01 or older has scopes that each read and write. Use the production token (prod_): a sandbox token (sand_) cannot connect.' }],
  // The token request takes these five keys and no other ("additionalProperties": false), so no PKCE verifier; a JSON
  // body; "Refresh tokens are for one-time use only": https://developers.easyship.com/reference/oauth2_token-1.md
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.easyship.com/oauth2/authorize', tokenUrl: 'https://api.easyship.com/oauth2/token',
    json: true, pkce: false, authorizeParams: { response_type: 'code' },
    help: 'Easyship gives an app its OAuth client only through its representative, as a partner app with its own scopes. You may be asked to create an Easyship account. The app reads your shipments, with their sender, return and destination addresses and contacts, label documents and tracking page links, and your couriers; read scopes reach only GET endpoints, which Easyship says do not create or modify data.' },
  // An API connection's token, Bearer. The terms bar sharing "account access information to any third party" (5.2):
  // https://www.easyship.com/legal/terms-global
  { kind: 'key' }],
  scopes: { default: ['public.shipment:read', 'public.courier:read'] },
  // "Revoke an OAuth 2 Access Token using your Client Credentials": JSON, `grant_type` among its required keys:
  // https://developers.easyship.com/reference/oauth2_token_revoke-1.md
  revoke: { client: { url: 'https://api.easyship.com/oauth2/revoke', token: 'access', json: true,
    body: { token: '{token}', grant_type: 'client_credentials', client_id: '{clientId}', client_secret: '{clientSecret}' } } },
  // 60 requests a minute and 10 a second; past them a 429 "until the next time window begins", no wait stated:
  // https://developers.easyship.com/reference/rate-limit.md
  http: { baseUrl: 'https://public-api.easyship.com/2024-09', retry: { defaultWaitMs: 60000 } },
  errors: { detail: 'error.code' },
  identify: { request: { path: '/account' }, id: 'account.easyship_company_id', name: 'account.name' },
  // `meta.pagination.next` is the next page's number, null on the last.
  paging: { next: { kind: 'cursor', next: 'meta.pagination.next', send: { query: 'page' } } },
  operations: {
    'shipments.list': { docs: `${ref}/shipments_index`, path: '/shipments', paging: 'next', records: 'shipments',
      params: { shipment_state: { in: 'query', type: 'string', enum: ['created', 'cancelled'] },
        platform_order_number: { in: 'query', type: 'string' },
        created_at_from: { in: 'query', type: 'string', description: 'Created since this ISO 8601 date.' },
        created_at_to: { in: 'query', type: 'string', description: 'Created before this ISO 8601 date.' },
        updated_at_from: { in: 'query', type: 'string' }, updated_at_to: { in: 'query', type: 'string' }, ...perPage },
      result: { shipments: [shipment] } },
    'shipments.get': { docs: `${ref}/shipments_show`, path: '/shipments/{easyship_shipment_id}', notFound: 'null',
      params: { easyship_shipment_id: { in: 'path', type: 'string', required: true } }, result: { shipment } },
    'couriers.list': { docs: `${ref}/couriers_index`, path: '/couriers', paging: 'next', records: 'couriers', params: perPage,
      result: { couriers: [{ id: 'string', 'umbrella_name?': 'string', 'nickname?': 'string', 'state?': 'string',
        'easyship_courier?': 'boolean', 'created_at?': 'string' }] } },
  },
});
