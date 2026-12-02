# Clay

Generated from [`src/catalogue/clay.ts`](../../src/catalogue/clay.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.clay.com/public-api/authentication>
- Id: `clay`, imported from `0-integrations/catalogue/clay`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.clay.com/public/v0`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters a key, sent on every call in the `clay-api-key` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Create it in Clay under API and CLI, then API keys. It acts as you in your workspace; searches count against the workspace's search limits. |

## Operations

None declared: `api.json(path)` calls the provider.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-clay-signature` header after `sha256=`.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/clay`.
