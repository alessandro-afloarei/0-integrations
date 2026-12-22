# Okta

Generated from [`src/catalogue/okta.ts`](../../src/catalogue/okta.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.okta.com/docs/guides/implement-oauth-for-okta/main/>
- Import: `import { okta } from '0-integrations/catalogue/okta'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{domain}/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.okta` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://{domain}/oauth2/v1/authorize`; the code is exchanged at `https://{domain}/oauth2/v1/token`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `domain` | Okta domain | the user | Your org's Okta domain, from the menu under your username in the Admin Console: example.okta.com, example.oktapreview.com or example.okta-emea.com. |

Before consenting, the user reads: “It needs an Okta admin role: it reads the users your role lets you see, their profiles (addresses and phone numbers included) and credentials, and the groups with their members.”

- Redirect URI: `<baseUrl>/callback/okta`.
- Scopes: `okta.users.read`, `okta.groups.read`, `offline_access`.
- Refresh: `https://{domain}/oauth2/v1/token`.
- Revoke: RFC 7009 at `https://{domain}/oauth2/v1/revoke`, sending refresh token, else access token.

### Key

Use `signInWith(okta, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call in the `authorization` header as `SSWS {token}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `domain` | Okta domain | the user | Your org's Okta domain, from the menu under your username in the Admin Console: example.okta.com, example.oktapreview.com or example.okta-emea.com. |
| `apiToken` | API token | the user, secret | An Okta API token. It acts with the privileges of the admin who created it, and expires after 30 days unused. Okta recommends OAuth 2.0 instead. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.users.list(…)`

`GET /users` · [docs](<https://developer.okta.com/docs/api/openapi/okta-management/management/tags/user/other/listusers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | The number of results in a page. |

Yields `{ id: string; status?: string; created?: string; lastUpdated?: string; profile?: { login?: string; email?: string; firstName?: string; lastName?: string } }`.

Paged (`linkHeader`), read with `for await`.

### `api.users.get(…)`

`GET /users/{id}` · [docs](<https://developer.okta.com/docs/api/openapi/okta-management/management/tags/user/other/getuser>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes | The user's id, login or login shortname. |

Returns `{ id: string; status?: string; created?: string; lastUpdated?: string; profile?: { login?: string; email?: string; firstName?: string; lastName?: string } }`.

### `api.groups.list(…)`

`GET /groups` · [docs](<https://developer.okta.com/docs/api/openapi/okta-management/management/tags/group/other/listgroups>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | The number of results in a page. |

Yields `{ id: string; type?: string; created?: string; lastUpdated?: string; profile?: { name?: string; description?: string } }`.

Paged (`linkHeader`), read with `for await`.

## Webhook

Header `authorization` matches the shared secret.
Deduped on body `eventId`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/okta`.
