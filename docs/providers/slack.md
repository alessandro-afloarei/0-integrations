# Slack

Generated from [`src/catalogue/slack.ts`](../../src/catalogue/slack.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `slack`, imported from `0-integrations/catalogue/slack`
- Categories: chat
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.slack.dev/authentication/installing-with-oauth
- Base URL: `https://{domain}/api`

## Sign-in

### OAuth 2

The person consents at `https://{domain}/oauth/v2/authorize`; the code is exchanged at `https://{domain}/api/oauth.v2.access`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `domain` | Slack instance | the app | `slack.com` | `slack.com`, `slack-gov.com` | slack.com, or slack-gov.com for GovSlack, an instance of Slack designed for U.S. public sector use, whose app is registered apart on api.slack-gov.com. |

- Scopes asked: `chat:write`, `chat:write.public`, `channels:read`, `groups:read`.
- Refresh: a grant with a refresh token is refreshed at `https://{domain}/api/oauth.v2.access`.
- Revoke: a call carrying the access token, `GET /auth.revoke`.

```ts
import { slack } from '0-integrations/catalogue/slack';

// In integrations({ ... }):
entries: [slack],
oauth: { slack: { client: { clientId, clientSecret }, values: { domain: "slack.com" } } },

// Redirect URI: https://app.example.com/api/integrations/callback/slack; the person starts with a form posted to https://app.example.com/api/integrations/connect/slack.
const api = await app.open(slack, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.

## Webhook

HMAC-SHA256 of `v0:{timestamp}:{body}`, hex, in the `x-slack-signature` header after `v0=`.
The timestamp, in the `x-slack-request-timestamp` header, is checked for age.
A handshake where `path=type equals=url_verification` holds is answered with the body's `challenge`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/slack` once `webhooks: { secrets: { slack: secret } }` holds the secret.
