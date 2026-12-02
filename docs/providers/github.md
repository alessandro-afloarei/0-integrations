# GitHub

Generated from [`src/catalogue/github.ts`](../../src/catalogue/github.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `github`, imported from `0-integrations/catalogue/github`
- Categories: code
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.github.com/en/rest/authentication/authenticating-to-the-rest-api
- Base URL: `https://api.github.com`

## Sign-in

### OAuth 2

The person consents at `https://github.com/login/oauth/authorize`; the code is exchanged at `https://github.com/login/oauth/access_token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  |  |

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://github.com/login/oauth/access_token`.
- Revoke: a request the app's OAuth client signs, `DELETE https://api.github.com/applications/{clientId}/token`, with the access token.

```ts
import { github } from '0-integrations/catalogue/github';

// In integrations({ ... }):
entries: [github],
oauth: { github: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/github; the person starts with a form posted to https://app.example.com/api/integrations/connect/github.
const api = await app.open(github, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  |  |

```ts
import { github } from '0-integrations/catalogue/github';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(github, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/github.
const api = await app.open(github, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.
