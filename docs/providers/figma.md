# Figma

Generated from [`src/catalogue/figma.ts`](../../src/catalogue/figma.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `figma`, imported from `0-integrations/catalogue/figma`
- Categories: design
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.figma.com/docs/rest-api/oauth-apps/
- Base URL: `https://api.figma.com/v1`

## Sign-in

### OAuth 2

The person consents at `https://www.figma.com/oauth`; the code is exchanged at `https://api.figma.com/v1/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | For your own Figma account: generate it under Settings, then Security, with the current_user:read scope. |

- Scopes asked: `current_user:read`.
- Refresh: a grant with a refresh token is refreshed at `https://api.figma.com/v1/oauth/refresh`.
- Revoke: none declared.

```ts
import { figma } from '0-integrations/catalogue/figma';

// In integrations({ ... }):
entries: [figma],
oauth: { figma: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/figma; the person starts with a form posted to https://app.example.com/api/integrations/connect/figma.
const api = await app.open(figma, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | For your own Figma account: generate it under Settings, then Security, with the current_user:read scope. |

```ts
import { figma } from '0-integrations/catalogue/figma';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(figma, 'key')],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/figma.
const api = await app.open(figma, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.
