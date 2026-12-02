# Trello

Generated from [`src/catalogue/trello.ts`](../../src/catalogue/trello.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.atlassian.com/cloud/trello/guides/rest-api/oauth-2-confidential-client-usage/>
- Id: `trello`, imported from `0-integrations/catalogue/trello`
- Categories: tasks
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.trello.com/1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.trello` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### OAuth 2

The person consents at `https://auth.atlassian.com/authorize`; the code is exchanged at `https://auth.atlassian.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/trello`.
- Scopes asked: `read:member:trello`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://auth.atlassian.com/oauth/token`.
- Revoke: a request the app's OAuth client signs, `POST https://auth.atlassian.com/oauth/revoke`, with the refresh token; `{clientId}` is the app's OAuth client id.

### Key

Offered in place of the first sign-in by `signInWith(trello, 'key')` in `entries`.

The person enters a key, sent on every call in the `authorization` header as `OAuth oauth_consumer_key="{apiKey}", oauth_token="{apiToken}"`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person |  |  |  |
| `apiToken` | Token | the person, secret |  |  |  |

## Operations

None declared: `api.json(path)` calls the provider.
