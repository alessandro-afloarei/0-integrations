# Buffer

Generated from [`src/catalogue/buffer.ts`](../../src/catalogue/buffer.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.buffer.com/guides/authentication.html>
- Import: `import { buffer } from '0-integrations/catalogue/buffer'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.buffer.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.buffer` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://auth.buffer.com/auth`; the code is exchanged at `https://auth.buffer.com/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/buffer`.
- Scopes: `account:read`, `posts:read`, `offline_access`.
- Refresh: `https://auth.buffer.com/token`.
- Revoke: client-authenticated `POST https://auth.buffer.com/token/revocation` with refresh token, else access token.

### Key

Use `signInWith(buffer, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Buffer account, from Settings → API: a key acts for you alone, in every organization you belong to. An app other people sign in to uses the OAuth 2 sign-in. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.channels.list(…)`

GraphQL (`POST` to base) · [docs](<https://developers.buffer.com/examples/get-channels.html>)

```graphql
query Channels($organizationId: OrganizationId!) { channels(input: { organizationId: $organizationId }) { id name service organizationId isDisconnected externalLink createdAt updatedAt } }
```

| Parameter | In | Type | Required |
|---|---|---|---|
| `organizationId` | variables | `string` | yes |

Returns `{ data: { channels: { id: string; name: string; service: string; organizationId: string; isDisconnected: boolean; externalLink?: string; createdAt: string; updatedAt: string }[] } }`.

### `api.posts.list(…)`

GraphQL (`POST` to base) · [docs](<https://developers.buffer.com/guides/pagination.html>)

```graphql
query Posts($organizationId: OrganizationId!, $filter: PostsFiltersInput, $first: Int, $after: String) { posts(first: $first, after: $after, input: { organizationId: $organizationId, filter: $filter }) { edges { node { id text status channelId externalLink dueAt createdAt updatedAt } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organizationId` | variables | `string` | yes |  |
| `filter` | variables | `{ status?: string[]; channelIds?: string[] }` | no | status: draft, error, needs\_approval, scheduled, sending or sent; channelIds: the channels to read. |
| `first` | variables | `integer` | no | The page size. |

Yields `{ node: { id: string; text: string; status: string; channelId: string; externalLink?: string; dueAt?: string; createdAt: string; updatedAt: string } }`.

Paged (`cursor`), read with `for await`.

### `api.posts.get(…)`

GraphQL (`POST` to base) · [docs](<https://developers.buffer.com/reference.html#field-post>)

```graphql
query Post($id: PostId!) { post(input: { id: $id }) { id text status channelId externalLink dueAt createdAt updatedAt } }
```

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | variables | `string` | yes |

Returns `{ data: { post: { id: string; text: string; status: string; channelId: string; externalLink?: string; dueAt?: string; createdAt: string; updatedAt: string } } }` (or `null` on 404).
