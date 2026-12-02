# Yandex Disk

Generated from [`src/catalogue/yandexdisk.ts`](../../src/catalogue/yandexdisk.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `yandexdisk`, imported from `0-integrations/catalogue/yandexdisk`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://yandex.ru/dev/id/doc/en/codes/code-url
- Base URL: `https://cloud-api.yandex.net/v1/disk`

## Sign-in

### OAuth 2

The person consents at `https://oauth.yandex.com/authorize`; the code is exchanged at `https://oauth.yandex.com/token`.

Before consenting, the person reads: “It can read every file on your Yandex Disk, its contents included, and information about your Disk.”

- Scopes asked: `cloud_api:disk.read`, `cloud_api:disk.info`.
- Refresh: a grant with a refresh token is refreshed at `https://oauth.yandex.com/token`.
- Revoke: none declared.

```ts
import { yandexdisk } from '0-integrations/catalogue/yandexdisk';

// In integrations({ ... }):
entries: [yandexdisk],
oauth: { yandexdisk: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/yandexdisk; the person starts with a form posted to https://app.example.com/api/integrations/connect/yandexdisk.
const api = await app.open(yandexdisk, connectionId, owner);
const answer = await api?.resources.list();
```

## Operations

A key ending in `?` may be missing or null.

### `resources.list`

`GET /resources/files` · [docs](https://yandex.ru/dev/yandex-360/disk/rest/en/reference/all-files)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 20 by default. |

Returns an object with `items` (a list, each an object with `path` (a string), `name?` (a string), `type?` (a string), `size?` (an integer), `mime_type?` (a string), `created?` (a string), `modified?` (a string)).

Paged (`offset`): a walk reads the records at `items`.

### `resources.get`

`GET /resources` · [docs](https://yandex.ru/dev/yandex-360/disk/rest/en/reference/meta)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | query | a string | yes | The resource's path from the Disk's root: `/foo` or `disk:/foo`. |
| `limit` | query | an integer | no | 20 by default. |
| `offset` | query | an integer | no | The folder's children skipped, from 0. |

Returns an object with `path` (a string), `name?` (a string), `type?` (a string), `size?` (an integer), `mime_type?` (a string), `created?` (a string), `modified?` (a string), `_embedded?` (an object with `items?` (a list, each an object with `path` (a string), `name?` (a string), `type?` (a string), `size?` (an integer), `mime_type?` (a string), `created?` (a string), `modified?` (a string)), `limit?` (an integer), `offset?` (an integer), `total?` (an integer)).

### `space.get`

`GET /` · [docs](https://yandex.ru/dev/yandex-360/disk/rest/en/reference/capacity)

Returns an object with `total_space?` (an integer), `used_space?` (an integer), `trash_size?` (an integer).
