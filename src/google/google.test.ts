import { expect, test } from 'vitest';
import calendarRecording from '../catalogue/google.calendar.recording.json' with { type: 'json' };
import mailRecording from '../catalogue/google.mail.recording.json' with { type: 'json' };
import { google } from '../catalogue/google.js';
import { finishConnect, startConnect } from '../connect.js';
import { GOOD_KEY, providerKit, type Recording } from '../kit.test-support.js';
import { KIT_MAILBOX, kitMailbox } from '../mailbox/kit.test-support.js';
import { refreshGrant, revokeGrant } from '../oauth.js';
import { fakeFetch } from '../testing.js';
import { fakeGoogle } from './fake.js';
import { googleMailbox } from './google.js';
import { googleCalendarScenario, googleMailScenario, KIT_CLIENT, KIT_REDIRECT, kitGoogle } from './scenario.test-support.js';

providerKit(googleMailScenario, { recording: mailRecording as Recording, fake: kitGoogle() });
providerKit(googleCalendarScenario, { recording: calendarRecording as Recording, fake: kitGoogle() });

test('Google OAuth 2 PKCE sign-in, refresh, revoke, mailbox identify & thread body decoding', async () => {
  const { fetch } = fakeFetch(fakeGoogle({ client: KIT_CLIENT, redirectUri: KIT_REDIRECT, signIn: () => KIT_MAILBOX, mailboxes: () => kitMailbox }));
  const started = await startConnect(google, { clientId: KIT_CLIENT.clientId, redirectUri: KIT_REDIRECT, state: 'st1' });
  const consent = await fetch(started.url);
  const code = new URL(consent.headers.get('location') ?? '').searchParams.get('code') ?? '';
  const conn = await finishConnect(google, { client: KIT_CLIENT, code, redirectUri: KIT_REDIRECT, codeVerifier: started.codeVerifier, fetch, onRevokeFailed: () => undefined });
  expect(conn.account).toEqual({ id: KIT_MAILBOX, name: KIT_MAILBOX });

  const refreshed = await refreshGrant(google, KIT_CLIENT, conn.secret.refreshToken ?? '', { fetch });
  expect(refreshed.accessToken).toBeTruthy();
  await expect(revokeGrant(google, { client: KIT_CLIENT, accessToken: refreshed.accessToken, refreshToken: refreshed.refreshToken, fetch })).resolves.toBeUndefined();

  const mb = googleMailbox({ token: () => Promise.resolve(GOOD_KEY), fetch: fakeFetch(kitGoogle()).fetch });
  expect(await mb.identify()).toEqual({ email: KIT_MAILBOX });
  expect((await mb.thread('conv-1', {})).items[0]).toMatchObject({ id: 'msg-1', body: '<p>Message 1</p>' });
  const quota = fakeFetch([{ url: /^https:\/\/gmail\.googleapis\.com\//u, respond: () => Response.json({ error: { code: 403, errors: [{ reason: 'userRateLimitExceeded' }] } }, { status: 403 }) }]);
  await expect(googleMailbox({ token: () => Promise.resolve(GOOD_KEY), fetch: quota.fetch }).identify()).rejects.toMatchObject({ code: 'rate_limited' });
});

test('Google Calendar names the conference provider from the link, the solution, then its name', async () => {
  const event = (id: string, conference: object) => ({ id, created: '2026-01-01T00:00:00Z', updated: '2026-01-01T00:00:00Z',
    start: { dateTime: '2026-01-01T10:00:00Z' }, end: { dateTime: '2026-01-01T10:30:00Z' }, organizer: { email: 'org@example.test' }, ...conference });
  const joined = (uri: string, conferenceSolution?: object) => ({ conferenceData: { conferenceSolution, entryPoints: [{ entryPointType: 'video', uri }] } });
  const { fetch } = fakeFetch([{ url: /\/calendars\/primary\/events/u, respond: () => Response.json({ items: [
    event('hangout', { hangoutLink: 'https://meet.google.com/abc' }),
    event('meet host', joined('https://meet.google.com/abc')),
    event('meet solution', joined('https://example.test/abc', { key: { type: 'hangoutsMeet' } })),
    event('zoom', joined('https://us02web.zoom.us/j/1', { name: 'Zoom Meeting' })),
    event('lookalike', joined('https://evilzoom.us/j/1')),
    event('named', joined('https://webex.example.test/1', { name: 'Webex' })),
    event('none', {}),
  ] }) }]);
  const { items } = await googleMailbox({ token: () => Promise.resolve(GOOD_KEY), fetch })
    .events('primary', { start: '2026-01-01T00:00:00Z', end: '2026-01-02T00:00:00Z' });
  expect(items.map(({ id, conference }) => [id, conference?.provider])).toEqual([['hangout', 'google_meet'], ['meet host', 'google_meet'],
    ['meet solution', 'google_meet'], ['zoom', 'zoom'], ['lookalike', 'unknown'], ['named', 'webex'], ['none', undefined]]);
});
