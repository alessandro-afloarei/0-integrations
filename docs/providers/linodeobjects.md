# Akamai Object Storage

Generated from [`src/catalogue/linodeobjects.ts`](../../src/catalogue/linodeobjects.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `linodeobjects`, imported from `0-integrations/catalogue/linodeobjects`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://techdocs.akamai.com/linode-api/reference/get-started
- Base URL: `https://api.linode.com/v4`

## Sign-in

### OAuth 2

The person consents at `https://login.linode.com/oauth/authorize`; the code is exchanged at `https://login.linode.com/oauth/token`.

- Scopes asked: `object_storage:read_only`.
- Refresh: a grant with a refresh token is refreshed at `https://login.linode.com/oauth/token`.
- Revoke: none declared.

```ts
import { linodeobjects } from '0-integrations/catalogue/linodeobjects';

// In integrations({ ... }):
entries: [linodeobjects],
oauth: { linodeobjects: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/linodeobjects; the person starts with a form posted to https://app.example.com/api/integrations/connect/linodeobjects.
const api = await app.open(linodeobjects, connectionId, owner);
const answer = await api?.buckets.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `personalAccessToken` | Personal access token | the person, secret |  |  | A personal access token for your own account, with Read Only access to Object Storage, made in Cloud Manager under your profile, then API Tokens. |

```ts
import { linodeobjects } from '0-integrations/catalogue/linodeobjects';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(linodeobjects, 'key')],

// The person's form posts { secret: { personalAccessToken } } to https://app.example.com/api/integrations/connect/linodeobjects.
const api = await app.open(linodeobjects, connectionId, owner);
const answer = await api?.buckets.list();
```

## Operations

A key ending in `?` may be missing or null.

### `buckets.list`

`GET /object-storage/buckets` · [docs](https://techdocs.akamai.com/linode-api/reference/get-object-storage-buckets)

Returns an object with `data` (a list, each an object with `label` (a string), `region?` (a string), `created?` (a string), `objects?` (an integer), `size?` (an integer), `endpoint_type?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `objects.list`

`GET /object-storage/buckets/{regionId}/{bucket}/object-list` · [docs](https://techdocs.akamai.com/linode-api/reference/get-object-storage-bucket-content)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `regionId` | path | a string | yes | The bucket's region, its `region` in the bucket list. |
| `bucket` | path | a string | yes | The bucket's name, its `label`. |
| `prefix` | query | a string | no | Only objects whose name starts with this prefix. |
| `delimiter` | query | a string | no | Names end at the first occurrence of this character, as folders. |
| `page_size` | query | an integer | no | 25 to 500 objects a page, 100 by default. |

Returns an object with `data` (a list, each an object with `name` (a string), `size?` (an integer), `etag?` (a string), `last_modified?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.
