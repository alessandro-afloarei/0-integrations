import { defineProvider } from '../catalogue.js';

/** Braintree's GraphQL API with an API key pair; every answer is a 200, an error in `errors` (the docs page). Braintree
 * Auth (OAuth) is in closed beta. The schema, linked from the reference:
 * https://raw.githubusercontent.com/braintree/graphql-api/refs/heads/master/schema.graphql
 * Webhooks are parsed by its SDKs only: https://developer.paypal.com/braintree/docs/guides/webhooks/parse */
const hosts = ['payments.braintree-api.com', 'payments.sandbox.braintree-api.com'] as const;
const fields = 'id legacyId firstName lastName company email phoneNumber createdAt';
const customer = { id: 'string', legacyId: 'string', 'firstName?': 'string', 'lastName?': 'string', 'company?': 'string',
  'email?': 'string', 'phoneNumber?': 'string', 'createdAt?': 'string' } as const;
const payment = 'id legacyId status amount { value currencyCode } orderId createdAt customer { id }';
const transaction = { id: 'string', legacyId: 'string', 'status?': 'string',
  'amount?': { 'value?': 'string', 'currencyCode?': 'string' }, 'orderId?': 'string', 'createdAt?': 'string',
  'customer?': { id: 'string' } } as const;
const billing = 'id legacyId status price planId merchantAccountId currentBillingCycle daysPastDue';
const subscription = { id: 'string', legacyId: 'string', status: 'string', price: 'string', planId: 'string',
  'merchantAccountId?': 'string', currentBillingCycle: 'integer', 'daysPastDue?': 'integer' } as const;
const plan = { id: 'string', legacyId: 'string', name: 'string', 'description?': 'string',
  price: { 'value?': 'string', 'currencyCode?': 'string' }, billingFrequency: 'integer', createdAt: 'string',
  updatedAt: 'string' } as const;
const contact = { 'firstName?': 'string', 'lastName?': 'string', 'company?': 'string', 'email?': 'string',
  'phoneNumber?': 'string', 'website?': 'string' } as const;
const guide = 'https://developer.paypal.com/braintree/graphql/guides';
const queries = 'https://developer.paypal.com/braintree/graphql/reference/queries';

export const braintree = defineProvider({
  id: 'braintree', name: 'Braintree', docs: `${guide}/making_api_calls/`,
  categories: ['finance'],
  fields: [{ name: 'apiHost', title: 'Environment', choices: hosts, default: 'payments.braintree-api.com',
    help: 'Production, or the sandbox for testing.' },
  // Each user has their own API keys, and the user's role decides what they reach:
  // https://developer.paypal.com/braintree/articles/control-panel/important-gateway-credentials
  // https://developer.paypal.com/braintree/articles/control-panel/users-roles/role-permissions
  { name: 'publicKey', title: 'Public key',
    help: 'Your API key\'s public key: in the Control Panel of the environment chosen, the gear icon, then API, then API Keys.' },
  { name: 'privateKey', title: 'Private key', secret: true,
    help: 'The same API key\'s private key (View in its Private Key column). The key acts with its user\'s role, which needs Download Vault Records with Masked Payment Data (customer searches), Manage Customers and Payment Methods (customer creates and updates), Download Transactions with Masked Payment Data (transaction searches) and Search Subscriptions (subscription searches).' }],
  auth: [{ kind: 'key', send: { basic: ['{publicKey}', '{privateKey}'] } }],
  // Every request names a Braintree-Version date (the guide's), and some calls take up to 60 seconds.
  http: { baseUrl: 'https://{apiHost}/graphql', host: hosts, timeoutMs: 60_000,
    headers: { 'braintree-version': '2019-01-01', 'content-type': 'application/json' } },
  errors: { detail: 'errors.0.extensions.errorClass', failed: { path: 'errors.0' }, rules: [
    { when: { detail: 'AUTHENTICATION' }, code: 'rejected' }, { when: { detail: 'NOT_FOUND' }, code: 'not_found' }] },
  identify: { request: { graphql: 'query Viewer { viewer { merchant { id companyName } } }' },
    id: 'data.viewer.merchant.id', name: 'data.viewer.merchant.companyName' },
  // The top-level searches the schema names in place of the deprecated `search` field.
  paging: {
    customers: { kind: 'cursor', next: 'data.customers.pageInfo.endCursor', more: 'data.customers.pageInfo.hasNextPage',
      send: { variables: 'after' } },
    transactions: { kind: 'cursor', next: 'data.transactions.pageInfo.endCursor',
      more: 'data.transactions.pageInfo.hasNextPage', send: { variables: 'after' } },
    subscriptions: { kind: 'cursor', next: 'data.recurringBillingSubscriptions.pageInfo.endCursor',
      more: 'data.recurringBillingSubscriptions.pageInfo.hasNextPage', send: { variables: 'after' } },
  },
  operations: {
    'customers.search': { docs: `${queries}/customers`, kind: 'read', paging: 'customers', records: 'data.customers.edges',
      graphql: `query Customers($input: CustomerSearchInput!, $first: Int, $after: String) { customers(input: $input, first: $first, after: $after) { edges { node { ${fields} } } pageInfo { hasNextPage endCursor } } }`,
      params: { input: { in: 'variables', type: 'unknown', required: true,
        description: 'A CustomerSearchInput: id, company, createdAt, email, firstName, lastName or phoneNumber, each a search on its value (email: { is: "…" }).' },
      first: { in: 'variables', type: 'integer', description: 'The page size.' } },
      result: { data: { customers: { edges: [{ node: customer }] } } } },
    'customers.get': { docs: `${guide}/customers/#search`, kind: 'read', notFound: 'null',
      graphql: `query Customer($id: ID!) { node(id: $id) { ... on Customer { ${fields} } } }`,
      params: { id: { in: 'variables', type: 'string', required: true } }, result: { data: { 'node?': customer } } },
    // Makes a customer from contact fields only; every input is optional.
    'customers.create': { docs: `${guide}/customers/#create`, kind: 'write',
      graphql: `mutation CreateCustomer($input: CreateCustomerInput!) { createCustomer(input: $input) { customer { ${fields} } } }`,
      params: { input: { in: 'variables', type: { 'customer?': contact }, required: true,
        description: 'customer: its contact fields; {} makes a blank customer.' } },
      result: { data: { 'createCustomer?': { customer } } } },
    // Changes a customer's contact fields: a field left out is not changed, and null clears it.
    'customers.update': { docs: `${guide}/customers/#update`, kind: 'write',
      graphql: `mutation UpdateCustomer($input: UpdateCustomerInput!) { updateCustomer(input: $input) { customer { ${fields} } } }`,
      params: { input: { in: 'variables', type: { customerId: 'string', 'customer?': contact }, required: true,
        description: 'customerId: the customer to change; customer: the fields to change.' } },
      result: { data: { 'updateCustomer?': { customer } } } },
    'transactions.search': { docs: `${queries}/transactions`, kind: 'read', paging: 'transactions',
      records: 'data.transactions.edges',
      graphql: `query Transactions($input: TransactionSearchInput!, $first: Int, $after: String) { transactions(input: $input, first: $first, after: $after) { edges { node { ${payment} } } pageInfo { hasNextPage endCursor } } }`,
      params: { input: { in: 'variables', type: 'unknown', required: true,
        description: 'A TransactionSearchInput: id, status, createdAt, amount, orderId, customer and more, each a search on its value.' },
      first: { in: 'variables', type: 'integer', description: 'The page size.' } },
      result: { data: { transactions: { edges: [{ node: transaction }] } } } },
    'transactions.get': { docs: `${guide}/node_query/#fetching-transactions`, kind: 'read',
      notFound: 'null',
      graphql: `query Transaction($id: ID!) { node(id: $id) { ... on Transaction { ${payment} } } }`,
      params: { id: { in: 'variables', type: 'string', required: true } }, result: { data: { 'node?': transaction } } },
    'subscriptions.search': { docs: `${queries}/recurring-billing-subscriptions`, kind: 'read', paging: 'subscriptions',
      records: 'data.recurringBillingSubscriptions.edges',
      graphql: `query Subscriptions($input: RecurringBillingSubscriptionSearchInput!, $first: Int, $after: String) { recurringBillingSubscriptions(input: $input, first: $first, after: $after) { edges { node { ${billing} } } pageInfo { hasNextPage endCursor } } }`,
      params: { input: { in: 'variables', type: 'unknown', required: true,
        description: 'A RecurringBillingSubscriptionSearchInput: id, planId, status, merchantAccountId, createdAt, nextBillingDate and more.' },
      first: { in: 'variables', type: 'integer', description: 'The page size.' } },
      result: { data: { recurringBillingSubscriptions: { edges: [{ node: subscription }] } } } },
    'subscriptions.get': { docs: `${queries}/node`, kind: 'read', notFound: 'null',
      graphql: `query Subscription($id: ID!) { node(id: $id) { ... on RecurringBillingSubscription { ${billing} } } }`,
      params: { id: { in: 'variables', type: 'string', required: true } }, result: { data: { 'node?': subscription } } },
    'plans.list': { docs: `${queries}/recurring-billing-subscription-plans`, kind: 'read',
      graphql: 'query Plans { recurringBillingSubscriptionPlans { plans { id legacyId name description price { value currencyCode } billingFrequency createdAt updatedAt } } }',
      result: { data: { 'recurringBillingSubscriptionPlans?': { 'plans?': [plan] } } } },
  },
});
