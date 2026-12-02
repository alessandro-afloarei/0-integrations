# Discord

Generated from [`src/catalogue/discord.ts`](../../src/catalogue/discord.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `discord`, imported from `0-integrations/catalogue/discord`
- Categories: chat
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.discord.com/developers/reference
- Base URL: `https://discord.com/api/v10`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `botToken` | Bot token | the person, secret |  |  |  |

```ts
import { discord } from '0-integrations/catalogue/discord';

// In integrations({ ... }):
entries: [discord],

// The person's form posts { secret: { botToken } } to https://app.example.com/api/integrations/connect/discord.
const api = await app.open(discord, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.

## Webhook

Ed25519: the `x-signature-ed25519` header is the hex signature of `{timestamp}{body}`, the secret the provider's public key.
The timestamp, in the `x-signature-timestamp` header, is checked for age.
A handshake where `path=type equals=1` holds is answered with the body's `type`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/discord` once `webhooks: { secrets: { discord: secret } }` holds the secret.
