# Sentry

Generated from [`src/catalogue/sentry.ts`](../../src/catalogue/sentry.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.sentry.io/api/auth/>
- Import: `import { sentry } from '0-integrations/catalogue/sentry'`
- Categories: monitoring
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/api/0`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Help |
|---|---|---|---|---|
| `host` | Sentry host | the user | `sentry.io` | sentry.io, your region's host (us.sentry.io or de.sentry.io), or the host name of your own Sentry, without https://, with its port if it is not 443 (sentry.example.com:8443). A server on plain HTTP (such as a self-hosted Sentry reached on its own port 9000 rather than through a load balancer that ends TLS), or one with a certificate that is not publicly trusted, cannot connect. |
| `authToken` | Auth token | the user, secret |  | A personal token (under User settings, then Personal Tokens) or an internal integration's token, with the org:read and event:write scopes: a personal token's scopes are chosen when it is made. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.issues.list(…)`

`GET /organizations/{organization_id_or_slug}/issues/` · [docs](<https://docs.sentry.io/api/events/list-an-organizations-issues/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `organization_id_or_slug` | path | `string` | yes |
| `project` | query | `string` | no |
| `query` | query | `string` | no |
| `limit` | query | `integer` | no |
| `cursor` | query | `string` | no |

Returns `{ id: string; title?: string; status?: string; permalink?: string; firstSeen?: string; project?: { id?: string } }[]`.

### `api.issues.get(…)`

`GET /organizations/{organization_id_or_slug}/issues/{issue_id}/` · [docs](<https://docs.sentry.io/api/events/retrieve-an-issue/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `organization_id_or_slug` | path | `string` | yes |
| `issue_id` | path | `string` | yes |

Returns `{ id: string; title?: string; status?: string; permalink?: string; firstSeen?: string; project?: { id?: string } }`.

### `api.issues.update(…)`

`PUT /organizations/{organization_id_or_slug}/issues/{issue_id}/` · [docs](<https://docs.sentry.io/api/events/update-an-issue/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `organization_id_or_slug` | path | `string` | yes |
| `issue_id` | path | `string` | yes |
| `status` | body | `string` (`resolved`, `unresolved`, `ignored`, `resolvedInNextRelease`, `muted`) | no |

Returns provider response as-is (or `null` when empty).

### `api.projects.list(…)`

`GET /organizations/{organization_id_or_slug}/projects/` · [docs](<https://docs.sentry.io/api/organizations/list-an-organizations-projects/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `organization_id_or_slug` | path | `string` | yes |
| `per_page` | query | `integer` | no |
| `cursor` | query | `string` | no |

Returns `{ id: string; slug?: string; name?: string; dateCreated?: string }[]`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `sentry-hook-signature`.

Webhook endpoint: `<baseUrl>/webhooks/sentry`.
