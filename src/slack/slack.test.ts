import { expect, test } from 'vitest';
import { slack } from '../catalogue/slack.js';
import { revokeGrant } from '../oauth.js';
import { fakeFetch } from '../testing.js';
import { fakeSlack } from './fake.js';
import { slackClient } from './slack.js';

const data = {
  redirectUri: 'https://app.test/api/integrations/slack/callback',
  team: { id: 'T1', name: 'Acme' }, botUserId: 'U1',
  channels: [{ id: 'C1', name: 'general', isPrivate: false }, { id: 'G1', name: 'deals', isPrivate: true }],
  deniedChannels: ['C0GONE'],
};

test('Slack client lists channels, posts messages, maps HTTP-200 errors, and revokes', async () => {
  const { fetch } = fakeFetch(fakeSlack(data));
  const api = slackClient({ token: 'xoxb-fixture', fetch });
  expect(await api.channels()).toEqual({ items: [data.channels[1], data.channels[0]], skipped: [], channelsCut: false });
  expect((await api.postMessage({ channel: 'C1', text: 'hi', unfurl_links: false })).ts).toMatch(/^\d+\.000100$/u);
  await expect(api.postMessage({ channel: 'C0GONE', text: 'hi' })).rejects.toMatchObject({ code: 'request_failed', status: 200, detail: 'channel_not_found' });
  await expect(revokeGrant(slack, { accessToken: 'xoxb-fixture', fetch, values: { domain: 'slack.com' } })).resolves.toBeUndefined();

  const limited = fakeFetch([{ url: /^https:\/\/slack\.com\/api\//u, respond: () => new Response('limited', { status: 429, headers: { 'Retry-After': '30' } }) }]);
  await expect(slackClient({ token: 'xoxb-1', fetch: limited.fetch }).postMessage({ channel: 'C1', text: 'hi' })).rejects.toMatchObject({ code: 'rate_limited', status: 429 });
});
