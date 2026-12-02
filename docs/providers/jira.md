# Jira

Generated from [`src/catalogue/jira.ts`](../../src/catalogue/jira.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.atlassian.com/cloud/jira/platform/oauth-2-3lo-apps/>
- Id: `jira`, imported from `0-integrations/catalogue/jira`
- Categories: tasks
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.atlassian.com/ex/jira/{cloudId}`
- The `api` base: `https://api.atlassian.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.jira` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### OAuth 2

The person consents at `https://auth.atlassian.com/authorize`; the code is exchanged at `https://auth.atlassian.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- `{cloudId}`: kept at sign-in from the account lookup's answer at `0.id`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/jira`.
- Scopes asked: `read:jira-work`, `read:jira-user`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://auth.atlassian.com/oauth/token`.
- Revoke: a request the app's OAuth client signs, `POST https://auth.atlassian.com/oauth/revoke`, with the refresh token; `{clientId}` is the app's OAuth client id.

## Operations

None declared: `api.json(path)` calls the provider.
