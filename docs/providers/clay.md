# Clay

Generated from [`src/catalogue/clay.ts`](../../src/catalogue/clay.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `clay`, imported from `0-integrations/catalogue/clay`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.clay.com/public-api/authentication
- Base URL: `https://api.clay.com/public/v0`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Create it in Clay under API and CLI, then API keys. It acts as you in your workspace; searches count against the workspace's search limits. |

```ts
import { clay } from '0-integrations/catalogue/clay';

// In integrations({ ... }):
entries: [clay],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/clay.
const api = await app.open(clay, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-clay-signature` header after `sha256=`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/clay` once `webhooks: { secrets: { clay: secret } }` holds the secret.
