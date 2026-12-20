# Trello

Generated from [`src/catalogue/trello.ts`](../../src/catalogue/trello.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.atlassian.com/cloud/trello/guides/rest-api/oauth-2-confidential-client-usage/>
- Import: `import { trello } from '0-integrations/catalogue/trello'`
- Categories: tasks
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.trello.com/1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.trello` holds OAuth client + pinned `values`.

## Sign-in

### OAuth 2

The user consents at `https://auth.atlassian.com/authorize`; the code is exchanged at `https://auth.atlassian.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/trello`.
- Scopes: `read:member:trello`, `offline_access`.
- Refresh: `https://auth.atlassian.com/oauth/token`.
- Revoke: client-authenticated `POST https://auth.atlassian.com/oauth/revoke` with refresh token, else access token.

### Key

Use `signInWith(trello, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call in the `authorization` header as `OAuth oauth_consumer_key="{apiKey}", oauth_token="{apiToken}"`; nothing to refresh or revoke.

| Field | Title | Entered by |
|---|---|---|
| `apiKey` | API key | the user |
| `apiToken` | Token | the user, secret |

## Operations

Use [the client](../modules/client.md) for raw requests via `api.json(path)`.
