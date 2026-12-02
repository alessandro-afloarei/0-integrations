# Buffer

Generated from [`src/catalogue/buffer.ts`](../../src/catalogue/buffer.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `buffer`, imported from `0-integrations/catalogue/buffer`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.buffer.com/guides/authentication.html
- Base URL: `https://api.buffer.com`

## Sign-in

### OAuth 2

The person consents at `https://auth.buffer.com/auth`; the code is exchanged at `https://auth.buffer.com/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Buffer account, from Settings → API: a key acts for you alone, in every organization you belong to. An app other people sign in to uses the OAuth 2 sign-in. |

- Scopes asked: `account:read`, `posts:read`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://auth.buffer.com/token`.
- Revoke: none declared.

```ts
import { buffer } from '0-integrations/catalogue/buffer';

// In integrations({ ... }):
entries: [buffer],
oauth: { buffer: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/buffer; the person starts with a form posted to https://app.example.com/api/integrations/connect/buffer.
const api = await app.open(buffer, connectionId, owner);
const answer = await api?.channels.list({ organizationId: … });
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Buffer account, from Settings → API: a key acts for you alone, in every organization you belong to. An app other people sign in to uses the OAuth 2 sign-in. |

```ts
import { buffer } from '0-integrations/catalogue/buffer';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(buffer, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/buffer.
const api = await app.open(buffer, connectionId, owner);
const answer = await api?.channels.list({ organizationId: … });
```

## Operations

A key ending in `?` may be missing or null.

### `channels.list`

GraphQL, `POST` to the base · [docs](https://developers.buffer.com/examples/get-channels.html)

```graphql
query Channels($organizationId: OrganizationId!) { channels(input: { organizationId: $organizationId }) { id name service organizationId isDisconnected externalLink createdAt updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organizationId` | variables | a string | yes |  |

Returns an object with `data` (an object with `channels` (a list, each an object with `id` (a string), `name` (a string), `service` (a string), `organizationId` (a string), `isDisconnected` (a boolean), `externalLink?` (a string), `createdAt` (a string), `updatedAt` (a string))).

### `posts.list`

GraphQL, `POST` to the base · [docs](https://developers.buffer.com/guides/pagination.html)

```graphql
query Posts($organizationId: OrganizationId!, $filter: PostsFiltersInput, $first: Int, $after: String) { posts(first: $first, after: $after, input: { organizationId: $organizationId, filter: $filter }) { edges { node { id text status channelId externalLink dueAt createdAt updatedAt } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organizationId` | variables | a string | yes |  |
| `filter` | variables | an object with `status?` (a list, each a string), `channelIds?` (a list, each a string) | no | status: draft, error, needs_approval, scheduled, sending or sent; channelIds: the channels to read. |
| `first` | variables | an integer | no | The page size. |

Returns an object with `data` (an object with `posts` (an object with `edges` (a list, each an object with `node` (an object with `id` (a string), `text` (a string), `status` (a string), `channelId` (a string), `externalLink?` (a string), `dueAt?` (a string), `createdAt` (a string), `updatedAt` (a string))), `pageInfo` (an object with `hasNextPage` (a boolean), `endCursor?` (a string)))).

Paged (`cursor`): a walk reads the records at `data.posts.edges`.

### `posts.get`

GraphQL, `POST` to the base · [docs](https://developers.buffer.com/reference.html#field-post)

```graphql
query Post($id: PostId!) { post(input: { id: $id }) { id text status channelId externalLink dueAt createdAt updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | a string | yes |  |

Returns an object with `data` (an object with `post` (an object with `id` (a string), `text` (a string), `status` (a string), `channelId` (a string), `externalLink?` (a string), `dueAt?` (a string), `createdAt` (a string), `updatedAt` (a string))), or null when it is not found.
