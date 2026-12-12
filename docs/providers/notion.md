# Notion

Generated from [`src/catalogue/notion.ts`](../../src/catalogue/notion.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.notion.com/reference/authentication>
- Id: `notion`, imported from `0-integrations/catalogue/notion`
- Categories: docs
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- [Typed module `0-integrations/notion`](../modules/notion.md)
- Base URL: `https://api.notion.com/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.notion` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### OAuth 2

The person consents at `https://api.notion.com/v1/oauth/authorize`; the code is exchanged at `https://api.notion.com/v1/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/notion`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://api.notion.com/v1/oauth/token`.
- Revoke: RFC 7009 at `https://api.notion.com/v1/oauth/revoke`, sending the access token.

### Key

Offered in place of the first sign-in by `signInWith(notion, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own workspace, from the Developer portal: a personal access token with the Notion API capability (it expires after a year unless you choose sooner), or an internal connection's token with read content, which reads only the pages shared with it. Notion asks a product many people use to have each person authorize it with OAuth. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.pages.markdown(…)`

`GET /pages/{pageId}/markdown?markdown_version=v2` · [docs](<https://developers.notion.com/reference/retrieve-page-markdown>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageId` | path | a string | yes |  |

Returns an object with `markdown` (a string), `truncated` (a boolean).
