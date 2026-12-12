# Slack

Use a saved connection to list channels or post messages. The specialist client uses the connection's instance and credential management.

```ts
import { slack } from '0-integrations/catalogue/slack';
import { slackClient } from '0-integrations/slack';

const api = await app.open(slack, connectionId, owner);
if (!api) throw new Error('Connection unavailable');
const { items, skipped, channelsCut } = await slackClient(api).channels();
```

Check `channelsCut` before treating the list as complete. For all pages use `api.conversations.list({ types: 'public_channel,private_channel' })` with `for await`. The client also exposes `api.chat.postMessage({ channel, text })`. The original `slackClient({ token, fetch })` constructor targets commercial `slack.com`.

## OAuth 2 & client

- **Connect:** Use `startConnect(slack, ...)` and `finishConnect(slack, ...)` from `0-integrations/connect` with `slack` from `0-integrations/catalogue/slack`. Defaults to `slack.com`; for GovSlack, pass `values: { domain: 'slack-gov.com' }` (with an app registered on `api.slack-gov.com`) and call it through the generic [`client`](client.md) with those saved `values`. Account info and `values.botUserId` (when present) are read from the token response, while `values.domain` records the selected instance.
- **Channels:** `slackClient` lists up to 5 pages of 200 channels (`{ items, skipped, channelsCut }`) with a workspace token.
- **Revoke:** Pass the connection's saved `values`: `revokeGrant(slack, { accessToken, fetch, values })` (for example `{ domain: 'slack.com' }` or `{ domain: 'slack-gov.com' }`). Already-gone tokens resolve cleanly; expired/revoked tokens on API/refresh calls throw `GrantRevoked`.

## Webhooks

The handler uses the Events API's `event_id` for retries. Signed payloads without an ID still reach the callback.

Use [`challengeAnswer`](webhooks.md#receiving-a-delivery) first (answers `url_verification` after checking signature), then `verifyWebhook(slack.webhook, request, signingSecret)` (`X-Slack-Signature` + 5-minute `X-Slack-Request-Timestamp`).

## Fake (`0-integrations/slack/fake`)

`fakeSlack` requires a registered absolute `redirectUri` and issues single-use codes bound to that client and callback.
