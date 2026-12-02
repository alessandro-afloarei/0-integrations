# Personio

Generated from [`src/catalogue/personio.ts`](../../src/catalogue/personio.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `personio`, imported from `0-integrations/catalogue/personio`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.personio.de/reference/post_v2-auth-token
- Base URL: `https://api.personio.de/v2`

## Sign-in

### Token

What the person enters is posted to `https://api.personio.de/v2/auth/token` for a short-lived token, asked again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `clientId` | Client ID | the person |  |  |  |
| `clientSecret` | Client secret | the person, secret |  |  | From a dedicated credential: Create custom integration under Marketplace, Connected integrations. Give it read access to persons, absences, org units and workplaces, and whitelist only the readable employee attributes you need. |

```ts
import { personio } from '0-integrations/catalogue/personio';

// In integrations({ ... }):
entries: [personio],

// The person's form posts { secret: { clientSecret }, values: { clientId } } to https://app.example.com/api/integrations/connect/personio.
const api = await app.open(personio, connectionId, owner);
const answer = await api?.persons.list();
```

## Operations

A key ending in `?` may be missing or null.

### `persons.list`

`GET /persons` · [docs](https://developer.personio.de/reference/get_v2-persons)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no |  |
| `status` | query | a string, one of `ACTIVE`, `INACTIVE` | no | ACTIVE includes leave and onboarding. |
| `limit` | query | an integer | no | 1 to 50, 10 by default. |

Returns an object with `_data` (a list, each an object with `id` (a string), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `preferred_name?` (a string), `status?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `_data`.

### `persons.get`

`GET /persons/{id}` · [docs](https://developer.personio.de/reference/get_v2-persons-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `preferred_name?` (a string), `status?` (a string), `created_at?` (a string), `updated_at?` (a string), or null when it is not found.

### `orgUnits.list`

`GET /org-units` · [docs](https://developer.personio.de/reference/listorgunits)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | query | a string | yes | `team` or `department`. |
| `limit` | query | an integer | no | 1 to 100, 20 by default. |

Returns an object with `_data` (a list, each an object with `id` (a string), `type` (a string), `name` (a string), `create_time` (a string), `abbreviation?` (a string), `parent_id?` (a string)).

Paged (`nextUrl`): a walk reads the records at `_data`.

### `workplaces.list`

`GET /workplaces` · [docs](https://developer.personio.de/reference/listworkplaces)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | query | a string | no |  |
| `limit` | query | an integer | no | 1 to 100, 50 by default. |

Returns an object with `_data` (a list, each an object with `id` (a string), `name` (a string)).

Paged (`nextUrl`): a walk reads the records at `_data`.

### `absencePeriods.list`

`GET /absence-periods` · [docs](https://developer.personio.de/reference/get_v2-absence-periods)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `person.id` | query | a string | no | One person's id. |
| `absence_type.id` | query | a string | no |  |
| `starts_from.date_time.gte` | query | a string | no | Periods starting from this date-time. |
| `limit` | query | an integer | no | 100 at most and by default. |

Returns an object with `_data` (a list, each an object with `id` (a string), `person?` (an object with `id?` (a string)), `starts_from?` (an object with `date_time?` (a string)), `ends_at?` (an object with `date_time?` (a string)), `absence_type?` (an object with `id?` (a string)), `approval?` (an object with `status?` (a string)), `created_at?` (a string), `updated_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `_data`.

### `absencePeriods.get`

`GET /absence-periods/{id}` · [docs](https://developer.personio.de/reference/get_v2-absence-periods-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `person?` (an object with `id?` (a string)), `starts_from?` (an object with `date_time?` (a string)), `ends_at?` (an object with `date_time?` (a string)), `absence_type?` (an object with `id?` (a string)), `approval?` (an object with `status?` (a string)), `created_at?` (a string), `updated_at?` (a string), or null when it is not found.

### `absenceTypes.list`

`GET /absence-types` · [docs](https://developer.personio.de/reference/get_v2-absence-types)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 100 at most and by default. |

Returns an object with `_data` (a list, each an object with `id` (a string), `name?` (a string), `category?` (a string), `unit?` (a string)).

Paged (`nextUrl`): a walk reads the records at `_data`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `x-personio-webhook-signature` header, any of its `,`-separated pieces.
The timestamp, in the `x-personio-webhook-timestamp` header, is checked for age.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/personio` once `webhooks: { secrets: { personio: secret } }` holds the secret.
