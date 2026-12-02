# Figma

Generated from [`src/catalogue/figma.ts`](../../src/catalogue/figma.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.figma.com/docs/rest-api/oauth-apps/>
- Id: `figma`, imported from `0-integrations/catalogue/figma`
- Categories: design
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.figma.com/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.figma` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### OAuth 2

The person consents at `https://www.figma.com/oauth`; the code is exchanged at `https://api.figma.com/v1/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/figma`.
- Scopes asked: `current_user:read`.
- Refresh: a grant with a refresh token is refreshed at `https://api.figma.com/v1/oauth/refresh`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(figma, 'key')` in `entries`.

The person enters a key, sent on every call in the `x-figma-token` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | For your own Figma account: generate it under Settings, then Security, with the current\_user:read scope. |

## Operations

None declared: `api.json(path)` calls the provider.
