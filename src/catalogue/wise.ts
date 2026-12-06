import { defineProvider } from '../catalogue.js';
import { pathInt } from '../catalogue-helpers.js';
const money = { 'value?': 'number', 'currency?': 'string' } as const;
const ref = 'https://docs.wise.com/api-reference';
export const wise = defineProvider({
  id: 'wise', name: 'Wise', docs: 'https://docs.wise.com/guides/developer/auth-and-security/personal-api-token', categories: ['finance'],
  fields: [{ name: 'apiToken', title: 'Personal API token', secret: true, help: "For your own Wise business account: an app for other Wise customers uses Wise's OAuth 2.0 sign-in, whose client Wise gives partners during onboarding and which this connection does not offer. In Wise.com, open your settings, then Accounting integrations, Developer tools, API tokens and Add new token (2-step verification is required); you can edit its access level at any time, so give it no more than your app needs. Wise's token guide says a personal token can create quotes, retrieve and create recipients, create transfers and batch groups, and track transfer events, and, for accounts based in the US, Canada, Australia, New Zealand, Singapore and Malaysia, fund transfers and read balance statements. Its profile and balance references also accept the token, and this connection reads those two. It never reads recipients or creates a quote, a recipient or a transfer. The token lasts until you revoke it." }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.wise.com/2026Q4', retry: {} },
  identify: { request: { path: '/me' }, id: 'id', name: ['name', 'email'] },
  errors: { detail: 'error' },
  operations: {
    'profiles.list': { docs: `${ref}/profile/profilelist`, path: '/profiles', result: [{ id: 'integer', type: 'string', 'fullName?': 'string', 'currentState?': 'string' }] },
    'accounts.list': { docs: `${ref}/balance/balancelist`, path: '/profiles/{profileId}/balances', params: { profileId: pathInt, types: { in: 'query', type: 'string', required: true, description: 'STANDARD, SAVINGS, or both, comma-separated.' } }, result: [{ id: 'integer', 'currency?': 'string', 'type?': 'string', 'name?': 'string', 'amount?': money, 'reservedAmount?': money, 'creationTime?': 'string', 'visible?': 'boolean' }] },
  },
});
