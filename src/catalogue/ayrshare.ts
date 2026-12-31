import { defineProvider } from '../catalogue-helpers.js';
const post = { id: 'string', 'post?': 'string', 'status?': 'string', 'platforms?': ['string'], 'type?': 'string', 'created?': 'string', 'scheduleDate?': 'unknown', 'postIds?': 'unknown' } as const;
const ref = 'https://www.ayrshare.com/docs/apis';
export const ayrshare = defineProvider({
  id: 'ayrshare', name: 'Ayrshare', docs: `${ref}/overview`, categories: ['marketing'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'The API Key of your Primary Profile, on the API Key page of the Ayrshare dashboard. New accounts need a paid plan: Premium, or Launch, whose 28-day free trial takes a card.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.ayrshare.com/api', headers: { 'content-type': 'application/json' } },
  identify: { request: { path: '/user' }, id: 'refId', name: ['title', 'email'] },
  errors: { detail: ['code', 'errors.0.code'] },
  operations: {
    'accounts.list': { docs: `${ref}/user/profile-details`, path: '/user', result: { 'activeSocialAccounts?': ['string'], 'displayNames?': [{ platform: 'string', 'id?': 'unknown', 'displayName?': 'string', 'username?': 'string', 'profileUrl?': 'string', 'created?': 'string' }] } },
    'posts.list': { docs: `${ref}/history/get-history`, path: '/history', params: { limit: { in: 'query', type: 'integer', description: '25 by default, at most 1000.' }, lastDays: { in: 'query', type: 'integer', description: 'The last n days by publish date, 30 by default; 0 for every post.' }, status: { in: 'query', type: 'string', enum: ['success', 'error', 'processing', 'pending', 'paused', 'deleted', 'awaiting approval'] } }, result: { history: [post] } },
    'posts.get': { docs: `${ref}/post/get-post`, path: '/post/{id}', params: { id: { in: 'path', type: 'string', required: true, description: 'The Ayrshare Post ID.' } }, result: post },
    'posts.create': { docs: `${ref}/post/post`, method: 'POST', path: '/post', kind: 'write', once: { name: 'idempotencyKey' }, params: { post: { in: 'body', type: 'string', required: true, description: 'The post\'s text; an empty string for none.' }, platforms: { in: 'body', type: ['string'], required: true, description: 'The linked networks to post to: bluesky, facebook, gmb, instagram, linkedin, pinterest, reddit, snapchat, telegram, threads, tiktok, twitter, youtube, or all; twitter needs two headers this entry does not send.' }, requiresApproval: { in: 'body', type: true, required: true }, notes: { in: 'body', type: 'string', description: 'For reference only; returned by the history.' }, idempotencyKey: { in: 'body', type: 'string', description: 'A unique id: a duplicate is refused.' } } },
  },
});
