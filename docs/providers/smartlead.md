# Smartlead

Generated from [`src/catalogue/smartlead.ts`](../../src/catalogue/smartlead.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://helpcenter.smartlead.ai/en/articles/68-how-to-get-started-with-the-smartlead-api>
- Import: `import { smartlead } from '0-integrations/catalogue/smartlead'`
- Categories: sales
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://server.smartlead.ai/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.

## Sign-in

### Key

The user enters a key, sent on every call in the query, `api_key`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | An admin API key, under Settings, then API Key Management, then Admin API Keys; on the Pro plan and higher, made by the account owner or an admin. An admin key reaches the whole account and every client under it; for one agency client, use that client's client-level key. A key has no scopes: it manages campaigns, leads, email accounts, warmup, analytics and webhooks, and campaigns send email. |

## Operations

Use [the client](../modules/client.md) for raw requests via `api.json(path)`.

## Webhook

Standard Webhooks: base64 secret (optional `whsec_` prefix).
Deduped on `webhook-id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/smartlead`.
