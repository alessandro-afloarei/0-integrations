import { defineProvider } from '../catalogue.js';

/** Wise: a personal token for your own business account, reading its profiles and their balances, whose reference
 * accepts a personal token. Its recipients are not declared: their reference names a user token alone. Webhooks are
 * RSA-signed. A 429 carries `retry-after` (https://docs.wise.com/guides/developer#rate-limiting), an error its `error`
 * code: https://docs.wise.com/guides/developer/errors/authentication */
const money = { 'value?': 'number', 'currency?': 'string' } as const;
const ref = 'https://docs.wise.com/api-reference';

export const wise = defineProvider({
  id: 'wise', name: 'Wise', docs: 'https://docs.wise.com/guides/developer/auth-and-security/personal-api-token',
  categories: ['finance'],
  fields: [{ name: 'apiToken', title: 'Personal API token', secret: true,
    help: "For your own Wise business account: an app for other Wise customers uses Wise's OAuth 2.0 sign-in, whose client Wise gives partners during onboarding and which this connection does not offer. In Wise.com, open your settings, then Accounting integrations, Developer tools, API tokens and Add new token (2-step verification is required); you can edit its access level at any time, so give it no more than your app needs. Wise limits the token to creating quotes, retrieving and creating recipients, creating transfers and batch groups, and tracking transfer events, and, for accounts based in the US, Canada, Australia, New Zealand, Singapore and Malaysia, funding transfers and reading balance statements. This connection reads the token's profiles and balances, whose reference pages accept a personal token, and never reads recipients or creates a quote, a recipient or a transfer. The token lasts until you revoke it." }],
  auth: [{ kind: 'key' }],
  // The current version, in the path of every operation: https://docs.wise.com/api-reference
  http: { baseUrl: 'https://api.wise.com/2026Q4', retry: {} },
  identify: { request: { path: '/me' }, id: 'id', name: ['name', 'email'] },
  errors: { detail: 'error' },
  operations: {
    // The profiles a balance read's `profileId` is chosen from; a personal profile's name is its holder's.
    'profiles.list': { docs: `${ref}/profile/profilelist`, path: '/profiles',
      result: [{ id: 'integer', type: 'string', 'fullName?': 'string', 'currentState?': 'string' }] },
    'accounts.list': { docs: `${ref}/balance/balancelist`, path: '/profiles/{profileId}/balances',
      params: { profileId: { in: 'path', type: 'integer', required: true },
        types: { in: 'query', type: 'string', required: true, description: 'STANDARD, SAVINGS, or both, comma-separated.' } },
      result: [{ id: 'integer', 'currency?': 'string', 'type?': 'string', 'name?': 'string', 'amount?': money,
        'reservedAmount?': money, 'creationTime?': 'string', 'visible?': 'boolean' }] },
  },
});
