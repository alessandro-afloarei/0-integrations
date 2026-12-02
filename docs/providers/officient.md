# Exact Officient

Generated from [`src/catalogue/officient.ts`](../../src/catalogue/officient.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `officient`, imported from `0-integrations/catalogue/officient`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://apidocs.officient.io/docs/getting-started
- Base URL: `https://api.officient.io/1.0`

## Sign-in

### OAuth 2

The person consents at `https://app.officient.io/authorize`; the code is exchanged at `https://api.officient.io/1.0/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Access token | the person, secret |  |  | For your own account: a temporary access token an admin generates for a client app on the developer page. An app for other accounts uses the OAuth 2 sign-in. |

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://api.officient.io/1.0/token`.
- Revoke: none declared.

```ts
import { officient } from '0-integrations/catalogue/officient';

// In integrations({ ... }):
entries: [officient],
oauth: { officient: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/officient; the person starts with a form posted to https://app.example.com/api/integrations/connect/officient.
const api = await app.open(officient, connectionId, owner);
const answer = await api?.people.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Access token | the person, secret |  |  | For your own account: a temporary access token an admin generates for a client app on the developer page. An app for other accounts uses the OAuth 2 sign-in. |

```ts
import { officient } from '0-integrations/catalogue/officient';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(officient, 'key')],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/officient.
const api = await app.open(officient, connectionId, owner);
const answer = await api?.people.list();
```

## Operations

A key ending in `?` may be missing or null.

### `people.list`

`GET /people/list` · [docs](https://apidocs.officient.io/reference/list-people)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `include_archived` | query | an integer | no | 1 includes archived people; 0 by default. |

Returns an object with `data` (a list, each an object with `id` (an integer), `name?` (a string), `email?` (a string), `role_name?` (a string), `archived?` (an integer)).

Paged (`page`): a walk reads the records at `data`.

### `teams.list`

`GET /teams/list` · [docs](https://apidocs.officient.io/reference/list-teams)

Returns an object with `data` (a list, each an object with `id` (an integer), `name?` (a string)).

### `calendarRequests.list`

`GET /calendar/requests/list` · [docs](https://apidocs.officient.io/reference/list-days-off-requests)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string, one of `all`, `pending`, `closed` | no | `all` by default. |

Returns an object with `data` (a list, each an object with `id` (an integer), `status?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `calendarRequests.get`

`GET /calendar/requests/{request_id}/detail` · [docs](https://apidocs.officient.io/reference/calendar-request-detail)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `request_id` | path | an integer | yes |  |

Returns an object with `data` (an object with `id` (an integer), `status?` (a string), `events?` (a list, each an object with `id?` (an integer), `date?` (a string), `outcome?` (a string))).

### `eventTypes.list`

`GET /calendar/events/types/{year}` · [docs](https://apidocs.officient.io/reference/event-types)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `year` | path | an integer | yes | The year the types are returned for. |

Returns an object with `data` (a list, each an object with `id` (an integer), `name?` (a string), `alias?` (a string), `active?` (an integer), `interpretation?` (a string)).
