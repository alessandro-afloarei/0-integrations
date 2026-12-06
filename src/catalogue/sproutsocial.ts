import { defineProvider } from '../catalogue.js';
import { bodyStr, pathInt } from '../catalogue-helpers.js';
const publishing = { publishing_post_id: 'integer', 'group_id?': 'integer', 'is_draft?': 'boolean', 'text?': 'string', 'perma_link?': 'string', 'created_time?': 'string', 'updated_time?': 'string' } as const;
const fanned = { data: [{ 'post_type?': 'string', 'customer_profile_id?': 'string', internal: { publishing } }] } as const;
const docs = 'https://api.sproutsocial.com/docs/';
const customerId = { name: 'customerId', title: 'Customer ID', help: 'Your Sprout customer ID: the customer_id that GET https://api.sproutsocial.com/v1/metadata/client answers.' } as const;
export const sproutsocial = defineProvider({
  id: 'sproutsocial', name: 'Sprout Social', docs: `${docs}#accessing-the-apis`, categories: ['marketing'],
  fields: [{ name: 'apiToken', title: 'API token', secret: true, help: 'An API token of your own Sprout account (Settings > Global Features > API, API Token Management). Your plan must include API access, you need the API Permissions permission, and the Analytics API Terms of Service must be accepted on that page.' }, customerId],
  auth: [{ kind: 'key' }, { kind: 'token', fields: [{ name: 'clientId', title: 'Client ID', help: 'The client ID of a machine-to-machine OAuth client of your Sprout account (Settings > Global Features > API, OAuth Client Management). Your plan must include API access, you need the API Permissions permission, and the Analytics API Terms of Service must be accepted on that page.' }, { name: 'clientSecret', title: 'Client secret', secret: true, help: 'The same OAuth client\'s secret.' }, customerId], request: { url: 'https://identity.sproutsocial.com/oauth2/84e39c75-d770-45d9-90a9-7b79e3037d2c/v1/token', body: { client_id: '{clientId}', client_secret: '{clientSecret}', grant_type: 'client_credentials', scope: 'organization_id' } } }],
  http: { baseUrl: 'https://api.sproutsocial.com/v1/{customerId}', headers: { accept: 'application/json', 'content-type': 'application/json' }, retry: {} },
  identify: { request: { path: '/metadata/customer' } },
  operations: {
    'profiles.list': { docs: `${docs}#customer-profiles-endpoint`, path: '/metadata/customer', result: { data: [{ customer_profile_id: 'integer', 'network_type?': 'string', 'name?': 'string', 'native_name?': 'string', 'native_id?': 'string', 'groups?': ['integer'] }] } },
    'publishingPosts.get': { docs: `${docs}#retrieve-publishing-post-endpoint`, path: '/publishing/posts/{publishing_post_id}', params: { publishing_post_id: pathInt }, result: fanned },
    'publishingPosts.create': { docs: `${docs}#create-publishing-post-endpoint`, method: 'POST', path: '/publishing/posts', kind: 'write', params: { group_id: { in: 'body', type: 'integer', required: true, description: 'The group to create the post in.' }, customer_profile_ids: { in: 'body', type: ['integer'], required: true, description: 'The profiles the post is for, all in the same group; a profile whose network cannot take the post is dropped.' }, is_draft: { in: 'body', type: true, required: true }, text: bodyStr, tag_ids: { in: 'body', type: ['integer'] } }, result: fanned },
  },
});
