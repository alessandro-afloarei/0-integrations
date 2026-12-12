# Fireflies

Generated from [`src/catalogue/fireflies.ts`](../../src/catalogue/fireflies.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.fireflies.ai/fundamentals/authorization>
- Id: `fireflies`, imported from `0-integrations/catalogue/fireflies`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- [Typed module `0-integrations/fireflies`](../modules/fireflies.md)
- Base URL: `https://api.fireflies.ai/graphql`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  |  |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.user(…)`

GraphQL, `POST` to the base · [docs](<https://docs.fireflies.ai/graphql-api/query/user>)

```graphql
query FirefliesUser { user { user_id email name } }
```

Returns an object with `data` (an object with `user` (an object with `user_id` (a string), `email?` (a string), `name?` (a string))).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-hub-signature` header after `sha256=`.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/fireflies`.
