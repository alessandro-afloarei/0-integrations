# imgix

Generated from [`src/catalogue/imgix.ts`](../../src/catalogue/imgix.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `imgix`, imported from `0-integrations/catalogue/imgix`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.imgix.com/en-US/apis/management/overview
- Base URL: `https://api.imgix.com/api/v1/sources/{sourceId}`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `sourceId` | Source ID | the person |  |  | The 24-character ID at the end of the Source's address in the dashboard. |
| `apiKey` | API key | the person, secret |  |  | A key from the dashboard's API Keys with only the Asset Manager Browse permission. Asset details need an Enterprise plan. |

```ts
import { imgix } from '0-integrations/catalogue/imgix';

// In integrations({ ... }):
entries: [imgix],

// The person's form posts { secret: { apiKey }, values: { sourceId } } to https://app.example.com/api/integrations/connect/imgix.
const api = await app.open(imgix, connectionId, owner);
const answer = await api?.assets.list();
```

## Operations

A key ending in `?` may be missing or null.

### `assets.list`

`GET /assets` · [docs](https://docs.imgix.com/en-US/apis/management/assets)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[limit]` | query | an integer | no | At most 1,000. |
| `sort` | query | a string, one of `date_created`, `-date_created`, `date_modified`, `-date_modified`, `file_size`, `-file_size` | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `attributes?` (an object with `origin_path?` (a string), `name?` (a string), `content_type?` (a string), `file_size?` (an integer), `media_kind?` (a string), `date_created?` (an integer), `date_modified?` (an integer))).

Paged (`cursor`): a walk reads the records at `data`.

### `assets.get`

`GET /assets/{originPath}` · [docs](https://docs.imgix.com/en-US/apis/management/assets)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `originPath` | path | a string | yes | The asset's path in the Source, its folders split by `/`. |

Returns an object with `data` (an object with `id` (a string), `attributes?` (an object with `origin_path?` (a string), `name?` (a string), `content_type?` (a string), `file_size?` (an integer), `media_kind?` (a string), `date_created?` (an integer), `date_modified?` (an integer))).
