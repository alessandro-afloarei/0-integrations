# Braintree

Generated from [`src/catalogue/braintree.ts`](../../src/catalogue/braintree.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.paypal.com/braintree/graphql/guides/making_api_calls/>
- Import: `import { braintree } from '0-integrations/catalogue/braintree'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/graphql`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{publicKey}` and password `{privateKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Environment | the user | `payments.braintree-api.com` | `payments.braintree-api.com`, `payments.sandbox.braintree-api.com` | Production, or the sandbox for testing. |
| `publicKey` | Public key | the user |  |  | Your API key's public key: in the Control Panel of the environment chosen, the gear icon, then API, then API Keys. |
| `privateKey` | Private key | the user, secret |  |  | The same API key's private key (View in its Private Key column). The key acts with its user's role, which needs Download Vault Records with Masked Payment Data (customer searches), Manage Customers and Payment Methods (customer creates and updates), Download Transactions with Masked Payment Data (transaction searches) and Search Subscriptions (subscription searches). |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.search(…)`

GraphQL (`POST` to base) · [docs](<https://developer.paypal.com/braintree/graphql/reference/queries/customers>)

```graphql
query Customers($input: CustomerSearchInput!, $first: Int, $after: String) { customers(input: $input, first: $first, after: $after) { edges { node { id legacyId firstName lastName company email phoneNumber createdAt } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `input` | variables | `unknown` | yes | A CustomerSearchInput: id, company, createdAt, email, firstName, lastName or phoneNumber, each a search on its value (email: { is: "…" }). |
| `first` | variables | `integer` | no | The page size. |

Yields `{ node: { id: string; legacyId: string; firstName?: string; lastName?: string; company?: string; email?: string; phoneNumber?: string; createdAt?: string } }`.

Paged (`cursor`), read with `for await`.

### `api.customers.get(…)`

GraphQL (`POST` to base) · [docs](<https://developer.paypal.com/braintree/graphql/guides/customers/#search>)

```graphql
query Customer($id: ID!) { node(id: $id) { ... on Customer { id legacyId firstName lastName company email phoneNumber createdAt } } }
```

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | variables | `string` | yes |

Returns `{ data: { node?: { id: string; legacyId: string; firstName?: string; lastName?: string; company?: string; email?: string; phoneNumber?: string; createdAt?: string } } }` (or `null` on 404).

### `api.customers.create(…)`

GraphQL (`POST` to base) · [docs](<https://developer.paypal.com/braintree/graphql/guides/customers/#create>)

```graphql
mutation CreateCustomer($input: CreateCustomerInput!) { createCustomer(input: $input) { customer { id legacyId firstName lastName company email phoneNumber createdAt } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `input` | variables | `{ customer?: { firstName?: string; lastName?: string; company?: string; email?: string; phoneNumber?: string; website?: string } }` | yes | customer: its contact fields; {} makes a blank customer. |

Returns `{ data: { createCustomer?: { customer: { id: string; legacyId: string; firstName?: string; lastName?: string; company?: string; email?: string; phoneNumber?: string; createdAt?: string } } } }`.

### `api.customers.update(…)`

GraphQL (`POST` to base) · [docs](<https://developer.paypal.com/braintree/graphql/guides/customers/#update>)

```graphql
mutation UpdateCustomer($input: UpdateCustomerInput!) { updateCustomer(input: $input) { customer { id legacyId firstName lastName company email phoneNumber createdAt } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `input` | variables | `{ customerId: string; customer?: { firstName?: string; lastName?: string; company?: string; email?: string; phoneNumber?: string; website?: string } }` | yes | customerId: the customer to change; customer: the fields to change. |

Returns `{ data: { updateCustomer?: { customer: { id: string; legacyId: string; firstName?: string; lastName?: string; company?: string; email?: string; phoneNumber?: string; createdAt?: string } } } }`.

### `api.transactions.search(…)`

GraphQL (`POST` to base) · [docs](<https://developer.paypal.com/braintree/graphql/reference/queries/transactions>)

```graphql
query Transactions($input: TransactionSearchInput!, $first: Int, $after: String) { transactions(input: $input, first: $first, after: $after) { edges { node { id legacyId status amount { value currencyCode } orderId createdAt customer { id } } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `input` | variables | `unknown` | yes | A TransactionSearchInput: id, status, createdAt, amount, orderId, customer and more, each a search on its value. |
| `first` | variables | `integer` | no | The page size. |

Yields `{ node: { id: string; legacyId: string; status?: string; amount?: { value?: string; currencyCode?: string }; orderId?: string; createdAt?: string; customer?: { id: string } } }`.

Paged (`cursor`), read with `for await`.

### `api.transactions.get(…)`

GraphQL (`POST` to base) · [docs](<https://developer.paypal.com/braintree/graphql/guides/node_query/#fetching-transactions>)

```graphql
query Transaction($id: ID!) { node(id: $id) { ... on Transaction { id legacyId status amount { value currencyCode } orderId createdAt customer { id } } } }
```

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | variables | `string` | yes |

Returns `{ data: { node?: { id: string; legacyId: string; status?: string; amount?: { value?: string; currencyCode?: string }; orderId?: string; createdAt?: string; customer?: { id: string } } } }` (or `null` on 404).

### `api.subscriptions.search(…)`

GraphQL (`POST` to base) · [docs](<https://developer.paypal.com/braintree/graphql/reference/queries/recurring-billing-subscriptions>)

```graphql
query Subscriptions($input: RecurringBillingSubscriptionSearchInput!, $first: Int, $after: String) { recurringBillingSubscriptions(input: $input, first: $first, after: $after) { edges { node { id legacyId status price planId merchantAccountId currentBillingCycle daysPastDue } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `input` | variables | `unknown` | yes | A RecurringBillingSubscriptionSearchInput: id, planId, status, merchantAccountId, createdAt, nextBillingDate and more. |
| `first` | variables | `integer` | no | The page size. |

Yields `{ node: { id: string; legacyId: string; status: string; price: string; planId: string; merchantAccountId?: string; currentBillingCycle: integer; daysPastDue?: integer } }`.

Paged (`cursor`), read with `for await`.

### `api.subscriptions.get(…)`

GraphQL (`POST` to base) · [docs](<https://developer.paypal.com/braintree/graphql/reference/queries/node>)

```graphql
query Subscription($id: ID!) { node(id: $id) { ... on RecurringBillingSubscription { id legacyId status price planId merchantAccountId currentBillingCycle daysPastDue } } }
```

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | variables | `string` | yes |

Returns `{ data: { node?: { id: string; legacyId: string; status: string; price: string; planId: string; merchantAccountId?: string; currentBillingCycle: integer; daysPastDue?: integer } } }` (or `null` on 404).

### `api.plans.list(…)`

GraphQL (`POST` to base) · [docs](<https://developer.paypal.com/braintree/graphql/reference/queries/recurring-billing-subscription-plans>)

```graphql
query Plans { recurringBillingSubscriptionPlans { plans { id legacyId name description price { value currencyCode } billingFrequency createdAt updatedAt } } }
```

Returns `{ data: { recurringBillingSubscriptionPlans?: { plans?: { id: string; legacyId: string; name: string; description?: string; price: { value?: string; currencyCode?: string }; billingFrequency: integer; createdAt: string; updatedAt: string }[] } } }`.
