import { defineProvider } from '../catalogue.js';

/** QuickBooks Online Accounting API, by OAuth 2. The redirect carries the company (`realmId`) beside the code, and every
 * call's path names it; a person not signed in to the company "the realmId won’t be presented back in the redirect URI"
 * (https://developer.intuit.com/app/developer/qbo/docs/develop/authentication-and-authorization/faq), and the connect
 * then fails. Production keys are shown only "after the App Assessment Questionnaire is approved"
 * (https://developer.intuit.com/app/developer/qbo/docs/go-live/publish-app), and the free Builder tier caps CorePlus
 * calls at 500,000 a month (https://developer.intuit.com/app/developer/qbo/docs/get-started/partner-faq). */
const ref = 'https://developer.intuit.com/app/developer/qbo/docs';

export const quickbooks = defineProvider({
  id: 'quickbooks', name: 'QuickBooks Online', docs: `${ref}/develop/authentication-and-authorization/oauth-2.0`,
  categories: ['finance'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://appcenter.intuit.com/connect/oauth2',
    tokenUrl: 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer', clientAuth: 'basic', authorizeParams: { response_type: 'code' } }],
  scopes: { default: ['com.intuit.quickbooks.accounting'] },
  // "This both revokes the access token and removes permissions."
  revoke: { url: 'https://developer.api.intuit.com/v2/oauth2/tokens/revoke', token: ['refresh'] },
  save: { realmId: 'callback.realmId' },
  http: { baseUrl: 'https://quickbooks.api.intuit.com/v3/company/{realmId}', headers: { accept: 'application/json' } },
  // The company the redirect named, proven by a read of its own company record with the fresh token. "200 OK The request
  // succeeded. However, the response body may contain a <Fault> element that identifies the error."
  identify: { request: { path: '/query', query: { query: 'select * from CompanyInfo' } }, id: 'callback.realmId',
    name: 'QueryResponse.CompanyInfo.0.CompanyName', rejectWhen: [{ path: 'Fault' }] },
  operations: {
    'customers.get': { docs: `${ref}/learn/learn-basic-field-definitions`, path: '/customer/{id}',
      params: { id: { in: 'path', type: 'string', required: true, description: 'The customer\'s id, a string.' } },
      result: { Customer: { Id: 'string', 'DisplayName?': 'string', 'Active?': 'boolean' } } },
  },
});
