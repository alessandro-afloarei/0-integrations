import { defineProvider } from '../catalogue.js';

/** Netlify: a personal access token, for your own account; a public integration must use OAuth 2, whose pages give
 * only the implicit grant. 500 requests a minute for most requests, API deploys 3 a minute and 100 a day, and no limit
 * status is stated. Deploy notifications are signed as a JWT: https://docs.netlify.com/deploy/deploy-notifications/ */
const build = { id: 'string', 'deploy_id?': 'string', 'sha?': 'string', 'done?': 'boolean', 'error?': 'string',
  'created_at?': 'string' } as const;
const siteId = { site_id: { in: 'path', type: 'string', required: true,
  description: 'The project\'s ID, or its domain, such as mysite.netlify.app.' } } as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: '100 a page at most, and by default.' } } as const;
const ref = 'https://open-api.netlify.com/#tag';

export const netlify = defineProvider({
  id: 'netlify', name: 'Netlify', docs: 'https://docs.netlify.com/api-and-cli-guides/api-guides/get-started-with-api/#authentication',
  categories: ['code'],
  fields: [{ name: 'accessToken', title: 'Personal access token', secret: true,
    help: 'For your own Netlify account: Netlify requires OAuth 2 of a public integration that others use, which this connection does not offer. Create it under Applications, Personal access tokens, with an expiration date. No scope is chosen for it: it acts as your Netlify user in the API. In a team that requires SAML single sign-on, tick Allow access to my SAML-based Netlify team, or the team denies it. Resetting your password ends it.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api.netlify.com/api/v1' },
  identify: { request: { path: '/user' }, id: 'id', name: ['full_name', 'email'] },
  paging: { link: { kind: 'linkHeader' } },
  operations: {
    'sites.list': { docs: `${ref}/site/operation/listSites`, path: '/sites', paging: 'link',
      params: { ...perPage, name: { in: 'query', type: 'string' }, filter: { in: 'query', type: 'string', enum: ['all', 'owner', 'guest'] } },
      result: [{ id: 'string', 'name?': 'string', 'state?': 'string', 'url?': 'string', 'admin_url?': 'string',
        'account_slug?': 'string', 'created_at?': 'string', 'updated_at?': 'string' }] },
    'builds.list': { docs: `${ref}/build/operation/listSiteBuilds`, path: '/sites/{site_id}/builds', paging: 'link',
      params: { ...siteId, ...perPage }, result: [build] },
    'builds.get': { docs: `${ref}/build/operation/getSiteBuild`, path: '/builds/{build_id}',
      params: { build_id: { in: 'path', type: 'string', required: true } }, result: build },
    // Starts a build of the project's linked repository as a draft deploy, which "uses the deploy-preview context and
    // is never published": `draft` is fixed to true, so the call makes no production deploy. On a Legacy plan each
    // build accrues build minutes, charged past the plan's allotment:
    // https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-legacy-plans/billing-for-legacy-plans/
    'builds.create': { docs: `${ref}/build/operation/createSiteBuild`, method: 'POST', path: '/sites/{site_id}/builds', kind: 'write',
      params: { ...siteId, draft: { in: 'query', type: true, required: true, description: 'Fixed to true: a draft deploy is never published.' },
        branch: { in: 'query', type: 'string' }, commit_sha: { in: 'query', type: 'string',
          description: 'The commit to build; the head of the branch when left out.' },
        clear_cache: { in: 'query', type: 'boolean' }, title: { in: 'query', type: 'string' } },
      result: build },
  },
});
