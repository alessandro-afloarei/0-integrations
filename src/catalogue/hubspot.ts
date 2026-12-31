import { defineProvider } from '../catalogue-helpers.js';
export const hubspot = defineProvider({
  id: 'hubspot', name: 'HubSpot', docs: 'https://developers.hubspot.com/docs/api-reference/legacy/authentication/oauth-tokens/v1/migration-guide', categories: ['crm'],
  fields: [{ name: 'accessToken', title: 'Access token', secret: true, help: 'For your own HubSpot account: the static auth access token of an app installed in it, holding the oauth scope that sign-in needs; an app for other accounts connects with the OAuth 2 sign-in, as HubSpot requires.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://app.hubspot.com/oauth/authorize', tokenUrl: 'https://api.hubapi.com/oauth/2026-03/token', reusesGrant: true, grantedScopes: 'scopes' }, { kind: 'key' }],
  scopes: { default: ['oauth', 'crm.objects.companies.read', 'crm.objects.contacts.read', 'crm.objects.deals.read', 'crm.objects.owners.read'], sets: { tickets: ['crm.objects.tickets.read'], write: ['crm.objects.contacts.write', 'crm.objects.companies.write', 'crm.objects.deals.write'] },
    // Only an Enterprise account has custom objects, and a scope an account has no access to stops the sign-in unless it is asked for as an optional one:
    // https://developers.hubspot.com/docs/apps/developer-platform/build-apps/authentication/scopes, read 2026-12-31. It lists the objects and their properties too.
    optional: { custom: ['crm.objects.custom.read'] } },
  revoke: { url: 'https://api.hubapi.com/oauth/2026-03/token/revoke', token: ['refresh'] },
  http: { baseUrl: 'https://api.hubapi.com', retry: { defaultWaitMs: 10000, unless: [{ status: 429, path: 'policyName', equals: 'DAILY' }] } },
  errors: { detail: 'category', allow: ['MISSING_SCOPES', 'VALIDATION_ERROR'] },
  identify: { request: { path: '/account-info/2026-09/details' }, id: ['tokenAnswer.hub_id', 'portalId'], name: 'Portal {id}' },
  // The secret is the app's client secret. No id for a delivery: an event's `eventId` "is not guaranteed to be unique".
  webhook: { kind: 'hmac', header: 'x-hubspot-signature-v3', signed: '{method}{url}{body}{timestamp}', encoding: 'base64', timestamp: { header: 'x-hubspot-request-timestamp', unit: 'epochMs' } },
  paging: { after: { kind: 'cursor', next: 'paging.next.after', send: { query: 'after' } } },
});
