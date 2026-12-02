# Okta

Generated from [`src/catalogue/okta.ts`](../../src/catalogue/okta.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `okta`, imported from `0-integrations/catalogue/okta`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.okta.com/docs/guides/implement-oauth-for-okta/main/
- Base URL: `https://{domain}/api/v1`

## Sign-in

### OAuth 2

The person consents at `https://{domain}/oauth2/v1/authorize`; the code is exchanged at `https://{domain}/oauth2/v1/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `domain` | Okta domain | the person |  |  | Your org's Okta domain, from the menu under your username in the Admin Console: example.okta.com, example.oktapreview.com or example.okta-emea.com. |

Before consenting, the person reads: “It needs an Okta admin role: it reads the users your role lets you see, their profiles (addresses and phone numbers included) and credentials, and the groups with their members.”

- Scopes asked: `okta.users.read`, `okta.groups.read`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://{domain}/oauth2/v1/token`.
- Revoke: RFC 7009 at `https://{domain}/oauth2/v1/revoke`, the refresh and access token.

```ts
import { okta } from '0-integrations/catalogue/okta';

// In integrations({ ... }):
entries: [okta],
oauth: { okta: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/okta; the person starts with a form posted to https://app.example.com/api/integrations/connect/okta.
const api = await app.open(okta, connectionId, owner);
const answer = await api?.users.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `domain` | Okta domain | the person |  |  | Your org's Okta domain, from the menu under your username in the Admin Console: example.okta.com, example.oktapreview.com or example.okta-emea.com. |
| `apiToken` | API token | the person, secret |  |  | An Okta API token. It acts with the privileges of the admin who created it, and expires after 30 days unused. Okta recommends OAuth 2.0 instead. |

```ts
import { okta } from '0-integrations/catalogue/okta';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(okta, 'key')],

// The person's form posts { secret: { apiToken }, values: { domain } } to https://app.example.com/api/integrations/connect/okta.
const api = await app.open(okta, connectionId, owner);
const answer = await api?.users.list();
```

## Operations

A key ending in `?` may be missing or null.

### `users.list`

`GET /users` · [docs](https://developer.okta.com/docs/api/openapi/okta-management/management/tags/user/other/listusers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | The number of results in a page. |

Returns a list, each an object with `id` (a string), `status?` (a string), `created?` (a string), `lastUpdated?` (a string), `profile?` (an object with `login?` (a string), `email?` (a string), `firstName?` (a string), `lastName?` (a string)).

Paged (`linkHeader`): a walk reads each answer.

### `users.get`

`GET /users/{id}` · [docs](https://developer.okta.com/docs/api/openapi/okta-management/management/tags/user/other/getuser)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | The user's id, login or login shortname. |

Returns an object with `id` (a string), `status?` (a string), `created?` (a string), `lastUpdated?` (a string), `profile?` (an object with `login?` (a string), `email?` (a string), `firstName?` (a string), `lastName?` (a string)).

### `groups.list`

`GET /groups` · [docs](https://developer.okta.com/docs/api/openapi/okta-management/management/tags/group/other/listgroups)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | The number of results in a page. |

Returns a list, each an object with `id` (a string), `type?` (a string), `created?` (a string), `lastUpdated?` (a string), `profile?` (an object with `name?` (a string), `description?` (a string)).

Paged (`linkHeader`): a walk reads each answer.

## Webhook

The `authorization` header is the secret itself.
Each delivery is deduped on `eventId`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/okta` once `webhooks: { secrets: { okta: secret } }` holds the secret.
