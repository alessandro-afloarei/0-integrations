# Breakcold

Generated from [`src/catalogue/breakcold.ts`](../../src/catalogue/breakcold.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.breakcold.com/api/authentication>
- Id: `breakcold`, imported from `0-integrations/catalogue/breakcold`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- [Typed module `0-integrations/breakcold`](../modules/breakcold.md)
- Base URL: `https://rest.breakcold.com/api/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  |  |

## Operations

See the [typed module](../modules/breakcold.md) for its methods.

Use [the client](../modules/client.md) for raw requests with `api.json(path)`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `x-webhook-signature` header after `sha256=`.
The timestamp, in the `x-webhook-timestamp` header, is signed, its age not compared.
Each delivery is deduped on the body's `eventId`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/breakcold`.
