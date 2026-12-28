import { defineProvider } from '../catalogue-helpers.js';
import { salesforce } from './salesforce.js';
// A sandbox is a copy of an org, and differs only in where a person signs in:
// https://help.salesforce.com/s/articleView?id=xcloud.remoteaccess_oauth_endpoints.htm, read 2026-12-28.
export const salesforcesandbox = defineProvider({
  ...salesforce, id: 'salesforcesandbox', name: 'Salesforce Sandbox',
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://test.salesforce.com/services/oauth2/authorize', tokenUrl: 'https://test.salesforce.com/services/oauth2/token', authorizeParams: { response_type: 'code' },
    help: 'Sandbox orgs only. A production or Developer Edition org signs in with the Salesforce entry.' }],
  revoke: { url: 'https://test.salesforce.com/services/oauth2/revoke', token: ['refresh'] },
});
