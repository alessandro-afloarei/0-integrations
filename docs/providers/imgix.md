# imgix

Generated from [`src/catalogue/imgix.ts`](../../src/catalogue/imgix.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.imgix.com/en-US/apis/management/overview>
- Id: `imgix`, imported from `0-integrations/catalogue/imgix`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.imgix.com/api/v1/sources/{sourceId}`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `authorization` header as `Bearer {apiKey}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `sourceId` | Source ID | the person |  |  | The 24-character ID at the end of the Source's address in the dashboard. |
| `apiKey` | API key | the person, secret |  |  | A key from the dashboard's API Keys with only the Asset Manager Browse permission. Asset details need an Enterprise plan. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.assets.list(…)`

`GET /assets` · [docs](<https://docs.imgix.com/en-US/apis/management/assets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[limit]` | query | an integer | no | At most 1,000. |
| `sort` | query | a string, one of `date_created`, `-date_created`, `date_modified`, `-date_modified`, `file_size`, `-file_size` | no |  |

Yields each record: an object with `id` (a string), `attributes?` (an object with `origin_path?` (a string), `name?` (a string), `content_type?` (a string), `file_size?` (an integer), `media_kind?` (a string), `date_created?` (an integer), `date_modified?` (an integer)).

Paged (`cursor`), read with `for await`.

### `api.assets.get(…)`

`GET /assets/{originPath}` · [docs](<https://docs.imgix.com/en-US/apis/management/assets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `originPath` | path, `/`-joined segments | a string | yes | The asset's path in the Source, its folders split by `/`. |

Returns an object with `data` (an object with `id` (a string), `attributes?` (an object with `origin_path?` (a string), `name?` (a string), `content_type?` (a string), `file_size?` (an integer), `media_kind?` (a string), `date_created?` (an integer), `date_modified?` (an integer))).
