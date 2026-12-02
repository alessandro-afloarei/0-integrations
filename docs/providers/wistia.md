# Wistia

Generated from [`src/catalogue/wistia.ts`](../../src/catalogue/wistia.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `wistia`, imported from `0-integrations/catalogue/wistia`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.wistia.com/docs/authenticating-with-oauth2
- Base URL: `https://api.wistia.com/modern`

## Sign-in

### OAuth 2

The person consents at `https://app.wistia.com/oauth/authorize`; the code is exchanged at `https://api.wistia.com/oauth/token`.

Before consenting, the person reads: “Only an account's Managers and Owners can authorize it.”

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://api.wistia.com/oauth/token`.
- Revoke: none declared.

```ts
import { wistia } from '0-integrations/catalogue/wistia';

// In integrations({ ... }):
entries: [wistia],
oauth: { wistia: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/wistia; the person starts with a form posted to https://app.example.com/api/integrations/connect/wistia.
const api = await app.open(wistia, connectionId, owner);
const answer = await api?.medias.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | An API token the Account Owner makes in Account Settings > API, with the Read all folder and media data permission. It reaches every folder and media of the account. |

```ts
import { wistia } from '0-integrations/catalogue/wistia';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(wistia, 'key')],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/wistia.
const api = await app.open(wistia, connectionId, owner);
const answer = await api?.medias.list();
```

## Operations

A key ending in `?` may be missing or null.

### `medias.list`

`GET /medias` · [docs](https://docs.wistia.com/reference/get_medias)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | At most 100, also the default. |
| `folder_id` | query | a string | no | A folder's hashed id: only its media. |

Returns a list, each an object with `id` (an integer), `hashed_id?` (a string), `name?` (a string), `type?` (a string), `status?` (a string), `created?` (a string), `updated?` (a string), `duration?` (a number).

Paged (`page`): a walk reads each answer.

### `medias.get`

`GET /medias/{mediaHashedId}` · [docs](https://docs.wistia.com/reference/get_medias-mediahashedid)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `mediaHashedId` | path | a string | yes |  |

Returns an object with `id` (an integer), `hashed_id?` (a string), `name?` (a string), `type?` (a string), `status?` (a string), `created?` (a string), `updated?` (a string), `duration?` (a number).

### `folders.list`

`GET /folders` · [docs](https://docs.wistia.com/reference/get_folders)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | At most 100, also the default. |

Returns a list, each an object with `id` (an integer), `hashed_id?` (a string), `name?` (a string), `description?` (a string), `media_count?` (an integer), `created?` (a string), `updated?` (a string), `public?` (a boolean).

Paged (`page`): a walk reads each answer.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-wistia-signature` header.
Each delivery is deduped on `uuid`, each event of `events` on its own.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/wistia` once `webhooks: { secrets: { wistia: secret } }` holds the secret.
