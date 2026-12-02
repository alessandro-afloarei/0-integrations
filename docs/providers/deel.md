# Deel

Generated from [`src/catalogue/deel.ts`](../../src/catalogue/deel.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `deel`, imported from `0-integrations/catalogue/deel`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.deel.com/api/oauth
- Base URL: `https://api.letsdeel.com/rest`

## Sign-in

### OAuth 2

The person consents at `https://app.deel.com/oauth2/authorize`; the code is exchanged at `https://app.deel.com/oauth2/tokens`.

Before consenting, the person reads: “It can also read people's birth dates, addresses, nationalities, national and tax ids, pay rates, gender, ethnicity and emergency contacts, and the reasons they give for time off.”

- Scopes asked: `organizations:read`, `people:read`, `worker:read`, `time-off:read`.
- Refresh: a grant with a refresh token is refreshed at `https://app.deel.com/oauth2/tokens`.
- Revoke: none declared.

```ts
import { deel } from '0-integrations/catalogue/deel';

// In integrations({ ... }):
entries: [deel],
oauth: { deel: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/deel; the person starts with a form posted to https://app.example.com/api/integrations/connect/deel.
const api = await app.open(deel, connectionId, owner);
const answer = await api?.people.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | Organization token | the person, secret |  |  | For your own organization: an organization token, from All Settings, Developer, Tokens, acts for the whole organization. Give it the read scopes organizations:read, people:read, worker:read and time-off:read. Its Hide personally identifiable information and Hide compensation data switches redact those fields. |

```ts
import { deel } from '0-integrations/catalogue/deel';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(deel, 'key')],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/deel.
const api = await app.open(deel, connectionId, owner);
const answer = await api?.people.list();
```

## Operations

A key ending in `?` may be missing or null.

### `people.list`

`GET /people` · [docs](https://developer.deel.com/api/stable/hris-endpoints/people/get-people)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no |  |
| `search` | query | a string | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `full_name?` (a string), `first_name?` (a string), `last_name?` (a string), `job_title?` (a string), `hiring_status?` (a string), `worker_id?` (any JSON value), `updated_at?` (a string)).

Paged (`offset`): a walk reads the records at `data`.

### `people.get`

`GET /people/{hris_profile_id}` · [docs](https://developer.deel.com/api/stable/hris-endpoints/people/get-person-by-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `hris_profile_id` | path | a string | yes | A person's `id` from people.list. |

Returns an object with `data` (an object with `id` (a string), `full_name?` (a string), `first_name?` (a string), `last_name?` (a string), `job_title?` (a string), `hiring_status?` (a string), `worker_id?` (any JSON value), `updated_at?` (a string)).

### `organizationStructures.list`

`GET /hris/organization_structures` · [docs](https://developer.deel.com/api/stable/hris-endpoints/organization-structure/get-organization-structures)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `offset` | query | an integer | no | 0 by default. |
| `limit` | query | a number | no |  |

Returns an object with `data?` (a list, each an object with `id` (a string), `name?` (a string), `type?` (a string), `external_id?` (a string), `teams_count?` (an integer), `teams?` (a list, each an object with `id?` (a string), `name?` (a string), `parent?` (a string))).

### `locations.list`

`GET /working-locations` · [docs](https://developer.deel.com/api/stable/reference/endpoints/organizations/get-working-locations-v-2026-01-01)

Returns an object with `data` (a list, each an object with `id` (a number), `name` (a string)).

### `timeOffRequests.list`

`GET /time_offs/profile/{hris_profile_id}` · [docs](https://developer.deel.com/api/stable/hris-endpoints/time-off/get-time-off-profile)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `hris_profile_id` | path | a string | yes | A person's `id` from people.list. |
| `start_date` | query | a string | no |  |
| `end_date` | query | a string | no |  |
| `page_size` | query | an integer | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `status?` (a string), `start_date?` (a string), `end_date?` (a string), `time_off_type_id?` (a string), `requested_at?` (a string), `approved_at?` (a string), `updated_at?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `policies.list`

`GET /time_offs/profile/{hris_profile_id}/policies` · [docs](https://developer.deel.com/api/stable/hris-endpoints/time-off/get-time-off-policies)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `hris_profile_id` | path | a string | yes | A person's `id` from people.list. |

Returns an object with `policies?` (a list, each an object with `id` (a string), `leave_type?` (a string), `time_off_types?` (a list, each an object with `id?` (a string))).

## Webhook

HMAC-SHA256 of `POST{body}`, hex, in the `x-deel-signature` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/deel` once `webhooks: { secrets: { deel: secret } }` holds the secret.
