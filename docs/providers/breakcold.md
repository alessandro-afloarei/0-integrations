# Breakcold

Generated from [`src/catalogue/breakcold.ts`](../../src/catalogue/breakcold.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.breakcold.com/api/authentication>
- Id: `breakcold`, imported from `0-integrations/catalogue/breakcold`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://rest.breakcold.com/api/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  |  |

## Operations

None declared: `api.json(path)` calls the provider.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `x-webhook-signature` header after `sha256=`.
The timestamp, in the `x-webhook-timestamp` header, is signed, its age not compared.
Each delivery is deduped on the body's `eventId`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/breakcold`.
