# Demio

Generated from [`src/catalogue/demio.ts`](../../src/catalogue/demio.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://api-docs.demio.com/>
- Id: `demio`, imported from `0-integrations/catalogue/demio`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://my.demio.com/api/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters a key, sent on every call in the `api-secret` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person |  |  | From Account Settings, API (an account Owner makes it). Kept as a plain value: it is no use without the API secret. |
| `apiSecret` | API secret | the person, secret |  |  | From Account Settings, API, beside the API key. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.events.list(…)`

`GET /events` · [docs](<https://api-docs.demio.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | query | a string, one of `upcoming`, `past`, `automated` | no | Omit it for every event with its nearest date. |

Returns a list, each an object with `id` (an integer), `name` (a string), `description?` (a string), `date_id` (an integer), `status` (a string), `timestamp` (an integer), `zone?` (a string), `registration_url` (a string).

### `api.events.get(…)`

`GET /event/{id}` · [docs](<https://api-docs.demio.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |
| `active` | query | a string, one of `true`, `false` | no | true: only the dates scheduled or running. |

Returns an object with `id` (an integer), `name` (a string), `description?` (a string), `registrants_stay_registered?` (a boolean), `registration_url` (a string), `next_date_id?` (an integer), `dates` (a list, each an object with `date_id` (an integer), `status` (a string), `timestamp?` (an integer), `datetime?` (a string), `zone?` (a string)).
