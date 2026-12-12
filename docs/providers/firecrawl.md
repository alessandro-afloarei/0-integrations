# Firecrawl

Generated from [`src/catalogue/firecrawl.ts`](../../src/catalogue/firecrawl.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.firecrawl.dev/api-reference/v2-introduction>
- Id: `firecrawl`, imported from `0-integrations/catalogue/firecrawl`
- Categories: search
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- [Typed module `0-integrations/firecrawl`](../modules/firecrawl.md)
- Base URL: `https://api.firecrawl.dev`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.firecrawl` holds the app's OAuth client and the `values` it pins.

## Sign-in

### OAuth 2

The person consents at `https://www.firecrawl.dev/api/oauth/authorize`; the code is exchanged at `https://www.firecrawl.dev/api/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/firecrawl`.
- Scopes asked: `firecrawl:global`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://www.firecrawl.dev/api/oauth/token`.
- Revoke: RFC 7009 at `https://www.firecrawl.dev/api/oauth/revoke`, sending the refresh token.

### Key

Offered in place of the first sign-in by `signInWith(firecrawl, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Firecrawl team, from the dashboard: Firecrawl asks an app where each person connects their own account to use OAuth. |

## Operations

See the [typed module](../modules/firecrawl.md) for its methods.

Use [the client](../modules/client.md) for raw requests with `api.json(path)`.
