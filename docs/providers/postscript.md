# Postscript

Generated from [`src/catalogue/postscript.ts`](../../src/catalogue/postscript.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.postscript.io/docs/api-authentication>
- Import: `import { postscript } from '0-integrations/catalogue/postscript'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.postscript.io/api/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `appKeys.postscript` holds the app key.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `x-postscript-shop-token` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | Private API key | the user, secret | The shop's Private API Key, shown on the API page of the shop's Postscript account; a shop on any plan can connect it to this app, and its Public Key does not connect. Postscript offers no narrower key: with this app's partner key it reads the shop's subscribers, keywords, sent messages and message requests, adds subscribers (an opt-in keyword's reply then texts them), updates subscribers, unsubscribes and redacts them, sends custom events that can start the shop's flows, sends a text message to any subscriber and manages the shop's webhooks. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.subscribers.list(…)`

`GET /subscribers` · [docs](<https://developers.postscript.io/reference/get-subscribers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subscription_type` | query | `string` (`promotional`, `transactional`, `all`) | no | Whether to fetch promotional subscribers, transactional subscribers or all subscribers (both transactional and promotional); promotional by default, which leaves out subscribers who are only transactional. |
| `email__eq` | query | `string` | no | The email, exactly. |
| `phone_number__eq` | query | `string` | no | The phone number, exactly. |
| `created_at__gte` | query | `string` | no | Created at or after this date-time. |
| `updated_at__gte` | query | `string` | no | Updated at or after this date-time. |
| `sort` | query | `string` | no | `{field}__asc` or `{field}__desc`, over `created_at`, `updated_at`, `phone_number` or `shopify_customer_id`. |

Yields `{ id: string; email?: string; phone_number?: string; tags?: string[]; created_at?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.subscribers.get(…)`

`GET /subscribers/{id}` · [docs](<https://developers.postscript.io/reference/get-subscriber>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes | The subscriber's id, beginning with `s_`. |

Returns `{ id: string; email?: string; phone_number?: string; tags?: string[]; created_at?: string; updated_at?: string }`.
