# Jira

Generated from [`src/catalogue/jira.ts`](../../src/catalogue/jira.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.atlassian.com/cloud/jira/platform/oauth-2-3lo-apps/>
- Import: `import { jira } from '0-integrations/catalogue/jira'`
- Categories: tasks
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.atlassian.com/ex/jira/{cloudId}`
- Base `api`: `https://api.atlassian.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.jira` holds OAuth client + pinned `values`.

## Sign-in

### OAuth 2

The user consents at `https://auth.atlassian.com/authorize`; the code is exchanged at `https://auth.atlassian.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- `{cloudId}`: kept at sign-in from the account lookup's answer at `0.id`.

- Redirect URI: `<baseUrl>/callback/jira`.
- Scopes: `read:jira-work`, `read:jira-user`, `offline_access`.
- Refresh: `https://auth.atlassian.com/oauth/token`.
- Revoke: none declared.

## Operations

Use [the client](../modules/client.md) for raw requests via `api.json(path)`.
