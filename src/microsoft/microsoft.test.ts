import { expect, test } from 'vitest';
import calendarRecording from '../catalogue/microsoft.calendar.recording.json' with { type: 'json' };
import mailRecording from '../catalogue/microsoft.mail.recording.json' with { type: 'json' };
import { microsoft } from '../catalogue/microsoft.js';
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
