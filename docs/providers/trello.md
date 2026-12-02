# Trello

Generated from [`src/catalogue/trello.ts`](../../src/catalogue/trello.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `trello`, imported from `0-integrations/catalogue/trello`
- Categories: tasks
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.atlassian.com/cloud/trello/guides/rest-api/oauth-2-confidential-client-usage/
- Base URL: `https://api.trello.com/1`

## Sign-in

### OAuth 2

The person consents at `https://auth.atlassian.com/authorize`; the code is exchanged at `https://auth.atlassian.com/oauth/token`.

- Scopes asked: `read:member:trello`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://auth.atlassian.com/oauth/token`.
- Revoke: none declared.

```ts
import { trello } from '0-integrations/catalogue/trello';

// In integrations({ ... }):
entries: [trello],
oauth: { trello: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/trello; the person starts with a form posted to https://app.example.com/api/integrations/connect/trello.
const api = await app.open(trello, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person |  |  |  |
| `apiToken` | Token | the person, secret |  |  |  |

```ts
import { trello } from '0-integrations/catalogue/trello';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(trello, 'key')],

// The person's form posts { secret: { apiToken }, values: { apiKey } } to https://app.example.com/api/integrations/connect/trello.
const api = await app.open(trello, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.
