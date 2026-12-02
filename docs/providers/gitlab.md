# GitLab

Generated from [`src/catalogue/gitlab.ts`](../../src/catalogue/gitlab.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `gitlab`, imported from `0-integrations/catalogue/gitlab`
- Categories: code
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.gitlab.com/api/rest/authentication/
- Base URL: `https://{host}/api/v4`

## Sign-in

### OAuth 2

The person consents at `https://{host}/oauth/authorize`; the code is exchanged at `https://{host}/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | GitLab host | the person | `gitlab.com` |  | gitlab.com, or the host name of your own GitLab, with the port and relative URL its external URL has (gitlab.example.com:2443, example.com/gitlab), without https:// and without a port of 443. A server on plain HTTP, or with a certificate that is not publicly trusted, cannot connect. |
| `accessToken` | Personal access token | the person, secret |  |  |  |

- Scopes asked: `read_user`.
- Refresh: a grant with a refresh token is refreshed at `https://{host}/oauth/token`.
- Revoke: RFC 7009 at `https://{host}/oauth/revoke`, the refresh and access token.

```ts
import { gitlab } from '0-integrations/catalogue/gitlab';

// In integrations({ ... }):
entries: [gitlab],
oauth: { gitlab: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/gitlab; the person starts with a form posted to https://app.example.com/api/integrations/connect/gitlab.
const api = await app.open(gitlab, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | GitLab host | the person | `gitlab.com` |  | gitlab.com, or the host name of your own GitLab, with the port and relative URL its external URL has (gitlab.example.com:2443, example.com/gitlab), without https:// and without a port of 443. A server on plain HTTP, or with a certificate that is not publicly trusted, cannot connect. |
| `accessToken` | Personal access token | the person, secret |  |  |  |

```ts
import { gitlab } from '0-integrations/catalogue/gitlab';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(gitlab, 'key')],

// The person's form posts { secret: { accessToken }, values: { host } } to https://app.example.com/api/integrations/connect/gitlab.
const api = await app.open(gitlab, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.

## Webhook

Standard Webhooks: the secret base64, after an optional `whsec_`.
Each delivery is deduped on the `webhook-id` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/gitlab` once `webhooks: { secrets: { gitlab: secret } }` holds the secret.
