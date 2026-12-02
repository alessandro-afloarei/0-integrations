# Braintree

Generated from [`src/catalogue/braintree.ts`](../../src/catalogue/braintree.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.paypal.com/braintree/graphql/guides/making_api_calls/>
- Id: `braintree`, imported from `0-integrations/catalogue/braintree`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/graphql`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call by HTTP Basic, user `{publicKey}` and password `{privateKey}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Environment | the person | `payments.braintree-api.com` | `payments.braintree-api.com`, `payments.sandbox.braintree-api.com` | Production, or the sandbox for testing. |
| `publicKey` | Public key | the person |  |  | Your API key's public key: in the Control Panel of the environment chosen, the gear icon, then API, then API Keys. |
| `privateKey` | Private key | the person, secret |  |  | The same API key's private key (View in its Private Key column). The key acts with its user's role, which needs Download Vault Records with Masked Payment Data (customer searches), Manage Customers and Payment Methods (customer creates and updates), Download Transactions with Masked Payment Data (transaction searches) and Search Subscriptions (subscription searches). |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.customers.search(…)`

GraphQL, `POST` to the base · [docs](<https://developer.paypal.com/braintree/graphql/reference/queries/customers>)

```graphql
query Customers($input: CustomerSearchInput!, $first: Int, $after: String) { customers(input: $input, first: $first, after: $after) { edges { node { id legacyId firstName lastName company email phoneNumber createdAt } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `input` | variables | any JSON value | yes | A CustomerSearchInput: id, company, createdAt, email, firstName, lastName or phoneNumber, each a search on its value (email: { is: "…" }). |
| `first` | variables | an integer | no | The page size. |

Yields each record: an object with `node` (an object with `id` (a string), `legacyId` (a string), `firstName?` (a string), `lastName?` (a string), `company?` (a string), `email?` (a string), `phoneNumber?` (a string), `createdAt?` (a string)).

Paged (`cursor`), read with `for await`.

### `api.customers.get(…)`

GraphQL, `POST` to the base · [docs](<https://developer.paypal.com/braintree/graphql/guides/customers/#search>)

```graphql
query Customer($id: ID!) { node(id: $id) { ... on Customer { id legacyId firstName lastName company email phoneNumber createdAt } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | a string | yes |  |

Returns an object with `data` (an object with `node?` (an object with `id` (a string), `legacyId` (a string), `firstName?` (a string), `lastName?` (a string), `company?` (a string), `email?` (a string), `phoneNumber?` (a string), `createdAt?` (a string))), or `null` when it is not found.

### `api.customers.create(…)`

GraphQL, `POST` to the base · [docs](<https://developer.paypal.com/braintree/graphql/guides/customers/#create>)

```graphql
mutation CreateCustomer($input: CreateCustomerInput!) { createCustomer(input: $input) { customer { id legacyId firstName lastName company email phoneNumber createdAt } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `input` | variables | an object with `customer?` (an object with `firstName?` (a string), `lastName?` (a string), `company?` (a string), `email?` (a string), `phoneNumber?` (a string), `website?` (a string)) | yes | customer: its contact fields; {} makes a blank customer. |

Returns an object with `data` (an object with `createCustomer?` (an object with `customer` (an object with `id` (a string), `legacyId` (a string), `firstName?` (a string), `lastName?` (a string), `company?` (a string), `email?` (a string), `phoneNumber?` (a string), `createdAt?` (a string)))).

### `api.customers.update(…)`

GraphQL, `POST` to the base · [docs](<https://developer.paypal.com/braintree/graphql/guides/customers/#update>)

```graphql
mutation UpdateCustomer($input: UpdateCustomerInput!) { updateCustomer(input: $input) { customer { id legacyId firstName lastName company email phoneNumber createdAt } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `input` | variables | an object with `customerId` (a string), `customer?` (an object with `firstName?` (a string), `lastName?` (a string), `company?` (a string), `email?` (a string), `phoneNumber?` (a string), `website?` (a string)) | yes | customerId: the customer to change; customer: the fields to change. |

Returns an object with `data` (an object with `updateCustomer?` (an object with `customer` (an object with `id` (a string), `legacyId` (a string), `firstName?` (a string), `lastName?` (a string), `company?` (a string), `email?` (a string), `phoneNumber?` (a string), `createdAt?` (a string)))).

### `api.transactions.search(…)`

GraphQL, `POST` to the base · [docs](<https://developer.paypal.com/braintree/graphql/reference/queries/transactions>)

```graphql
query Transactions($input: TransactionSearchInput!, $first: Int, $after: String) { transactions(input: $input, first: $first, after: $after) { edges { node { id legacyId status amount { value currencyCode } orderId createdAt customer { id } } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `input` | variables | any JSON value | yes | A TransactionSearchInput: id, status, createdAt, amount, orderId, customer and more, each a search on its value. |
| `first` | variables | an integer | no | The page size. |

Yields each record: an object with `node` (an object with `id` (a string), `legacyId` (a string), `status?` (a string), `amount?` (an object with `value?` (a string), `currencyCode?` (a string)), `orderId?` (a string), `createdAt?` (a string), `customer?` (an object with `id` (a string))).

Paged (`cursor`), read with `for await`.

### `api.transactions.get(…)`

GraphQL, `POST` to the base · [docs](<https://developer.paypal.com/braintree/graphql/guides/node_query/#fetching-transactions>)

```graphql
query Transaction($id: ID!) { node(id: $id) { ... on Transaction { id legacyId status amount { value currencyCode } orderId createdAt customer { id } } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | a string | yes |  |

Returns an object with `data` (an object with `node?` (an object with `id` (a string), `legacyId` (a string), `status?` (a string), `amount?` (an object with `value?` (a string), `currencyCode?` (a string)), `orderId?` (a string), `createdAt?` (a string), `customer?` (an object with `id` (a string)))), or `null` when it is not found.

### `api.subscriptions.search(…)`

GraphQL, `POST` to the base · [docs](<https://developer.paypal.com/braintree/graphql/reference/queries/recurring-billing-subscriptions>)

```graphql
query Subscriptions($input: RecurringBillingSubscriptionSearchInput!, $first: Int, $after: String) { recurringBillingSubscriptions(input: $input, first: $first, after: $after) { edges { node { id legacyId status price planId merchantAccountId currentBillingCycle daysPastDue } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `input` | variables | any JSON value | yes | A RecurringBillingSubscriptionSearchInput: id, planId, status, merchantAccountId, createdAt, nextBillingDate and more. |
| `first` | variables | an integer | no | The page size. |

Yields each record: an object with `node` (an object with `id` (a string), `legacyId` (a string), `status` (a string), `price` (a string), `planId` (a string), `merchantAccountId?` (a string), `currentBillingCycle` (an integer), `daysPastDue?` (an integer)).

Paged (`cursor`), read with `for await`.

### `api.subscriptions.get(…)`

GraphQL, `POST` to the base · [docs](<https://developer.paypal.com/braintree/graphql/reference/queries/node>)

```graphql
query Subscription($id: ID!) { node(id: $id) { ... on RecurringBillingSubscription { id legacyId status price planId merchantAccountId currentBillingCycle daysPastDue } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | a string | yes |  |

Returns an object with `data` (an object with `node?` (an object with `id` (a string), `legacyId` (a string), `status` (a string), `price` (a string), `planId` (a string), `merchantAccountId?` (a string), `currentBillingCycle` (an integer), `daysPastDue?` (an integer))), or `null` when it is not found.

### `api.plans.list(…)`

GraphQL, `POST` to the base · [docs](<https://developer.paypal.com/braintree/graphql/reference/queries/recurring-billing-subscription-plans>)

```graphql
query Plans { recurringBillingSubscriptionPlans { plans { id legacyId name description price { value currencyCode } billingFrequency createdAt updatedAt } } }
```

Returns an object with `data` (an object with `recurringBillingSubscriptionPlans?` (an object with `plans?` (a list, each an object with `id` (a string), `legacyId` (a string), `name` (a string), `description?` (a string), `price` (an object with `value?` (a string), `currencyCode?` (a string)), `billingFrequency` (an integer), `createdAt` (a string), `updatedAt` (a string)))).
