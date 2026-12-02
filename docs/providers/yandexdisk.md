# Yandex Disk

Generated from [`src/catalogue/yandexdisk.ts`](../../src/catalogue/yandexdisk.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://yandex.ru/dev/id/doc/en/codes/code-url>
- Id: `yandexdisk`, imported from `0-integrations/catalogue/yandexdisk`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://cloud-api.yandex.net/v1/disk`
- The `login` base: `https://login.yandex.ru`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.yandexdisk` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://oauth.yandex.com/authorize`; the code is exchanged at `https://oauth.yandex.com/token`; the access token is sent on every call in the `authorization` header as `OAuth {token}`.

Before consenting, the person reads: “It can read every file on your Yandex Disk, its contents included, and information about your Disk.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/yandexdisk`.
- Scopes asked: `cloud_api:disk.read`, `cloud_api:disk.info`.
- Refresh: a grant with a refresh token is refreshed at `https://oauth.yandex.com/token`.
- Revoke: none declared.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.resources.list(…)`

`GET /resources/files` · [docs](<https://yandex.ru/dev/yandex-360/disk/rest/en/reference/all-files>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 20 by default. |

Yields each record: an object with `path` (a string), `name?` (a string), `type?` (a string), `size?` (an integer), `mime_type?` (a string), `created?` (a string), `modified?` (a string).

Paged (`offset`), read with `for await`.

### `api.resources.get(…)`

`GET /resources` · [docs](<https://yandex.ru/dev/yandex-360/disk/rest/en/reference/meta>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | query | a string | yes | The resource's path from the Disk's root: `/foo` or `disk:/foo`. |
| `limit` | query | an integer | no | 20 by default. |
| `offset` | query | an integer | no | The folder's children skipped, from 0. |

Returns an object with `path` (a string), `name?` (a string), `type?` (a string), `size?` (an integer), `mime_type?` (a string), `created?` (a string), `modified?` (a string), `_embedded?` (an object with `items?` (a list, each an object with `path` (a string), `name?` (a string), `type?` (a string), `size?` (an integer), `mime_type?` (a string), `created?` (a string), `modified?` (a string)), `limit?` (an integer), `offset?` (an integer), `total?` (an integer)).

### `api.space.get(…)`

`GET /` · [docs](<https://yandex.ru/dev/yandex-360/disk/rest/en/reference/capacity>)

Returns an object with `total_space?` (an integer), `used_space?` (an integer), `trash_size?` (an integer).
