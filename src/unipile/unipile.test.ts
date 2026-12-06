import { expect, test } from 'vitest';
import calendarRecording from '../catalogue/unipile.calendar.recording.json' with { type: 'json' };
import mailRecording from '../catalogue/unipile.mail.recording.json' with { type: 'json' };
import { GOOD_KEY, providerKit, type Recording } from '../kit.test-support.js';
import { fakeFetch } from '../testing.js';
import { fakeUnipile } from './fake.js';
import { KIT_ACCOUNT, unipileCalendarScenario, unipileMailScenario } from './scenario.test-support.js';
import { unipileClient, unipileMailbox, type UnipileCalendar, type UnipileEmail, type UnipileEvent } from './unipile.js';

const day = (n: number) => `2026-11-${String(n).padStart(2, '0')}`;
const ana = { display_name: 'Ana Reis', identifier: 'ana@lumen.test' };
const lee = { display_name: 'Lee Park', identifier: 'lee@lumen.test' };
const email = (n: number): UnipileEmail => ({
  id: `mail-${String(n)}`, account_id: KIT_ACCOUNT, thread_id: `thread-${String(n)}`, message_id: `<m${String(n)}@lumen.test>`,
  provider_id: `mail-${String(n)}`, date: `${day(n)}T09:00:00.000Z`, role: 'inbox', folders: ['INBOX'], subject: `Lumen ${String(n)}`,
  body_plain: 'Hello', body: '<p>Hello</p>', from_attendee: ana, to_attendees: [lee], cc_attendees: [],
  in_reply_to: null, headers: [{ name: 'list-id', value: 'Lumen news <news.lumen.test>' }],
});
const calendars: UnipileCalendar[] = [
  { id: 'lee@lumen.test', name: 'Lee Park', is_primary: true, is_owned_by_user: true },
  { id: 'holidays', name: 'Holidays', is_primary: false, is_owned_by_user: false },
];
const event = (n: number): UnipileEvent => ({
  id: `event-${String(n)}`, ical_uid: `event-${String(n)}@google.com`, master_event_id: null, calendar_id: 'lee@lumen.test',
  created_at: `${day(1)}T08:00:00.000Z`, updated_at: `${day(n)}T08:00:00.000Z`, title: `Call ${String(n)}`, body: '', location: '',
  is_cancelled: false, is_all_day: false, start: { date_time: `${day(n)}T10:00:00.000Z`, time_zone: 'UTC' },
  end: { date_time: `${day(n)}T10:30:00.000Z`, time_zone: 'UTC' }, attendees: [],
  organizer: { email: 'lee@lumen.test', display_name: 'Lee Park' }, conference: null, event_type: 'default', transparency: 'opaque', visibility: 'public',
});
const six = [1, 2, 3, 4, 5, 6];
const mailbox = {
  emails: [...six.map(email), { ...email(7), role: 'drafts', folders: ['DRAFT'] }],
  calendars,
  events: [...six.map(event), { ...event(7), calendar_id: 'holidays' }],
};
const company = { id: 'co-1', name: 'Lumen', tagline: 'Bright', description: 'Desc', industry: ['SaaS'], headcount: 40, city: 'Paris', profileUrl: 'https://linkedin.com/company/lumen' };
const posts = [{ url: 'https://linkedin.com/p/1', text: 'Launch', createdAt: '2026-11-01T00:00:00.000Z', author: 'Lumen' }];
const fake = (hostedConsent?: Parameters<typeof fakeUnipile>[0]['hostedConsent']) => fakeUnipile({
  apiKey: GOOD_KEY,
  accounts: id => (id === KIT_ACCOUNT ? { createdAt: `${day(1)}T08:00:00.000Z`, provider: 'google', email: 'lee@lumen.test' } : null),
  company, posts, mailboxes: id => (id === KIT_ACCOUNT ? mailbox : null), ...(hostedConsent ? { hostedConsent } : {}),
});

providerKit(unipileMailScenario, { recording: mailRecording as Recording, fake: fake() });
providerKit(unipileCalendarScenario, { recording: calendarRecording as Recording, fake: fake() });

test('Unipile hosted connect, LinkedIn company/posts, mailbox reader & deleteAccount', async () => {
  const redirectUri = 'https://app.test/callback';
  const { fetch } = fakeFetch(fake({ consentUrl: 'https://fake.unipile.test/consent', redirectUris: [redirectUri], accountId: () => KIT_ACCOUNT }));
  const client = unipileClient({ apiKey: GOOD_KEY, fetch });
  const link = await client.authLink({ providers: ['google'], state: 'st1', redirectUri, expiresOn: new Date(Date.now() + 60_000).toISOString() });
  const consent = await fetch(link);
  expect(new URL(consent.headers.get('location') ?? '').searchParams.get('account_id')).toBe(KIT_ACCOUNT);

  expect(await client.account(KIT_ACCOUNT)).toMatchObject({ provider: 'google', email: 'lee@lumen.test' });
  expect(await client.company(KIT_ACCOUNT, 'co-1')).toEqual(company);
  expect(await client.posts(KIT_ACCOUNT, 'co-1', 5)).toEqual(posts);
  expect((await client.thread(KIT_ACCOUNT, 'thread-3')).items[0]?.id).toBe('mail-3');

  const mb = unipileMailbox(client, KIT_ACCOUNT);
  expect(await mb.identify()).toEqual({ email: 'lee@lumen.test' });
  expect((await mb.messages({ limit: 10 })).items.every(m => m.role !== 'drafts')).toBe(true);
  const cal = await mb.primaryCalendar();
  expect(cal?.id).toBe('lee@lumen.test');
  expect((await mb.events(cal?.id ?? '', { start: `${day(1)}T00:00:00.000Z`, end: `${day(10)}T00:00:00.000Z` })).items).toHaveLength(6);

  await client.deleteAccount(KIT_ACCOUNT);
  await expect(client.account(KIT_ACCOUNT)).rejects.toMatchObject({ code: 'not_found' });
});
