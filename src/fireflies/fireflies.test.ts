import { expect, test } from 'vitest';
import { fireflies } from '../catalogue/fireflies.js';
import { fakeDelivery, fakeFetch } from '../testing.js';
import { verifyWebhook } from '../webhooks.js';
import { FirefliesTranscriptError } from './errors.js';
import { fakeFireflies } from './fake.js';
import { changedTranscripts, firefliesClient, parseWebhook } from './fireflies.js';

const sample = {
  id: 'tr-1', title: 'Kickoff', date: Date.UTC(2026, 9, 1, 10, 0), duration: 15,
  meeting_link: 'https://meet.google.com/abc', calendar_id: 'cal-1', cal_id: null, is_live: false,
  meeting_info: { summary_status: 'processed' },
  participants: ['ada@co.test'], speakers: [{ id: 1, name: 'Ada' }],
  sentences: [{ speaker_id: 1, speaker_name: 'Ada', text: 'Hello team', start_time: 1.5 }],
};

test('Fireflies client reads user, lists/searches/normalizes transcripts, and verifies webhooks', async () => {
  const { fetch } = fakeFetch(fakeFireflies({
    account: key => (key === 'ff-key' ? { user: { userId: 'u1', email: 'ada@co.test', name: 'Ada' }, transcripts: [sample] } : null),
  }));
  const client = firefliesClient({ apiKey: 'ff-key', fetch });
  expect(await client.user()).toEqual({ userId: 'u1', email: 'ada@co.test', name: 'Ada' });
  const pages = [];
  for await (const page of changedTranscripts(client, { userId: 'u1', fromDate: Date.UTC(2026, 9, 1), toDate: Date.UTC(2026, 9, 2) })) pages.push(...page.items);
  expect(pages.map(i => i.id)).toEqual(['tr-1']);
  expect((await client.search({ userId: 'u1', keyword: 'hello', limit: 10 })).items.map(i => i.id)).toEqual(['tr-1']);
  expect(await client.transcript('tr-1')).toMatchObject({ id: 'tr-1', title: 'Kickoff', sentences: [{ text: 'Hello team' }] });
  expect(await client.transcript('missing')).toBeNull();

  await expect(firefliesClient({ apiKey: 'bad', fetch }).user()).rejects.toMatchObject({ code: 'rejected' });
  expect(new FirefliesTranscriptError('sentences.0.text').path).toBe('sentences.0.text');
  expect(new FirefliesTranscriptError('bad path!').path).toBe('transcript');

  expect(parseWebhook({ meeting_id: 'tr-1', event: 'Transcription completed', timestamp: 1700000000 })).toMatchObject({ meeting_id: 'tr-1' });
  expect(parseWebhook({})).toBeNull();
  const { secret, request } = fakeDelivery(fireflies.webhook, { url: 'https://app.test/wh', body: { meeting_id: 'tr-1', event: 'done', timestamp: 1 } });
  expect(verifyWebhook(fireflies.webhook, { method: request.method, url: request.url, headers: request.headers, rawBody: new Uint8Array(await request.arrayBuffer()) }, secret)).toBe(true);
});
