import { defineProvider } from '../catalogue.js';

/** Easyship (Public API 2024-09): OAuth 2 for partner apps, whose client Easyship's representative issues; the account
 * key is left out, since the terms bar sharing "account access information to any third party" (5.2,
 * https://www.easyship.com/legal/terms-global). Shipments also carry `origin_address`, `sender_address`,
 * `return_address`, `destination_address`, `shipping_documents`, `tracking_page_url` and `rates`: the entry declares
 * none. */
const shipment = { easyship_shipment_id: 'string', 'shipment_state?': 'string', 'label_state?': 'string',
  'delivery_state?': 'string', 'pickup_state?': 'string', 'courier_service?': { 'id?': 'string', 'name?': 'string' },
  'created_at?': 'string', 'updated_at?': 'string' } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: '20 by default.' } } as const;
const ref = 'https://developers.easyship.com/reference';

export const easyship = defineProvider({
  id: 'easyship', name: 'Easyship', docs: 'https://developers.easyship.com/docs/how-to-authorize-easyship-user',
  categories: ['ecommerce'],
  // The token request takes these five keys and no other ("additionalProperties": false), so no PKCE verifier; a JSON
  // body; "Refresh tokens are for one-time use only": https://developers.easyship.com/reference/oauth2_token-1.md
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.easyship.com/oauth2/authorize', tokenUrl: 'https://api.easyship.com/oauth2/token',
    json: true, pkce: false, authorizeParams: { response_type: 'code' },
    help: 'Easyship gives an app its OAuth client only through its representative, as a partner app with its own scopes. You may be asked to create an Easyship account. The app reads your shipments, with their sender, return and destination addresses and contacts, label documents and tracking page links, and your couriers; read scopes reach only GET endpoints, which Easyship says do not create or modify data.' }],
  scopes: { default: ['public.shipment:read', 'public.courier:read'] },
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
