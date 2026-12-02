# Fireflies

Generated from [`src/catalogue/fireflies.ts`](../../src/catalogue/fireflies.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `fireflies`, imported from `0-integrations/catalogue/fireflies`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.fireflies.ai/fundamentals/authorization
- Base URL: `https://api.fireflies.ai/graphql`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  |  |

```ts
import { fireflies } from '0-integrations/catalogue/fireflies';

// In integrations({ ... }):
entries: [fireflies],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/fireflies.
const api = await app.open(fireflies, connectionId, owner);
const answer = await api?.user();
```

## Operations

A key ending in `?` may be missing or null.

### `user`

GraphQL, `POST` to the base · [docs](https://docs.fireflies.ai/graphql-api/query/user)

```graphql
query FirefliesUser { user { user_id email name } }
```

Returns an object with `data` (an object with `user` (an object with `user_id` (a string), `email?` (a string), `name?` (a string))).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-hub-signature` header after `sha256=`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/fireflies` once `webhooks: { secrets: { fireflies: secret } }` holds the secret.
