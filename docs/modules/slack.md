# Slack

`slackClient({ token, fetch })` (`0-integrations/slack`) lists channels and posts messages on commercial `slack.com` (hardcoded; takes no `values`).

## OAuth 2 & client

- **Connect:** Use `startConnect(slack, ...)` and `finishConnect(slack, ...)` from `0-integrations/connect` with `slack` from `0-integrations/catalogue/slack`. Defaults to `slack.com`; for GovSlack, pass `values: { domain: 'slack-gov.com' }` (with an app registered on `api.slack-gov.com`) and call it through the generic [`client`](client.md) with those saved `values`. Account info and `values.botUserId` (when present) are read from the token response, while `values.domain` records the selected instance.
- **Channels:** `slackClient` lists up to 5 pages of 200 channels (`{ items, skipped, channelsCut }`) with a workspace token.
- **Revoke:** Pass the connection's saved `values`: `revokeGrant(slack, { accessToken, fetch, values })` (for example `{ domain: 'slack.com' }` or `{ domain: 'slack-gov.com' }`). Already-gone tokens resolve cleanly; expired/revoked tokens on API/refresh calls throw `GrantRevoked`.

## Webhooks

Use [`challengeAnswer`](webhooks.md#receiving-a-delivery) first (answers `url_verification` after checking signature), then `verifyWebhook(slack.webhook, request, signingSecret)` (`X-Slack-Signature` + 5-minute `X-Slack-Request-Timestamp`).

## Fake (`0-integrations/slack/fake`)

`fakeSlack` requires a registered absolute `redirectUri` and issues single-use codes bound to that client and callback.
