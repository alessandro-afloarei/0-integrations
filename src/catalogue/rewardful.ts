import { defineProvider } from '../catalogue.js';

/** Rewardful (REST API v1), reads only: the API Secret as the Basic user, a blank password; no read names the account,
 * so its sign-in checks the key on the campaigns list. Affiliates also carry PayPal and Wise emails, link and coupon
 * tokens and Stripe ids; referrals, and commissions' `sale`, their customer's name and email; none is declared. 45
 * requests per 30 seconds; a 429 carries RateLimit header fields. Terms: https://www.rewardful.com/terms */
const ref = 'https://developers.rewardful.com/rest-api';
const affiliate = { id: 'string', 'first_name?': 'string', 'last_name?': 'string', 'email?': 'string',
  'state?': 'string', 'created_at?': 'string', 'updated_at?': 'string', 'campaign?': { 'id?': 'string', 'name?': 'string' } } as const;
const limit = { in: 'query', type: 'integer', description: '25 by default, at most 100.' } as const;
const affiliateId = { in: 'query', type: 'string', description: "Only this affiliate's." } as const;

export const rewardful = defineProvider({
  id: 'rewardful', name: 'Rewardful', docs: `${ref}/overview`,
  categories: ['marketing'],
  fields: [{ name: 'apiSecret', title: 'API Secret', secret: true,
    help: "For your own Rewardful account: Rewardful offers no sign-in for an app that other Rewardful accounts use, and its API page says not to share the API Secret with third parties. Its terms bar developing \"applications that interact with the Rewardful Platform without our prior written consent\", while its developer pages invite your own application to call this API. The API Secret is on your Company Settings page. Rewardful says it grants full access to your account, and there is no narrower or read-only secret: besides reading your campaigns, affiliates (with their names, emails, PayPal and Wise emails and links), affiliate coupons (with their codes), referrals (with their customers' names and emails), sales, commissions and payouts, it creates and updates campaigns, affiliates and affiliate links, creates affiliate coupons, makes a one-time link that signs an affiliate in to their dashboard, turns referrals into leads, creates and updates sales (which commissions are calculated on), updates commissions (marking them paid) and deletes them for good, and marks payouts and all their commissions as paid." }],
  auth: [{ kind: 'key', send: { basic: ['{apiSecret}', ''] } }],
  http: { baseUrl: 'https://api.getrewardful.com/v1', retry: { defaultWaitMs: 30_000 } },
  identify: { request: { path: '/campaigns' } },
  // Lists are paged "unless noted otherwise", page numbers from 1; `next_page` "Will be null if there's no next page".
  paging: { pages: { kind: 'page', send: { query: 'page' }, list: 'data', more: 'pagination.next_page' } },
  // HMAC-SHA256 of the raw body with the endpoint's Signing Secret, lowercase hex; `event` is the event's own metadata.
  webhook: { kind: 'hmac', header: 'x-rewardful-signature', deliveryId: { body: ['event.id'] } },
  operations: {
    // The list page names its answer "An array of affiliate objects"; the campaign object page gives the record.
    'campaigns.list': { docs: `${ref}/campaigns/list-campaigns`, path: '/campaigns', paging: 'pages', records: 'data',
      result: { data: [{ id: 'string', 'name?': 'string', 'reward_type?': 'string', 'commission_percent?': 'number',
        'commission_amount_cents?': 'integer', 'commission_amount_currency?': 'string', 'created_at?': 'string', 'updated_at?': 'string' }] } },
    // It returns personal data: each affiliate's name and email, which the API Secret reads whole.
    'affiliates.list': { docs: `${ref}/affiliates/list`, path: '/affiliates', paging: 'pages', records: 'data',
      params: { campaign_id: { in: 'query', type: 'string', description: "Only this campaign's affiliates." },
        email: { in: 'query', type: 'string', description: 'The affiliate with this email: a list of one, or none.' }, limit },
      result: { data: [affiliate] } },
    // It returns personal data: the affiliate's name and email, which the API Secret reads whole.
    'affiliates.get': { docs: `${ref}/affiliates/retrieve`, path: '/affiliates/{id}', notFound: 'null',
      params: { id: { in: 'path', type: 'string', required: true } }, result: affiliate },
    // The page gives no attribute table: the keys are its example's. `affiliate` is nested on `expand=affiliate`.
    'referrals.list': { docs: `${ref}/referrals/list`, path: '/referrals', paging: 'pages', records: 'data',
      params: { affiliate_id: affiliateId,
        conversion_state: { in: 'query', type: 'string', description: 'visitor, lead or conversion; `conversion_state[]` for several.' },
        updated_since: { in: 'query', type: 'string', description: 'Updated after this ISO 8601 time.' },
        updated_until: { in: 'query', type: 'string', description: 'Updated before this ISO 8601 time.' }, limit },
      result: { data: [{ id: 'string', 'conversion_state?': 'string', 'visits?': 'integer', 'created_at?': 'string',
        'became_lead_at?': 'string', 'became_conversion_at?': 'string', 'expires_at?': 'string', 'affiliate?': { 'id?': 'string' } }] } },
    // Amounts are in cents.
    'commissions.list': { docs: `${ref}/commissions/list`, path: '/commissions', paging: 'pages', records: 'data',
      params: { affiliate_id: affiliateId, state: { in: 'query', type: 'string', enum: ['due', 'pending', 'paid', 'voided'] }, limit },
      result: { data: [{ id: 'string', 'amount?': 'integer', 'currency?': 'string', 'state?': 'string', 'due_at?': 'string',
        'paid_at?': 'string', 'voided_at?': 'string', 'created_at?': 'string' }] } },
    // Amounts are in cents; `affiliate` names only its id here (its contact is left out).
    'payouts.list': { docs: `${ref}/payouts/list-payouts`, path: '/payouts', paging: 'pages', records: 'data',
      params: { affiliate_id: affiliateId, state: { in: 'query', type: 'string', enum: ['pending', 'due', 'processing', 'paid'] } },
      result: { data: [{ id: 'string', 'amount?': 'integer', 'currency?': 'string', 'state?': 'string', 'paid_at?': 'string',
        'created_at?': 'string', 'updated_at?': 'string', 'affiliate?': { 'id?': 'string' } }] } },
  },
});
