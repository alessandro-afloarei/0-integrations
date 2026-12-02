# Jira

Generated from [`src/catalogue/jira.ts`](../../src/catalogue/jira.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `jira`, imported from `0-integrations/catalogue/jira`
- Categories: tasks
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.atlassian.com/cloud/jira/platform/oauth-2-3lo-apps/
- Base URL: `https://api.atlassian.com/ex/jira/{cloudId}`

## Sign-in

### OAuth 2

The person consents at `https://auth.atlassian.com/authorize`; the code is exchanged at `https://auth.atlassian.com/oauth/token`.

- Scopes asked: `read:jira-work`, `read:jira-user`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://auth.atlassian.com/oauth/token`.
- Revoke: none declared.

```ts
import { jira } from '0-integrations/catalogue/jira';

// In integrations({ ... }):
entries: [jira],
oauth: { jira: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/jira; the person starts with a form posted to https://app.example.com/api/integrations/connect/jira.
const api = await app.open(jira, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.
