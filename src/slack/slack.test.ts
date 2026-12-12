import { expect, test } from 'vitest';
import { slack } from '../catalogue/slack.js';
import recording from '../catalogue/slack.recording.json' with { type: 'json' };
import { client } from '../client.js';
import { GOOD_KEY, replay, type Recording } from '../kit.test-support.js';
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

test('the catalogue and Slack helpers share the selected workspace, continue past empty pages and report truncation', async () => {
  const { fetch, calls } = fakeFetch([
    { method: 'GET', url: 'https://slack-gov.com/api/conversations.list', respond: request => {
      const { searchParams } = new URL(request.url);
      const page = Number(searchParams.get('cursor') ?? 1);
      const channels = page === 2 ? [] : [{ id: String(page), name: `room-${String(page)}` }, { id: 'skipped' }];
      return Response.json({ ok: true, channels, response_metadata: { next_cursor: page === 6 ? '' : String(page + 1) } });
    } },
    { method: 'POST', url: 'https://slack-gov.com/api/chat.postMessage', respond: () => Response.json({ ok: true, ts: '123.456' }) },
  ]);
  const api = client(slack, { token: 'government', values: { domain: 'slack-gov.com' }, fetch });
  const helper = slackClient(api);
  const listed = await helper.channels();
  expect([listed.items.map(channel => channel.id), listed.skipped, listed.channelsCut, calls.length])
    .toEqual([['1', '3', '4', '5'], Array<string>(4).fill('skipped'), true, 5]);
  expect(Object.fromEntries(new URL(calls[0]?.url ?? '').searchParams)).toEqual({ types: 'public_channel,private_channel', limit: '200', exclude_archived: 'true' });
  const message = { channel: 'C1', text: 'test', blocks: [{ type: 'divider' }], unfurl_links: false };
  expect(await helper.postMessage(message)).toEqual({ ts: '123.456' });
  expect(JSON.parse(calls.at(-1)?.body ?? '')).toEqual(message);
  const all = [];
  for await (const channel of api.conversations.list()) all.push(channel.id);
  expect(all).toEqual(['1', '3', '4', '5', '6']);
});

test('Slack replays the documented list parameters and an encoded cursor', async () => {
  const api = slackClient({ token: GOOD_KEY, fetch: replay(recording as Recording, 'good') });
  expect(await api.channels()).toEqual({ items: [data.channels[1], data.channels[0]], skipped: [], channelsCut: false });
});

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
