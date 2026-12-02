import { defineProvider } from '../catalogue.js';

/** Zoho Recruit (API v2) on OAuth 2, per data centre: the consent on accounts.zoho.com, the token requests on the
 * person's Zoho Accounts host, calls on the token answer's `api_domain`. Offered: the US and EU centres; China's API
 * host is named too, but its consent runs on accounts.zoho.com.cn. No revoke, no writes; the entry declares none of
 * the data the help names. */
const ref = 'https://www.zoho.com/recruit/developer-guide/apiv2';
const accounts = ['accounts.zoho.com', 'accounts.zoho.eu'] as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: '200 by default and at most.' } } as const;
const id = { id: { in: 'path', type: 'string', required: true } } as const;
// No page states the type of a record's id.
const candidate = { id: 'unknown', 'First_Name?': 'string', 'Last_Name?': 'string', 'Email?': 'string', 'Mobile?': 'string',
  'Current_Job_Title?': 'string', 'Current_Employer?': 'string' } as const;
// Get Associated Records' sample answers a job opening's title as `Potential_Name`.
const jobOpening = { id: 'unknown', 'Potential_Name?': 'string', 'Job_Opening_Status?': 'string',
  'Job_Type?': 'string', 'Target_Date?': 'string', 'Remote_Job?': 'boolean',
  'Department_Name?': { 'id?': 'unknown', 'name?': 'string' } } as const;
const named = { 'id?': 'unknown', 'name?': 'string' } as const;
const stage = { id: 'unknown', 'name?': 'string', 'system_name?': 'string', 'sequence?': 'integer', 'color?': 'string',
  'status?': [{ id: 'unknown', 'display_value?': 'string', 'actual_value?': 'string', 'is_system?': 'boolean' }] } as const;

export const zohorecruit = defineProvider({
  id: 'zohorecruit', name: 'Zoho Recruit', docs: `${ref}/multi-dc.html`,
  categories: ['hr'],
  fields: [{ name: 'accountsHost', title: 'Data centre', choices: accounts, default: 'accounts.zoho.com',
    help: 'The Zoho Accounts host of your data centre: United States accounts.zoho.com, Europe accounts.zoho.eu.' }],
  // The client is registered in Zoho's US centre, the consent host being the centre "where your app is registered"
  // (https://www.zoho.com/developer/oauth/web-server-apps/get-authorization-code.html): one registered in another
  // centre cannot use this entry. It enables Multi DC, its id common to all centres, its secret per centre (an app
  // passes the connection's centre's) unless one serves all: https://www.zoho.com/developer/oauth/multi-dc-support.html
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://accounts.zoho.com/oauth/v2/auth', tokenUrl: 'https://{accountsHost}/oauth/v2/token',
    scopeSeparator: ',', authorizeParams: { response_type: 'code', access_type: 'offline', prompt: 'consent' },
    send: { header: 'authorization', value: 'Zoho-oauthtoken {token}' },
    help: "It can also read candidates' addresses and salaries and users' dates of birth, and download the files attached to candidates and job openings." }],
  scopes: { default: ['ZohoRecruit.users.READ', 'ZohoRecruit.modules.candidate.READ', 'ZohoRecruit.modules.jobopening.READ',
    'ZohoRecruit.settings.stage.READ'] },
  save: { apiDomain: 'tokenAnswer.api_domain' },
  // The API hosts first, so the kit's named host is one.
  // No revoke: Recruit's own page puts the token in the URL's query ("{Accounts_URL}/oauth/v2/token/revoke?token={refresh_token}":
  // https://www.zoho.com/recruit/developer-guide/apiv2/revoke-tokens.html), which no revoke an entry declares sends,
  // and Zoho Accounts' page disagrees on host and path: a form to "{accounts-server-url}/oauth/v2/revoke/token", the
  // host "where your app is registered": https://www.zoho.com/accounts/protocol/oauth/revoke-refresh-token.html
  http: { baseUrl: 'https://{apiDomain}/recruit/v2', host: ['www.zohoapis.com', 'www.zohoapis.eu', ...accounts] },
  identify: { request: { path: '/users', query: { type: 'CurrentUser' } }, id: 'users.0.id',
    name: ['users.0.full_name', 'users.0.email'] },
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'data', more: 'info.more_records' },
    stages: { kind: 'page', send: { query: 'page' }, list: 'stages', more: 'info.more_records' } },
  operations: {
    'candidates.list': { docs: `${ref}/get-records.html`, path: '/Candidates', paging: 'page', records: 'data',
      params: perPage, result: { data: [candidate] } },
    'candidates.get': { docs: `${ref}/get-records.html`, path: '/Candidates/{id}', params: id, result: { data: [candidate] } },
    'jobOpenings.list': { docs: `${ref}/get-records.html`, path: '/Job_Openings', paging: 'page', records: 'data',
      params: perPage, result: { data: [jobOpening] } },
    'jobOpenings.get': { docs: `${ref}/get-records.html`, path: '/Job_Openings/{id}', params: id, result: { data: [jobOpening] } },
    // One page: its page documents no page parameter, though the answer carries `info.more_records`.
    'users.list': { docs: `${ref}/get-users.html`, path: '/users',
      params: { type: { in: 'query', type: 'string', enum: ['AllUsers', 'ActiveUsers', 'DeactiveUsers', 'ConfirmedUsers',
        'NotConfirmedUsers', 'DeletedUsers', 'ActiveConfirmedUsers', 'AdminUsers', 'ActiveConfirmedAdmins', 'CurrentUser'] } },
      result: { users: [{ id: 'unknown', 'full_name?': 'string', 'email?': 'string', 'status?': 'string', 'confirm?': 'boolean',
        'role?': named, 'profile?': named }] } },
    // A user without the Customize Zoho Recruit permission is answered 403; an organization with no stage, an empty
    // 204. For an account with applications enabled, the stages and statuses are the default pipeline's.
    'stages.list': { docs: `${ref}/get-all-stages.html`, path: '/settings/stages', paging: 'stages', records: 'stages',
      params: perPage, noContent: 'null', result: { stages: [stage] } },
  },
});
