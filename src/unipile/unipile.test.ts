import { expect, test } from 'vitest';
import calendarRecording from '../catalogue/unipile.calendar.recording.json' with { type: 'json' };
import mailRecording from '../catalogue/unipile.mail.recording.json' with { type: 'json' };
import { GOOD_KEY, providerKit, type Recording } from '../kit.test-support.js';
import { fakeFetch } from '../testing.js';
import { fakeUnipile } from './fake.js';
import { KIT_ACCOUNT, unipileCalendarScenario, unipileMailScenario } from './scenario.test-support.js';
import { unipileClient, unipileMailbox, type UnipileCalendar, type UnipileChat, type UnipileEmail, type UnipileEvent, type UnipileMessage, type UnipileUser } from './unipile.js';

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

const accountId = 'acc_test/a';
const api = 'https://api.unipile.com/v2/acc_test%2Fa';
const timestamp = '2026-11-03T08:00:00.000Z';
const peer: UnipileUser = { id: 'peer/1', type: 'individual', display_name: 'Example Peer', profile_url: 'https://example.test/peer', public_identifier: 'peer' };
const owner: UnipileUser = { ...peer, id: 'owner', display_name: 'Example Owner', profile_url: null, public_identifier: null };
const direct: UnipileChat = {
  id: 'direct/a?', provider: 'whatsapp', type: '1to1', is_group: false, is_channel: false, is_1to1: true,
  user_id: peer.id, user: null, participants_count: null, disappearing_messages_timer: 'seen', created_at: timestamp, last_message_timestamp: timestamp,
};
const group: UnipileChat = { ...direct, id: 'group/b', type: 'group', is_group: true, is_1to1: false, user_id: null, participants_count: 2,
  last_message_timestamp: '2026-11-02T08:00:00.000Z' };
const channel: UnipileChat = { ...group, id: 'channel', type: 'channel', is_group: false, is_channel: true, participants_count: null, last_message_timestamp: null };
const message: UnipileMessage = {
  id: 'message-1', chat_id: direct.id, provider: direct.provider, timestamp, sender_id: peer.id, sender: peer, text: 'Example message',
  is_sender: false, is_event: false, event_type: null, is_hidden: false, is_deleted: false, is_edited: true, is_forwarded: true,
  is_disappearing: true, expires_at: '2026-11-04T08:00:00.000Z', view_mode: 'once',
};
const notice: UnipileMessage = {
  ...message, id: 'notice-2', timestamp: '2026-11-02T08:00:00.000Z', sender_id: owner.id, sender: null, text: null,
  is_sender: true, is_event: true, event_type: 9, is_hidden: true, is_deleted: true, is_edited: false, is_forwarded: false,
  is_disappearing: null, expires_at: null, view_mode: null,
};
const members = [{ user: owner, is_self: true }, { user: peer, is_self: false }];
const role = { company: { id: null, name: 'Example Company', public_identifier: null, profile_url: 'https://example.test/company' },
  job_title: 'Engineer', started_on: '01/01/2025', ended_on: null };
const profile = { ...peer, provider: 'linkedin', specifics: { experience: [role] } };
const post = { id: 'post/1', share_url: 'https://example.test/post/1', text: 'Example post', created_at: timestamp, is_repost: true, author: peer };
const comment = { id: 'comment-1', thread_id: null, text: 'Reply', created_at: timestamp, is_sender: true, author: owner };
const reaction = { value: 'LIKE', is_sender: false, sender: peer, created_at: null };

function activityClient(provider: 'whatsapp' | 'linkedin') {
  const { fetch, calls } = fakeFetch(fakeUnipile({
    company, posts, apiKey: GOOD_KEY, accounts: id => id === accountId ? { provider, createdAt: timestamp, userId: owner.id } : null,
    hostedConsent: { consentUrl: 'https://consent.example.test', redirectUris: ['https://app.example.test/return'],
      accountId: signIn => { expect(signIn.providers).toEqual([provider]); return accountId; } },
    activity: () => provider === 'whatsapp' ? { chats: [
      channel, { ...group, participants: members },
      { ...direct, messages: [notice, message, { ...notice, id: 'earlier', timestamp: '2026-11-01T08:00:00.000Z' }] },
    ] } : { profiles: [profile], ownPosts: [{ ...post, comments: [comment], reactions: [reaction] }] },
  }));
  return { client: unipileClient({ apiKey: GOOD_KEY, fetch }), fetch, calls };
}

test('hosted WhatsApp sign-in and reconnect keep account and provider user IDs distinct', async () => {
  const { client, fetch, calls } = activityClient('whatsapp');
  const link = { redirectUri: 'https://app.example.test/return', expiresOn: new Date(Date.now() + 60_000).toISOString() };
  for (const choice of [{ providers: ['whatsapp'] as const, state: 'new' }, { accountId, state: 'again' }]) {
    const response = await fetch(await client.authLink({ ...link, ...choice }));
    expect(Object.fromEntries(new URL(response.headers.get('location') ?? '').searchParams)).toEqual({ account_id: accountId, provider: 'whatsapp', state: choice.state });
  }
  expect(await client.account(accountId)).toEqual({ provider: 'whatsapp', userId: owner.id, email: null, scopes: [], createdAt: timestamp });
  expect(calls.at(-1)?.url).toBe('https://api.unipile.com/v2/accounts/acc_test%2Fa');
});

test('metadata keeps group and channel flags and direct user_id without fetching or exposing messages', async () => {
  const { client, calls } = activityClient('whatsapp');
  expect(await client.chats(accountId, {})).toEqual({ items: [direct, group, channel], skipped: [], cursor: null });
  expect(await client.chats(accountId, { type: '1to1', after: '2026-11-03T08:00:00+01:00', limit: 3 })).toEqual({ items: [direct], skipped: [], cursor: null });
  expect(await client.chat(accountId, direct.id)).toEqual(direct);
  expect(calls.map(call => call.url)).toEqual([
    `${api}/chats?limit=20`,
    `${api}/chats?type=1to1&after=2026-11-03T07%3A00%3A00.000Z&limit=3`,
    `${api}/chats/direct%2Fa%3F`,
  ]);
  expect(await client.participants(accountId, group.id, {})).toEqual({ items: members, skipped: [], cursor: null });
  expect(calls.at(-1)?.url).toBe(`${api}/chats/group%2Fb/participants?limit=20`);
  await expect(client.participants(accountId, direct.id, {})).rejects.toMatchObject({ status: 400 });
  await expect(client.chat('other', direct.id)).rejects.toMatchObject({ code: 'not_found' });
});

test('a direct chat lookup rejects a different chat and skips its messages without returning their text', async () => {
  const forwarded = { ...message, forwarded: { object: 'ForwardedMessage' } };
  const foreign = { ...forwarded, id: 'foreign', chat_id: group.id, text: 'Private group message' };
  const { fetch } = fakeFetch([
    { url: `${api}/chats/direct%2Fa%3F`, respond: () => Response.json(group) },
    { url: `${api}/chats/direct%2Fa%3F/messages`, respond: () => Response.json({ data: [foreign, forwarded], next_cursor: 'more' }) },
  ]);
  const client = unipileClient({ apiKey: 'key', fetch });
  await expect(client.chat(accountId, direct.id)).rejects.toMatchObject({ code: 'invalid_response' });
  expect(await client.messages(accountId, direct.id, {})).toEqual({ items: [message], skipped: ['foreign'], cursor: 'cursor:more' });
});

test.each(['', '   ', '.', '..'])('rejects invalid activity identifiers %j before fetch', async id => {
  const { client, calls } = activityClient('linkedin');
  await expect(client.chats(id, {})).rejects.toThrow('id_invalid');
  await expect(client.chat(accountId, id)).rejects.toThrow('id_invalid');
  await expect(client.participants(accountId, id, {})).rejects.toThrow('id_invalid');
  await expect(client.messages(accountId, id, {})).rejects.toThrow('id_invalid');
  await expect(client.profile(accountId, id)).rejects.toThrow('id_invalid');
  await expect(client.postComments(accountId, id, {})).rejects.toThrow('id_invalid');
  await expect(client.postReactions(accountId, id, {})).rejects.toThrow('id_invalid');
  expect(calls).toHaveLength(0);
});

test('messages preserve event, sender, forwarding and disappearing evidence and resume with the cursor alone', async () => {
  const { client, calls } = activityClient('whatsapp');
  const query = { after: '2026-11-01T09:00:00+01:00', limit: 1 };
  const first = await client.messages(accountId, direct.id, query);
  expect(first).toEqual({ items: [message], skipped: [], cursor: 'cursor:cursor-1' });
  expect(await client.messages(accountId, direct.id, { ...query, cursor: first.cursor ?? undefined })).toEqual({ items: [notice], skipped: [], cursor: null });
  expect(calls.map(call => call.url)).toEqual([
    `${api}/chats/direct%2Fa%3F/messages?after=2026-11-01T08%3A00%3A00.000Z&limit=1`,
    `${api}/chats/direct%2Fa%3F/messages?limit=1&cursor=cursor-1`,
  ]);
});

test('message wrappers and attachments stay private, and invalid timestamps are reported by ID', async () => {
  const { fetch } = fakeFetch([{ url: `${api}/chats/direct%2Fa%3F/messages`, respond: () => Response.json({ total_count: 2, data: [
    { ...message, is_forwarded: undefined, forwarded: { object: 'ForwardedMessage', text: 'Omit', attachments: [] },
      quoted: { text: 'Omit' }, attachments: [{ name: 'Omit' }] },
    { ...message, id: 'broken', timestamp: 'yesterday' },
  ] }) }]);
  const client = unipileClient({ apiKey: GOOD_KEY, fetch });
  expect(await client.messages(accountId, direct.id, {})).toEqual({ items: [message], skipped: ['broken'], cursor: null });
});

test('read only LinkedIn experience, owner posts, comments and undated reactions', async () => {
  const { client, calls } = activityClient('linkedin');
  expect(await client.profile(accountId, peer.id)).toEqual(profile);
  expect(await client.ownPosts(accountId, { limit: 2 })).toEqual({ items: [post], skipped: [], cursor: null });
  expect(await client.postComments(accountId, post.id, {})).toEqual({ items: [comment], skipped: [], cursor: null });
  expect(await client.postReactions(accountId, post.id, {})).toEqual({ items: [reaction], skipped: [], cursor: null });
  expect(calls.map(call => [call.method, call.url])).toEqual([
    ['GET', `${api}/users/peer%2F1?with_sections=linkedin_experience`],
    ['GET', `${api}/users/me/posts?limit=2`],
    ['GET', `${api}/posts/post%2F1/comments?limit=20`],
    ['GET', `${api}/posts/post%2F1/reactions?limit=20`],
  ]);
});

test('raw metadata and profile responses strip incidental content and keep missing experience distinct from an empty list', async () => {
  const { fetch, calls } = fakeFetch([
    { url: `${api}/chats/direct%2Fa%3F`, respond: () => Response.json({
      ...direct, user: { ...peer, description: 'Omit' }, last_message: { text: 'Omit' }, participants: members,
    }) },
    { url: `${api}/users/peer%2F1`, respond: () => Response.json({ ...peer, provider: 'linkedin', emails: ['peer@example.test'],
      specifics: { notify_visit_token: 'omit', experience: [{ ...role, description: 'Omit', ended_on: undefined }] } }) },
    { url: `${api}/users/missing`, respond: () => Response.json({ ...profile, specifics: {} }) },
    { url: `${api}/users/null`, respond: () => Response.json({ ...profile, specifics: null }) },
    { url: `${api}/users/empty`, respond: () => Response.json({ ...profile, specifics: { experience: [] } }) },
    { url: `${api}/users/public`, respond: () => Response.json({ ...profile, specifics: {
      experience: [{ ...role, company: { id: null, public_identifier: 'example-company' } }],
    } }) },
  ]);
  const client = unipileClient({ apiKey: GOOD_KEY, fetch });
  expect(await client.chat(accountId, direct.id)).toEqual({ ...direct, user: peer });
  expect(await client.profile(accountId, peer.id)).toEqual(profile);
  expect((await client.profile(accountId, 'missing')).specifics.experience).toBeNull();
  expect(await client.profile(accountId, 'null')).toEqual({ ...peer, provider: 'linkedin', specifics: { experience: null } });
  expect((await client.profile(accountId, 'empty')).specifics.experience).toEqual([]);
  const company = (await client.profile(accountId, 'public')).specifics.experience?.[0]?.company;
  expect(company?.public_identifier).toBe('example-company');
  expect(company).toMatchObject({ id: null, name: null, profile_url: null });
  expect(calls).toHaveLength(6);
});

test('offset pagination stops when the same chats return with changed previews, attachment URLs and order', async () => {
  const { fetch } = fakeFetch([{ url: `${api}/chats`, respond: request => {
    const offset = new URL(request.url).searchParams.get('offset') ?? '0';
    const data = [
      { ...direct, last_message: { object: 'MessagePreview', text: `Preview ${offset}` } },
      { ...group, last_message: { ...message, object: 'Message', chat_id: group.id, attachments: [{ url: `https://example.test/media/${offset}` }] } },
    ];
    return Response.json({ data: offset === '0' ? data : data.reverse() });
  } }]);
  const client = unipileClient({ apiKey: GOOD_KEY, fetch });
  const first = await client.chats(accountId, {});
  expect(first.items).toEqual([direct, group]);
  expect(first.cursor).toMatch(/^offset:2:/u);
  expect(await client.chats(accountId, { cursor: first.cursor ?? undefined })).toEqual({ items: [], skipped: [], cursor: null });
});

test('a chat alongside an unidentified row still stops a repeated page with a known total', async () => {
  const { fetch } = fakeFetch([{ url: `${api}/chats`, respond: request => {
    const text = new URL(request.url).searchParams.get('offset') ?? 'first';
    return Response.json({ data: [{ ...direct, last_message: { text } }, null], total_count: 6 });
  } }]);
  const client = unipileClient({ apiKey: GOOD_KEY, fetch });
  const first = await client.chats(accountId, { limit: 2 });
  expect(first).toMatchObject({ items: [direct], skipped: [null] });
  expect(first.cursor).toMatch(/^offset:2:/u);
  expect(await client.chats(accountId, { limit: 2, cursor: first.cursor ?? undefined })).toEqual({ items: [], skipped: [], cursor: null });
});

test('offset pages distinguish members and reactions by provider identity even without a row ID', async () => {
  const { fetch } = fakeFetch([
    { url: `${api}/chats/group%2Fb/participants`, respond: request => Response.json({ data: [members[new URL(request.url).searchParams.has('offset') ? 1 : 0]] }) },
    { url: `${api}/posts/post%2F1/reactions`, respond: request => {
      const offset = new URL(request.url).searchParams.get('offset');
      return Response.json({ data: [{ ...reaction, sender: offset === null ? peer : { ...owner, display_name: offset } }] });
    } },
  ]);
  const client = unipileClient({ apiKey: GOOD_KEY, fetch });
  const first = await client.participants(accountId, group.id, {});
  expect((await client.participants(accountId, group.id, { cursor: first.cursor ?? undefined })).items).toEqual([members[1]]);
  const initial = await client.postReactions(accountId, post.id, {});
  const next = await client.postReactions(accountId, post.id, { cursor: initial.cursor ?? undefined });
  expect(next.items[0]?.sender.id).toBe(owner.id);
  expect(await client.postReactions(accountId, post.id, { cursor: next.cursor ?? undefined })).toEqual({ items: [], skipped: [], cursor: null });
});

test.each([
  { identity: 'distinct nested IDs', malformed: [{ user: owner }, { user: peer }] },
  { identity: 'no IDs', malformed: [null, null] },
])('malformed participants with $identity do not hide the third offset page', async ({ malformed }) => {
  const third = { user: { ...peer, id: 'third' }, is_self: false };
  const rows = [...malformed, third];
  const { fetch, calls } = fakeFetch([{ url: `${api}/chats/group%2Fb/participants`, respond: request => {
    const offset = Number(new URL(request.url).searchParams.get('offset'));
    return Response.json({ data: rows.slice(offset, offset + 1), total_count: rows.length });
  } }]);
  const client = unipileClient({ apiKey: GOOD_KEY, fetch });
  const read = (cursor?: string | null) => client.participants(accountId, group.id, { limit: 1, cursor: cursor ?? undefined });
  const first = await read();
  const second = await read(first.cursor);
  expect(first.skipped).toEqual([null]);
  expect(second.skipped).toEqual([null]);
  expect(await read(second.cursor)).toEqual({ items: [third], skipped: [], cursor: null });
  expect(calls.map(call => new URL(call.url).searchParams.get('offset'))).toEqual([null, '1', '2']);
});

test('malformed reactions advance by sender and stop as display names change', async () => {
  const { fetch } = fakeFetch([{ url: `${api}/posts/post%2F1/reactions`, respond: request => {
    const offset = new URL(request.url).searchParams.get('offset');
    return Response.json({ data: [{ sender: offset === null ? peer : { ...owner, display_name: offset }, value: 'LIKE' }] });
  } }]);
  const client = unipileClient({ apiKey: GOOD_KEY, fetch });
  const first = await client.postReactions(accountId, post.id, {});
  const second = await client.postReactions(accountId, post.id, { cursor: first.cursor ?? undefined });
  expect(second.skipped).toEqual([null]);
  expect(await client.postReactions(accountId, post.id, { cursor: second.cursor ?? undefined })).toEqual({ items: [], skipped: [], cursor: null });
});

test('offsets count malformed rows and keep filters, while malformed envelopes and provider errors reject', async () => {
  const { fetch, calls } = fakeFetch([
    { url: `${api}/chats`, respond: request => new URL(request.url).searchParams.has('offset')
      ? Response.json({ type: 'api/invalid_parameters' }, { status: 400 })
      : Response.json({ data: [{ ...direct, user: undefined, last_message: { text: 'Omit' } }, { ...direct, id: 'bad', is_group: 0 }, null], total_count: 4 }) },
    { url: `${api}/chats/bad`, respond: () => Response.json({ id: 'bad' }) },
    { url: `${api}/chats/bad/messages`, respond: () => Response.json({ data: { id: 'bad' } }) },
    { url: `${api}/posts/bad/reactions`, respond: () => Response.json({ data: [{ value: 'LIKE' }], total_count: 1 }) },
  ]);
  const client = unipileClient({ apiKey: GOOD_KEY, fetch });
  const query = { after: timestamp, limit: 3 };
  const page = await client.chats(accountId, query);
  expect(page.items).toEqual([direct]);
  expect(page.skipped).toEqual(['bad', null]);
  await expect(client.chats(accountId, { ...query, cursor: page.cursor ?? undefined })).rejects.toMatchObject({ status: 400 });
  expect(calls.at(-1)?.url).toBe(`${api}/chats?after=2026-11-03T08%3A00%3A00.000Z&limit=3&offset=3`);
  await expect(client.chat(accountId, 'bad')).rejects.toMatchObject({ code: 'invalid_response' });
  await expect(client.messages(accountId, 'bad', {})).rejects.toMatchObject({ code: 'invalid_response' });
  expect(await client.postReactions(accountId, 'bad', {})).toEqual({ items: [], skipped: [null], cursor: null });
  await expect(client.ownPosts(accountId, { cursor: 'bad' })).rejects.toThrow('cursor_invalid');
  await expect(client.postComments(accountId, 'bad', { limit: 0 })).rejects.toThrow('limit_invalid');
  await expect(client.messages(accountId, 'bad', { after: '2026-01-01' })).rejects.toThrow('date_invalid');
});
