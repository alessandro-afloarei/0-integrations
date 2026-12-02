# Postscript

Generated from [`src/catalogue/postscript.ts`](../../src/catalogue/postscript.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `postscript`, imported from `0-integrations/catalogue/postscript`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.postscript.io/docs/api-authentication
- Base URL: `https://api.postscript.io/api/v2`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | Private API key | the person, secret |  |  | The shop's Private API Key, shown on the API page of the shop's Postscript account; a shop on any plan can connect it to this app, and its Public Key does not connect. Postscript offers no narrower key: with this app's partner key it reads the shop's subscribers, keywords, sent messages and message requests, adds subscribers (an opt-in keyword's reply then texts them), updates subscribers, unsubscribes and redacts them, sends custom events that can start the shop's flows, sends a text message to any subscriber and manages the shop's webhooks. |

```ts
import { postscript } from '0-integrations/catalogue/postscript';

// In integrations({ ... }):
entries: [postscript],
appKeys: { postscript: appKey },

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/postscript.
const api = await app.open(postscript, connectionId, owner);
const answer = await api?.subscribers.list();
```

## Operations

A key ending in `?` may be missing or null.

### `subscribers.list`

`GET /subscribers` · [docs](https://developers.postscript.io/reference/get-subscribers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subscription_type` | query | a string, one of `promotional`, `transactional`, `all` | no | Whether to fetch promotional subscribers, transactional subscribers or all subscribers (both transactional and promotional); promotional by default, which leaves out subscribers who are only transactional. |
| `email__eq` | query | a string | no | The email, exactly. |
| `phone_number__eq` | query | a string | no | The phone number, exactly. |
| `created_at__gte` | query | a string | no | Created at or after this date-time. |
| `updated_at__gte` | query | a string | no | Updated at or after this date-time. |
| `sort` | query | a string | no | `{field}__asc` or `{field}__desc`, over `created_at`, `updated_at`, `phone_number` or `shopify_customer_id`. |

Returns an object with `subscribers` (a list, each an object with `id` (a string), `email?` (a string), `phone_number?` (a string), `tags?` (a list, each a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`page`): a walk reads the records at `subscribers`.

### `subscribers.get`

`GET /subscribers/{id}` · [docs](https://developers.postscript.io/reference/get-subscriber)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | The subscriber's id, beginning with `s_`. |

Returns an object with `id` (a string), `email?` (a string), `phone_number?` (a string), `tags?` (a list, each a string), `created_at?` (a string), `updated_at?` (a string).
