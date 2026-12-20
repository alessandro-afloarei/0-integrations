# Discord

Generated from [`src/catalogue/discord.ts`](../../src/catalogue/discord.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.discord.com/developers/reference>
- Import: `import { discord } from '0-integrations/catalogue/discord'`
- Categories: chat
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://discord.com/api/v10`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.

## Sign-in

### Key

The user enters a key, sent on every call in the `authorization` header as `Bot {token}`; nothing to refresh or revoke.

| Field | Title | Entered by |
|---|---|---|
| `botToken` | Bot token | the user, secret |

## Operations

Use [the client](../modules/client.md) for raw requests via `api.json(path)`.

## Webhook

Ed25519: `x-signature-ed25519` is the hex signature of `{timestamp}{body}`; secret is the hex public key.
Timestamp in `x-signature-timestamp` (checked for age).
Handshake when the body's `type` is `1` echoes body `type`.

Webhook endpoint: `<baseUrl>/webhooks/discord`.
