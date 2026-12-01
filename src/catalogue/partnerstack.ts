import { defineProvider } from '../catalogue.js';

/** PartnerStack (Vendor API v2), reads only: the vendor's key pair as Basic; no read names the company, so its sign-in
 * checks the keys on one group. Partnerships also carry an address and a manager; customers their name, email and a
 * signed photo URL; rewards emails; none is declared. Payouts: the Partner API's alone. 4000 requests a minute per IP,
 * then an address may be blocked for a time no page states: no retry. https://partnerstack.com/legal/saas-agreement */
const ref = 'https://docs.partnerstack.com/reference';
const partnership = { key: 'string', 'partner_key?': 'string', 'first_name?': 'string', 'last_name?': 'string', 'email?': 'string',
  'approved_status?': 'string', 'created_at?': 'integer', 'updated_at?': 'integer' } as const;
const limit = { in: 'query', type: 'integer', description: '1 to 250, 10 by default.' } as const;
const partnershipKey = { in: 'query', type: 'string', description: "Only this partnership's." } as const;

export const partnerstack = defineProvider({
  id: 'partnerstack', name: 'PartnerStack', docs: 'https://docs.partnerstack.com/reference/auth',
  categories: ['marketing'],
  fields: [{ name: 'publicKey', title: 'Public key',
    help: 'Under Settings, Integrations, PartnerStack API Keys in your Vendor dashboard. Production keys reach your live program; customers created with test keys are marked as test.' },
  { name: 'secretKey', title: 'Secret key', secret: true,
    help: "For your own PartnerStack account: PartnerStack's agreement has you not permit access to its platform to anyone else, and PartnerStack publishes no sign-in for an app other vendors use (its reference names OAuth 2 scopes, but no page gives the flow). The secret key beside your public key. PartnerStack says the keys can perform many actions in your instance, and offers no read-only key: besides reading your groups, partnerships (with each partner's name, email and address), partner teams (with their members), customers (with their names and emails), rewards, transactions, deals, leads, applications and reports, they create, update and archive partnerships, invite or add partner team members, create, update and delete customers, create rewards, create and delete transactions, record and archive actions (archiving their rewards), create, update, convert and archive deals and leads and assign partnerships to deals, create and decide partner applications, manage products, product books, tiers and webhooks, and export reports." }],
  auth: [{ kind: 'key', send: { basic: ['{publicKey}', '{secretKey}'] } }],
  http: { baseUrl: 'https://api.partnerstack.com/api' },
  identify: { request: { path: '/v2/groups', query: { limit: '1' } } },
  // "starting_after takes in an item key and the subsequent call will return the following items in the list".
  paging: { after: { kind: 'last', next: 'key', send: { query: 'starting_after' }, list: 'data.items', more: 'data.has_more' } },
  operations: {
    // Groups segment the program's partners; times are epoch milliseconds.
    'groups.list': { docs: `${ref}/get_v2-groups`, path: '/v2/groups', paging: 'after', records: 'data.items', params: { limit },
      result: { data: { items: [{ key: 'string', 'name?': 'string', 'slug?': 'string', 'default?': 'boolean', 'archived?': 'boolean',
        'created_at?': 'integer', 'updated_at?': 'integer' }] } } },
    // It returns personal data: each partner's name and email, which the vendor's keys read whole.
    'partnerships.list': { docs: `${ref}/get_v2-partnerships-2`, path: '/v2/partnerships', paging: 'after', records: 'data.items',
      params: { email: { in: 'query', type: 'string', description: 'The partnership of the partner with this email.' },
        group: { in: 'query', type: 'string', description: "A group's name, with spaces and special characters removed." },
        approved_status: { in: 'query', type: 'string', enum: ['approved', 'pending', 'declined'] },
        include_archived: { in: 'query', type: 'boolean' }, limit },
      result: { data: { items: [partnership] } } },
    // It returns personal data: the partner's name and email, which the vendor's keys read whole.
    'partnerships.get': { docs: `${ref}/get_v2-partnerships-unique-identifier`, path: '/v2/partnerships/{unique_identifier}',
      notFound: 'null',
      params: { unique_identifier: { in: 'path', type: 'string', required: true,
        description: "The partner's partner_key, the partnership's key, or the partner's email." } },
      result: { data: partnership } },
    // A referral program's customers: the people a partner referred, here by their keys alone.
    'customers.list': { docs: `${ref}/get_v2-customers-2`, path: '/v2/customers', paging: 'after', records: 'data.items',
      params: { partner_key: { in: 'query', type: 'string', description: "Only this partner's (or give partnership_key)." },
        partnership_key: partnershipKey,
        group: { in: 'query', type: 'string', description: "A group's name, with spaces and special characters removed." }, limit },
      result: { data: { items: [{ key: 'string', 'partner_key?': 'string', 'partnership_key?': 'string', 'source_type?': 'string',
        'test?': 'boolean', 'created_at?': 'integer', 'updated_at?': 'integer' }] } } },
    // Amounts are in US cents; `reward_status` is hold, pending, approved, declined or paid.
    'rewards.list': { docs: `${ref}/get_v2-rewards-2`, path: '/v2/rewards', paging: 'after', records: 'data.items',
      params: { partnership_key: partnershipKey,
        customer_key: { in: 'query', type: 'string', description: "Only this customer's: PartnerStack's own key (cus_…)." },
        group_key: { in: 'query', type: 'string', description: "Only this group's." },
        status: { in: 'query', type: 'string', description: 'hold, pending, approved, declined or paid.' }, limit },
      result: { data: { items: [{ key: 'string', 'amount?': 'integer', 'currency?': 'string', 'reward_status?': 'string',
        'created_at?': 'integer', 'updated_at?': 'integer', 'customer?': { 'key?': 'string' }, 'partnership?': { 'key?': 'string' } }] } } },
  },
});
