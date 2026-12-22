# Notion

Generated from [`src/catalogue/notion.ts`](../../src/catalogue/notion.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.notion.com/reference/authentication>
- Import: `import { notion } from '0-integrations/catalogue/notion'`
- Categories: docs
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Typed module: [`0-integrations/notion`](../modules/notion.md)
- Base URL: `https://api.notion.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.notion` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### OAuth 2

The user consents at `https://api.notion.com/v1/oauth/authorize`; the code is exchanged at `https://api.notion.com/v1/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/notion`.
- Scopes: none.
- Refresh: `https://api.notion.com/v1/oauth/token`.
- Revoke: RFC 7009 at `https://api.notion.com/v1/oauth/revoke`, sending access token.

### Key

Use `signInWith(notion, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own workspace, from the Developer portal: a personal access token with the Notion API capability (it expires after a year unless you choose sooner), or an internal connection's token with read content, which reads only the pages shared with it. Notion asks a product many people use to have each person authorize it with OAuth. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.pages.markdown(…)`

`GET /pages/{pageId}/markdown?markdown_version=v2` · [docs](<https://developers.notion.com/reference/retrieve-page-markdown>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `pageId` | path | `string` | yes |

Returns `{ markdown: string; truncated: boolean }`.
