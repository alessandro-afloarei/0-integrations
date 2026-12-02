# Breakcold

Generated from [`src/catalogue/breakcold.ts`](../../src/catalogue/breakcold.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `breakcold`, imported from `0-integrations/catalogue/breakcold`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.breakcold.com/api/authentication
- Base URL: `https://rest.breakcold.com/api/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  |  |

```ts
import { breakcold } from '0-integrations/catalogue/breakcold';

// In integrations({ ... }):
entries: [breakcold],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/breakcold.
const api = await app.open(breakcold, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `x-webhook-signature` header after `sha256=`.
The timestamp, in the `x-webhook-timestamp` header, is signed, its age not compared.
Each delivery is deduped on `eventId`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/breakcold` once `webhooks: { secrets: { breakcold: secret } }` holds the secret.
