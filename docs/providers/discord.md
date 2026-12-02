# Discord

Generated from [`src/catalogue/discord.ts`](../../src/catalogue/discord.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.discord.com/developers/reference>
- Id: `discord`, imported from `0-integrations/catalogue/discord`
- Categories: chat
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://discord.com/api/v10`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters a key, sent on every call in the `authorization` header as `Bot {token}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `botToken` | Bot token | the person, secret |  |  |  |

## Operations

None declared: `api.json(path)` calls the provider.

## Webhook

Ed25519: the `x-signature-ed25519` header is the hex signature of `{timestamp}{body}`; the secret is the provider's public key in hex.
The timestamp, in the `x-signature-timestamp` header, is checked for age.
A handshake when the body's `type` is `1` is answered with the body's `type`.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/discord`.
