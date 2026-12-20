import { expect, test } from 'vitest';
import calendarRecording from '../catalogue/microsoft.calendar.recording.json' with { type: 'json' };
import mailRecording from '../catalogue/microsoft.mail.recording.json' with { type: 'json' };
import { microsoft } from '../catalogue/microsoft.js';
import { client } from '../client.js';
import { finishConnect, startConnect } from '../connect.js';
import { GrantRevoked } from '../errors.js';
import { providerKit, type Recording } from '../kit.test-support.js';
import { KIT_MAILBOX, kitMailbox } from '../mailbox/kit.test-support.js';
import { refreshGrant } from '../oauth.js';
import { fakeFetch } from '../testing.js';
import { fakeMicrosoft, userId } from './fake.js';
import { graphMailbox } from './microsoft.js';
import { graphCalendarScenario, graphMailScenario, KIT_CLIENT, KIT_REDIRECT, kitMicrosoft } from './scenario.test-support.js';

providerKit(graphMailScenario, { recording: mailRecording as Recording, fake: kitMicrosoft() });
providerKit(graphCalendarScenario, { recording: calendarRecording as Recording, fake: kitMicrosoft() });

test('a Graph reader uses an authenticated catalogue client and preserves the UTC event preference across pages', async () => {
  const next = 'https://graph.microsoft.com/v1.0/me/calendarView?skiptoken=two';
  const { fetch, calls } = fakeFetch([
    { url: 'https://graph.microsoft.com/v1.0/me', respond: () => Response.json({ mail: 'user@example.test' }) },
    { url: 'https://graph.microsoft.com/v1.0/me/calendars/primary/calendarView', respond: () => Response.json({ value: [], '@odata.nextLink': next }) },
    { url: 'https://graph.microsoft.com/v1.0/me/calendarView', respond: () => Response.json({ value: [] }) },
  ]);
  const reader = graphMailbox(client(microsoft, { token: 'graph', fetch }));
  const query = { start: '2026-01-01T00:00:00Z', end: '2026-01-02T00:00:00Z' };
  const { cursor } = await reader.events('primary', query);
  expect(cursor).toBe('/me/calendarView?skiptoken=two');
  await reader.events('primary', { ...query, cursor: cursor ?? undefined });
  expect(calls.at(-1)?.url).toBe(next);
  expect(calls.filter(call => call.url.includes('calendarView')).map(call => call.headers.prefer)).toEqual(Array<string>(2).fill('outlook.timezone="UTC"'));
  expect(calls.every(call => call.headers.authorization === 'Bearer graph')).toBe(true);
});

test('Microsoft Graph OAuth 2 PKCE sign-in, token rotation, mailbox identify, thread & cursor safety', async () => {
  const { fetch } = fakeFetch(fakeMicrosoft({ client: KIT_CLIENT, redirectUri: KIT_REDIRECT, signIn: () => KIT_MAILBOX, mailboxes: () => kitMailbox }));
  const started = await startConnect(microsoft, { clientId: KIT_CLIENT.clientId, redirectUri: KIT_REDIRECT, state: 'st1' });
  const consent = await fetch(started.url);
  const code = new URL(consent.headers.get('location') ?? '').searchParams.get('code') ?? '';
  const conn = await finishConnect(microsoft, { client: KIT_CLIENT, code, redirectUri: KIT_REDIRECT, codeVerifier: started.codeVerifier, fetch, onRevokeFailed: () => undefined });
  expect(conn.account).toEqual({ id: userId(KIT_MAILBOX), name: KIT_MAILBOX });

  const oldRefresh = conn.secret.refreshToken ?? '';
  const rotated = await refreshGrant(microsoft, KIT_CLIENT, oldRefresh, { fetch });
  expect(rotated.refreshToken).not.toBe(oldRefresh);
  await expect(refreshGrant(microsoft, KIT_CLIENT, oldRefresh, { fetch })).rejects.toBeInstanceOf(GrantRevoked);

  const mb = graphMailbox({ token: () => Promise.resolve(rotated.accessToken), fetch });
  expect(await mb.identify()).toEqual({ email: KIT_MAILBOX });
  expect((await mb.thread('conv-1', {})).items[0]?.id).toBe('msg-1');
  await expect(mb.messages({ cursor: 'https://evil.test/v1.0/me/messages' })).rejects.toThrow();
  await expect(mb.messages({ cursor: 'https://graph.microsoft.com/v1.0/me/../other/messages' })).rejects.toThrow();
});

test('Microsoft Graph conference classification preserves Graph fallback and requires exact domain boundaries', async () => {
  const baseEvent = (id: string, joinUrl: string, onlineMeetingProvider?: string) => ({
    id, createdDateTime: '2026-01-01T00:00:00Z', lastModifiedDateTime: '2026-01-01T00:00:00Z',
    subject: 'Sync', isCancelled: false, isAllDay: false, sensitivity: 'normal',
    start: { dateTime: '2026-01-01T10:00:00', timeZone: 'UTC' }, end: { dateTime: '2026-01-01T10:30:00', timeZone: 'UTC' },
    organizer: { emailAddress: { address: 'org@example.test' } },
    onlineMeeting: { joinUrl }, ...(onlineMeetingProvider ? { onlineMeetingProvider } : {}),
  });
  const { fetch } = fakeFetch([
    { url: 'https://graph.microsoft.com/v1.0/me', respond: () => Response.json({ mail: 'user@example.test' }) },
    { url: 'https://graph.microsoft.com/v1.0/me/calendars/primary/calendarView', respond: () => Response.json({ value: [
      baseEvent('e1', 'https://meet.google.com/abc-defg-hij', 'customProvider'),
      baseEvent('e2', 'https://evilzoom.us/j/123'),
      baseEvent('e3', 'https://us02web.zoom.us/j/456'),
    ] }) },
  ]);
  const { items } = await graphMailbox({ token: () => Promise.resolve('tok'), fetch })
    .events('primary', { start: '2026-01-01T00:00:00Z', end: '2026-01-02T00:00:00Z' });
  expect(items.map(event => event.conference?.provider)).toEqual(['customProvider', 'unknown', 'zoom']);
});
