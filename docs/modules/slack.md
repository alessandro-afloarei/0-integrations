# Slack

`slackClient` (`0-integrations/slack`) lists workspace channels on top of a saved connection (reusing its instance and token management):

```ts
import { slack } from '0-integrations/catalogue/slack';
import { slackClient } from '0-integrations/slack';

const api = await app.open(slack, connectionId, owner);
if (!api) throw new Error('Connection unavailable');
const { items, skipped, channelsCut } = await slackClient(api).channels();
```

- **Channels & messages:** `slackClient(api).channels()` reads up to 5 pages of 200 channels (check `channelsCut`). For all pages use `for await` on `api.conversations.list({ types: 'public_channel,private_channel' })`; post with `api.chat.postMessage({ channel, text })`. Passing `{ token, fetch }` directly targets commercial `slack.com`.
- **GovSlack & revoke:** Pass `values: { domain: 'slack-gov.com' }` at connect time and keep passing saved `values` to `client` and `revokeGrant`. Already-gone tokens resolve cleanly; revoked tokens throw `GrantRevoked`.
- **Webhooks:** Handler deduplicates on `event_id`. Directly: call [`challengeAnswer`](webhooks.md#receiving-a-delivery) first (verifies signature before answering `url_verification`), then `verifyWebhook(slack.webhook, request, signingSecret)`.
- **Fake (`0-integrations/slack/fake`):** `fakeSlack` requires a registered absolute `redirectUri` and issues single-use codes.
