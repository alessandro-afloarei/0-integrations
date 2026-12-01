import { defineProvider } from '../catalogue.js';

/** FirstPromoter (API v2), reads only: a Bearer key and the account id in `ACCOUNT-ID`; no read names the account, so
 * its sign-in checks the key on campaigns. Promoters also carry a profile (phone, address, VAT ID, tax forms), a
 * password-setup URL and a payout method; referrals, commissions and payouts emails; none is declared. Pages from 1,
 * the last unstated; 400 a minute: https://docs.firstpromoter.com/api-reference-v2/api-admin/introduction */
const ref = 'https://docs.firstpromoter.com/api-reference-v2';
const promoter = { id: 'integer', 'email?': 'string', 'name?': 'string', 'is_confirmed?': 'boolean', 'joined_at?': 'string',
  'archived_at?': 'string' } as const;
const perPage = { in: 'query', type: 'integer', description: '25 by default for most lists.' } as const;
const promoterId = { in: 'query', type: 'integer', description: "Only this promoter's." } as const;

export const firstpromoter = defineProvider({
  id: 'firstpromoter', name: 'FirstPromoter', docs: `${ref}/api-admin/authentication`,
  categories: ['marketing'],
  fields: [{ name: 'accountId', title: 'Account ID',
    help: 'In your FirstPromoter dashboard, under Settings, Integrations, in the same API panel as your keys. It is sent with every request as the ACCOUNT-ID header.' },
  { name: 'apiKey', title: 'API key', secret: true,
    help: "From Settings, Integrations, Manage API Keys in your FirstPromoter dashboard (Add new Key). Choose the Read-only access level: it reads every resource but impersonation, API keys, SSO settings and the AI assistant (each promoter's profile with their phone, address, VAT ID and tax forms, each referral's email and name, and payout details included), and FirstPromoter refuses any request that is not GET or HEAD. A Full access key, the default, can also create, update, accept, reject, block, archive, restore and move promoters and assign their parents (adds and moves can send campaign emails), create, update, move, approve, disable, enable and delete referrals and import their Stripe sales, create, update, approve, deny, fulfil and delete commissions and generate payouts from them, mark payouts paid or unpaid and delete them, create, pay and delete payments batches, create and send emails to promoters, sign contract documents on a promoter's behalf, manage payout methods, invoices, rewards, products, assets, contracts and webhooks, create, update and delete campaigns, update promoter campaigns, create, update and archive Stripe promo codes, track leads, sales, refunds and cancellations, and sign promoters in to an embedded dashboard; a key with a team role does what that role allows. To receive webhooks, add an x-webhook-token header holding a secret of your own to the webhook in Settings, Integrations, Webhooks, and give the app the same secret." }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.firstpromoter.com/api/v2/company', headers: { 'account-id': '{accountId}' },
    retry: { defaultWaitMs: 60_000 } },
  errors: { detail: 'code' },
  identify: { request: { path: '/campaigns', query: { per_page: '1' } } },
  // "page Integer The page number to retrieve (default: 1)": no answer holds a next value or a total.
  paging: { pages: { kind: 'page', send: { query: 'page' } }, data: { kind: 'page', send: { query: 'page' }, list: 'data' } },
  // FirstPromoter leaves a webhook's custom headers to the person, so this header's name is this entry's choice: the
  // person adds it, with a secret of their own, to the webhook in Settings, Integrations, Webhooks ("Custom HTTP
  // headers to include on every request"). A true answer vouches for the sender only: the secret travels beside the
  // body and signs nothing. FirstPromoter also signs deliveries with each subscription's secret key, but no page says
  // in which header or how: https://docs.firstpromoter.com/webhooks-v2/overview
  // `X-Event-Id` is "Same value as `event_id` in the payload. Useful for logging and deduplication at the transport
  // layer.": https://docs.firstpromoter.com/webhooks-v2/payload
  webhook: { kind: 'token', header: 'x-webhook-token', deliveryId: { header: 'x-event-id' } },
  operations: {
    // The account's campaigns, from FirstPromoter's campaigns API description: 10 a page by default, at most 50.
    'campaigns.list': { docs: `${ref}/api-advanced/campaigns-api/openapi-v2-campaigns.json`, path: '/campaigns', paging: 'pages',
      params: { per_page: { in: 'query', type: 'integer', description: '10 by default, at most 50.' } },
      result: [{ id: 'integer', 'name?': 'string', 'is_private?': 'boolean', 'is_default?': 'boolean' }] },
    // It returns personal data: each promoter's name and email, which any key that reads promoters reads.
    'promoters.list': { docs: `${ref}/api-admin/promoters/get-available-promoters`, path: '/promoters', paging: 'data', records: 'data',
      params: { q: { in: 'query', type: 'string', description: 'Searches email, name or ref_id.' }, per_page: perPage },
      result: { data: [promoter] } },
    // It returns personal data: the promoter's name and email, which any key that reads promoters reads.
    'promoters.get': { docs: `${ref}/api-admin/promoters/get-promoter-details`, path: '/promoters/{id}', notFound: 'null',
      params: { id: { in: 'path', type: 'string', required: true, description: "The promoter's numeric id, or the value find_by names." },
        find_by: { in: 'query', type: 'string', enum: ['email', 'cust_id', 'ref_token', 'promo_code'],
          description: 'What id holds; a value not found answers 422 invalid_params, not null.' } },
      result: promoter },
    // A referral keeps its promoter's id under `promoter_campaign`.
    'referrals.list': { docs: `${ref}/api-admin/referrals/get-referrals`, path: '/referrals', paging: 'pages',
      params: { 'filters[type]': { in: 'query', type: 'string', enum: ['lead', 'customer'] },
        'filters[state]': { in: 'query', type: 'string',
          enum: ['subscribed', 'signup', 'active', 'cancelled', 'refunded', 'denied', 'pending', 'moved'] },
        'filters[promoter_id]': { in: 'query', type: 'string', description: "Only this promoter's." }, per_page: perPage },
      result: [{ id: 'integer', 'state?': 'string', 'entry_source?': 'string', 'created_at?': 'string', 'customer_since?': 'string',
        'is_expired?': 'boolean', 'promoter_campaign?': { 'id?': 'integer', 'campaign_id?': 'integer', 'promoter_id?': 'integer' } }] },
    // `unit` says what `amount` counts: cash, credits, points, free months or a discount.
    'commissions.list': { docs: `${ref}/api-admin/commissions/get-all-commissions`, path: '/commissions', paging: 'pages',
      params: { 'filters[status]': { in: 'query', type: 'string', enum: ['pending', 'approved', 'denied'] },
        'filters[promoter_id]': promoterId, per_page: perPage },
      result: [{ id: 'integer', 'status?': 'string', 'amount?': 'integer', 'unit?': 'string', 'is_paid?': 'boolean', 'created_at?': 'string',
        'promoter_campaign?': { 'id?': 'integer', 'promoter_id?': 'integer' }, 'referral?': { 'id?': 'integer' } }] },
    'payouts.list': { docs: `${ref}/api-admin/payouts/get-all-payouts`, path: '/payouts', paging: 'pages',
      params: { 'filters[status]': { in: 'query', type: 'string', enum: ['pending', 'completed', 'failed', 'processing', 'cancelled'] },
        'filters[promoter_id]': promoterId, per_page: perPage },
      result: [{ id: 'integer', 'status?': 'string', 'amount?': 'number', 'unit?': 'string', 'period_start?': 'string',
        'period_end?': 'string', 'paid_at?': 'string', 'promoter?': { 'id?': 'integer' } }] },
  },
});
