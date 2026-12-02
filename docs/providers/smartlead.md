# Smartlead

Generated from [`src/catalogue/smartlead.ts`](../../src/catalogue/smartlead.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `smartlead`, imported from `0-integrations/catalogue/smartlead`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://helpcenter.smartlead.ai/en/articles/68-how-to-get-started-with-the-smartlead-api
- Base URL: `https://server.smartlead.ai/api/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | An admin API key, under Settings, then API Key Management, then Admin API Keys; on the Pro plan and higher, made by the account owner or an admin. An admin key reaches the whole account and every client under it; for one agency client, use that client's client-level key. A key has no scopes: it manages campaigns, leads, email accounts, warmup, analytics and webhooks, and campaigns send email. |

```ts
import { smartlead } from '0-integrations/catalogue/smartlead';

// In integrations({ ... }):
entries: [smartlead],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/smartlead.
const api = await app.open(smartlead, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.

## Webhook

Standard Webhooks: the secret base64, after an optional `whsec_`.
Each delivery is deduped on the `webhook-id` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/smartlead` once `webhooks: { secrets: { smartlead: secret } }` holds the secret.
