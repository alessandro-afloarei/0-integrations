# PagerDuty

Generated from [`src/catalogue/pagerduty.ts`](../../src/catalogue/pagerduty.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `pagerduty`, imported from `0-integrations/catalogue/pagerduty`
- Categories: monitoring
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.pagerduty.com/developer/authentication
- Base URL: `https://api.pagerduty.com`

## Sign-in

### OAuth 2

The person consents at `https://identity.pagerduty.com/oauth/authorize`; the code is exchanged at `https://identity.pagerduty.com/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | For your own PagerDuty account: an account API token with full access (a read-only one cannot create or update incidents; only account admins make one) or a user API token. An app for other people connects with the OAuth 2 sign-in. |

- Scopes asked: `write`; each must be granted.
- Refresh: a grant with a refresh token is refreshed at `https://identity.pagerduty.com/oauth/token`.
- Revoke: none declared.

```ts
import { pagerduty } from '0-integrations/catalogue/pagerduty';

// In integrations({ ... }):
entries: [pagerduty],
oauth: { pagerduty: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/pagerduty; the person starts with a form posted to https://app.example.com/api/integrations/connect/pagerduty.
const api = await app.open(pagerduty, connectionId, owner);
const answer = await api?.incidents.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | For your own PagerDuty account: an account API token with full access (a read-only one cannot create or update incidents; only account admins make one) or a user API token. An app for other people connects with the OAuth 2 sign-in. |

```ts
import { pagerduty } from '0-integrations/catalogue/pagerduty';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(pagerduty, 'key')],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/pagerduty.
const api = await app.open(pagerduty, connectionId, owner);
const answer = await api?.incidents.list();
```

## Operations

A key ending in `?` may be missing or null.

### `incidents.list`

`GET /incidents` · [docs](https://docs.pagerduty.com/developer/api/reference/rest/incidents/list-incidents)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `service_ids[]` | query | a string | no |  |
| `limit` | query | an integer | no | Results per page, at most 100. |

Returns an object with `incidents` (a list, each an object with `id` (a string), `title?` (a string), `status?` (a string), `html_url?` (a string), `created_at?` (a string), `updated_at?` (a string), `service?` (an object with `id?` (a string))).

Paged (`offset`): a walk reads the records at `incidents`.

### `incidents.get`

`GET /incidents/{id}` · [docs](https://docs.pagerduty.com/developer/api/reference/rest/incidents/get-incident)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `incident` (an object with `id` (a string), `title?` (a string), `status?` (a string), `html_url?` (a string), `created_at?` (a string), `updated_at?` (a string), `service?` (an object with `id?` (a string))), or null when it is not found.

### `incidents.create`

`POST /incidents` · [docs](https://docs.pagerduty.com/developer/api/reference/rest/incidents/create-incident)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from` | header | a string | yes | The email address of a valid user associated with the account making the request. |
| `incident` | body | an object with `type` (a string), `title` (a string), `service` (an object with `id` (a string), `type` (a string)) | yes | `type` is `incident`, `service.type` is `service_reference`. |

Returns an object with `incident` (an object with `id` (a string), `title?` (a string), `status?` (a string), `html_url?` (a string), `created_at?` (a string), `updated_at?` (a string), `service?` (an object with `id?` (a string))).

### `incidents.update`

`PUT /incidents/{id}` · [docs](https://docs.pagerduty.com/developer/api/reference/rest/incidents/update-incident)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `from` | header | a string | yes | The email address of a valid user associated with the account making the request. |
| `incident` | body | an object with `type` (a string), `status?` (a string), `title?` (a string), `service?` (an object with `id` (a string), `type` (a string)) | yes | `type` is `incident` or `incident_reference`; `status` is `triggered`, `acknowledged` or `resolved`; `service.type` is `service_reference`. |

Returns an object with `incident` (an object with `id` (a string), `title?` (a string), `status?` (a string), `html_url?` (a string), `created_at?` (a string), `updated_at?` (a string), `service?` (an object with `id?` (a string))).

### `services.list`

`GET /services` · [docs](https://docs.pagerduty.com/developer/api/reference/rest/services/list-services)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Results per page, at most 100. |

Returns an object with `services` (a list, each an object with `id` (a string), `name?` (a string), `status?` (a string), `html_url?` (a string), `created_at?` (a string)).

Paged (`offset`): a walk reads the records at `services`.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-pagerduty-signature` header, any of its `v1` pieces.
Each delivery is deduped on `event.id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/pagerduty` once `webhooks: { secrets: { pagerduty: secret } }` holds the secret.
