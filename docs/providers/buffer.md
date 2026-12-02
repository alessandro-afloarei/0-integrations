# Buffer

Generated from [`src/catalogue/buffer.ts`](../../src/catalogue/buffer.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.buffer.com/guides/authentication.html>
- Id: `buffer`, imported from `0-integrations/catalogue/buffer`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.buffer.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.buffer` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://auth.buffer.com/auth`; the code is exchanged at `https://auth.buffer.com/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/buffer`.
- Scopes asked: `account:read`, `posts:read`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://auth.buffer.com/token`.
- Revoke: a request the app's OAuth client signs, `POST https://auth.buffer.com/token/revocation`, with the refresh token; `{clientId}` is the app's OAuth client id.

### Key

Offered in place of the first sign-in by `signInWith(buffer, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Buffer account, from Settings → API: a key acts for you alone, in every organization you belong to. An app other people sign in to uses the OAuth 2 sign-in. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.channels.list(…)`

GraphQL, `POST` to the base · [docs](<https://developers.buffer.com/examples/get-channels.html>)

```graphql
query Channels($organizationId: OrganizationId!) { channels(input: { organizationId: $organizationId }) { id name service organizationId isDisconnected externalLink createdAt updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organizationId` | variables | a string | yes |  |

Returns an object with `data` (an object with `channels` (a list, each an object with `id` (a string), `name` (a string), `service` (a string), `organizationId` (a string), `isDisconnected` (a boolean), `externalLink?` (a string), `createdAt` (a string), `updatedAt` (a string))).

### `api.posts.list(…)`

GraphQL, `POST` to the base · [docs](<https://developers.buffer.com/guides/pagination.html>)

```graphql
query Posts($organizationId: OrganizationId!, $filter: PostsFiltersInput, $first: Int, $after: String) { posts(first: $first, after: $after, input: { organizationId: $organizationId, filter: $filter }) { edges { node { id text status channelId externalLink dueAt createdAt updatedAt } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organizationId` | variables | a string | yes |  |
| `filter` | variables | an object with `status?` (a list, each a string), `channelIds?` (a list, each a string) | no | status: draft, error, needs\_approval, scheduled, sending or sent; channelIds: the channels to read. |
| `first` | variables | an integer | no | The page size. |

Yields each record: an object with `node` (an object with `id` (a string), `text` (a string), `status` (a string), `channelId` (a string), `externalLink?` (a string), `dueAt?` (a string), `createdAt` (a string), `updatedAt` (a string)).

Paged (`cursor`), read with `for await`.

### `api.posts.get(…)`

GraphQL, `POST` to the base · [docs](<https://developers.buffer.com/reference.html#field-post>)

```graphql
query Post($id: PostId!) { post(input: { id: $id }) { id text status channelId externalLink dueAt createdAt updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | a string | yes |  |

Returns an object with `data` (an object with `post` (an object with `id` (a string), `text` (a string), `status` (a string), `channelId` (a string), `externalLink?` (a string), `dueAt?` (a string), `createdAt` (a string), `updatedAt` (a string))), or `null` when it is not found.
