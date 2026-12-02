# Sentry

Generated from [`src/catalogue/sentry.ts`](../../src/catalogue/sentry.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `sentry`, imported from `0-integrations/catalogue/sentry`
- Categories: monitoring
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.sentry.io/api/auth/
- Base URL: `https://{host}/api/0`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Sentry host | the person | `sentry.io` |  | sentry.io, your region's host (us.sentry.io or de.sentry.io), or the host name of your own Sentry, without https://, with its port if it is not 443 (sentry.example.com:8443). A server on plain HTTP (such as a self-hosted Sentry reached on its own port 9000 rather than through a load balancer that ends TLS), or one with a certificate that is not publicly trusted, cannot connect. |
| `authToken` | Auth token | the person, secret |  |  | A personal token (under User settings, then Personal Tokens) or an internal integration's token, with the org:read and event:write scopes: a personal token's scopes are chosen when it is made. |

```ts
import { sentry } from '0-integrations/catalogue/sentry';

// In integrations({ ... }):
entries: [sentry],

// The person's form posts { secret: { authToken }, values: { host } } to https://app.example.com/api/integrations/connect/sentry.
const api = await app.open(sentry, connectionId, owner);
const answer = await api?.issues.list({ organization_id_or_slug: … });
```

## Operations

A key ending in `?` may be missing or null.

### `issues.list`

`GET /organizations/{organization_id_or_slug}/issues/` · [docs](https://docs.sentry.io/api/events/list-an-organizations-issues/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id_or_slug` | path | a string | yes |  |
| `project` | query | a string | no |  |
| `query` | query | a string | no |  |
| `limit` | query | an integer | no |  |
| `cursor` | query | a string | no |  |

Returns a list, each an object with `id` (a string), `title?` (a string), `status?` (a string), `permalink?` (a string), `firstSeen?` (a string), `project?` (an object with `id?` (a string)).

### `issues.get`

`GET /organizations/{organization_id_or_slug}/issues/{issue_id}/` · [docs](https://docs.sentry.io/api/events/retrieve-an-issue/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id_or_slug` | path | a string | yes |  |
| `issue_id` | path | a string | yes |  |

Returns an object with `id` (a string), `title?` (a string), `status?` (a string), `permalink?` (a string), `firstSeen?` (a string), `project?` (an object with `id?` (a string)).

### `issues.update`

`PUT /organizations/{organization_id_or_slug}/issues/{issue_id}/` · [docs](https://docs.sentry.io/api/events/update-an-issue/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id_or_slug` | path | a string | yes |  |
| `issue_id` | path | a string | yes |  |
| `status` | body | a string, one of `resolved`, `unresolved`, `ignored`, `resolvedInNextRelease`, `muted` | no |  |

Returns the answer as the provider sends it: the entry declares no shape.

### `projects.list`

`GET /organizations/{organization_id_or_slug}/projects/` · [docs](https://docs.sentry.io/api/organizations/list-an-organizations-projects/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_id_or_slug` | path | a string | yes |  |
| `per_page` | query | an integer | no |  |
| `cursor` | query | a string | no |  |

Returns a list, each an object with `id` (a string), `slug?` (a string), `name?` (a string), `dateCreated?` (a string).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `sentry-hook-signature` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/sentry` once `webhooks: { secrets: { sentry: secret } }` holds the secret.
