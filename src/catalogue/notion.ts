import { defineProvider, pathStr } from '../catalogue-helpers.js';
export const notion = defineProvider({
  id: 'notion', name: 'Notion',
  docs: 'https://developers.notion.com/reference/authentication',
  categories: ['docs'],
  auth: [
    // "The credential is a colon-delimited combination of the connection’s `CLIENT_ID` and `CLIENT_SECRET`", `base64` encoded:
    // https://developers.notion.com/guides/authorization/overview, read 2026-12-30.
    { kind: 'oauth2', authorizeUrl: 'https://api.notion.com/v1/oauth/authorize', tokenUrl: 'https://api.notion.com/v1/oauth/token',
      clientAuth: 'basicRaw', json: true, pkce: false, authorizeParams: { owner: 'user', response_type: 'code' },
      headers: { 'notion-version': '2026-03-11' } },
    { kind: 'key', fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'For your own workspace, from the Developer portal: a personal access token with the Notion API capability (it expires after a year unless you choose sooner), or an internal connection\'s token with read content, which reads only the pages shared with it. Notion asks a product many people use to have each person authorize it with OAuth.' }] },
  ],
  revoke: { url: 'https://api.notion.com/v1/oauth/revoke', token: ['access'] },
  scopes: { default: [] },
  http: { baseUrl: 'https://api.notion.com/v1', headers: { 'notion-version': '2026-03-11', 'content-type': 'application/json' }, retry: { unless: [{ status: 429, path: 'additional_data.rate_limit_reason', equals: 'public_api_request_blocked' }] }, rateLimit: { when: [{ status: 529, path: 'code', equals: 'service_overload' }] } },
  identify: { request: { path: '/users/me' }, id: 'id', name: 'bot.workspace_name' },
  paging: { cursor: { kind: 'cursor', next: 'next_cursor', more: 'has_more', send: { body: 'start_cursor' } } },
  operations: {
    'pages.markdown': { docs: 'https://developers.notion.com/reference/retrieve-page-markdown', path: '/pages/{pageId}/markdown?markdown_version=v2', params: { pageId: pathStr }, result: { markdown: 'string', truncated: 'boolean' } },
  },
});
