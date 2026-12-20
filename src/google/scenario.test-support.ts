import { GOOD_KEY } from '../kit.test-support.js';
import { KIT_MAILBOX, kitMailbox, mailboxScenarios } from '../mailbox/kit.test-support.js';
import { fakeGoogle } from './fake.js';
import { googleMailbox } from './google.js';

export const KIT_CLIENT = { clientId: 'kit-client.apps.googleusercontent.com', clientSecret: 'kit-secret' };
export const KIT_REDIRECT = 'https://app.lumen.test/api/integrations/google/callback';

export const kitGoogle = () => fakeGoogle({ client: KIT_CLIENT, redirectUri: KIT_REDIRECT, signIn: () => KIT_MAILBOX,
  mailboxes: address => (address === KIT_MAILBOX ? kitMailbox : null), tokens: { [GOOD_KEY]: KIT_MAILBOX } });

export const { mail: googleMailScenario, calendar: googleCalendarScenario } = mailboxScenarios('google',
  ({ apiKey, fetch }) => googleMailbox({ token: () => Promise.resolve(apiKey), fetch }));
