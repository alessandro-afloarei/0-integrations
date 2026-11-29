import { defineProvider } from '../catalogue.js';

/** Bonusly: a personal access token as Bearer, for the Public API and the Legacy v1 API alike; it can also read point
 * balances and private bonuses, and the entry declares neither. Limits are per company: a 429 sends Retry-After, and
 * v1 denies requests until the limit resets: https://docs.bonus.ly/docs/getting-started.md */
const user = { id: 'string', full_name: 'string', display_name: 'string', email: 'string', user_mode: 'string',
  status: 'string', 'last_active_at?': 'string', 'created_at?': 'string' } as const;
const ref = 'https://docs.bonus.ly/reference';

export const bonusly = defineProvider({
  id: 'bonusly', name: 'Bonusly', docs: 'https://docs.bonus.ly/docs/authentication.md',
  categories: ['hr'],
  fields: [{ name: 'accessToken', title: 'Personal access token', secret: true,
    help: 'A Global or Tech admin creates it under Company, Integrations, API & Tokens, with user:read and read access to recognitions; it expires within 365 days. The API needs a paid plan.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://bonus.ly/api', retry: { onlyStated: true } },
  identify: { request: { path: '/public/whoami' }, id: 'company.id', name: 'company.name' },
  // v1 lists skip `skip` records, from 0, until a page holds none: https://docs.bonus.ly/reference/list_users.md
  paging: { skip: { kind: 'offset', send: { query: 'skip' }, list: 'result' } },
  operations: {
    'users.list': { docs: `${ref}/list_users.md`, path: '/v1/users', paging: 'skip', records: 'result',
      params: { email: { in: 'query', type: 'string', description: 'Users whose email contains it.' },
        include_archived: { in: 'query', type: 'boolean', description: 'Deactivated users too.' },
        limit: { in: 'query', type: 'integer', description: '1 to 100, 100 by default.' } },
      result: { result: [user] } },
    'users.get': { docs: `${ref}/get_user.md`, path: '/v1/users/{id}', notFound: 'null',
      params: { id: { in: 'path', type: 'string', required: true } }, result: { result: user } },
    // The company's bonuses, private ones (an admin-only option) not asked; amounts and the text holding them left out.
    'bonuses.list': { docs: `${ref}/list_bonuses.md`, path: '/v1/bonuses', paging: 'skip', records: 'result',
      params: { start_time: { in: 'query', type: 'string', description: 'ISO 8601, inclusive.' },
        end_time: { in: 'query', type: 'string', description: 'ISO 8601, inclusive.' },
        giver_email: { in: 'query', type: 'string' }, receiver_email: { in: 'query', type: 'string' },
        hashtag: { in: 'query', type: 'string' },
        limit: { in: 'query', type: 'integer', description: '1 to 100, 20 by default.' } },
      result: { result: [{ id: 'string', 'parent_bonus_id?': 'string', 'created_at?': 'string', 'hashtag?': 'string',
        giver: { id: 'string' }, receivers: [{ id: 'string' }] }] } },
  },
});
