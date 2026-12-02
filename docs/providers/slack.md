# Slack

Generated from [`src/catalogue/slack.ts`](../../src/catalogue/slack.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.slack.dev/authentication/installing-with-oauth>
- Id: `slack`, imported from `0-integrations/catalogue/slack`
- Categories: chat
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{domain}/api`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.slack` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### OAuth 2

The person consents at `https://{domain}/oauth/v2/authorize`; the code is exchanged at `https://{domain}/api/oauth.v2.access`; the access token is sent on every call as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `domain` | Slack instance | the app (pin it in `oauth.slack.values`) | `slack.com` | `slack.com`, `slack-gov.com` | slack.com, or slack-gov.com for GovSlack, an instance of Slack designed for U.S. public sector use, whose app is registered apart on api.slack-gov.com. |

- `{botUserId}`: kept at sign-in from the token answer's `bot_user_id`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/slack`.
- Scopes asked: `chat:write`, `chat:write.public`, `channels:read`, `groups:read`.
- Refresh: a grant with a refresh token is refreshed at `https://{domain}/api/oauth.v2.access`.
- Revoke: a call carrying the access token, `GET /auth.revoke`.

## Operations

None declared: `api.json(path)` calls the provider.

## Webhook

HMAC-SHA256 of `v0:{timestamp}:{body}`, hex, in the `x-slack-signature` header after `v0=`.
The timestamp, in the `x-slack-request-timestamp` header, is checked for age.
A handshake when the body's `type` is `url_verification` is answered with the body's `challenge`.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/slack`.
