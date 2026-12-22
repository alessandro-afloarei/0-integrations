import { GOOD_KEY } from '../kit.test-support.js';
import { KIT_MAILBOX, kitMailbox, mailboxScenarios } from '../mailbox/kit.test-support.js';
import { fakeMicrosoft } from './fake.js';
import { graphMailbox } from './microsoft.js';

export const KIT_CLIENT = { clientId: 'kit-client', clientSecret: 'kit-secret' };
export const KIT_REDIRECT = 'https://app.lumen.test/api/integrations/outlook/callback';

export const kitMicrosoft = () => fakeMicrosoft({ client: KIT_CLIENT, redirectUri: KIT_REDIRECT, signIn: () => KIT_MAILBOX,
  mailboxes: address => (address === KIT_MAILBOX ? kitMailbox : null), tokens: { [GOOD_KEY]: KIT_MAILBOX } });

export const { mail: graphMailScenario, calendar: graphCalendarScenario } = mailboxScenarios('microsoft',
  ({ apiKey, fetch }) => graphMailbox({ token: () => Promise.resolve(apiKey), fetch }));
