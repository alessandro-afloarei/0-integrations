import { defineProvider } from '../catalogue.js';
import { pathStr } from '../catalogue-helpers.js';
const ref = 'https://www.zoho.com/recruit/developer-guide/apiv2';
const accounts = ['accounts.zoho.com', 'accounts.zoho.eu'] as const;
const perPage = { per_page: { in: 'query', type: 'integer', description: '200 by default and at most.' } } as const;
const id = { id: pathStr } as const;
const candidate = { id: 'unknown', 'First_Name?': 'string', 'Last_Name?': 'string', 'Email?': 'string', 'Mobile?': 'string', 'Current_Job_Title?': 'string', 'Current_Employer?': 'string' } as const;
const jobOpening = { id: 'unknown', 'Potential_Name?': 'string', 'Job_Opening_Status?': 'string', 'Job_Type?': 'string', 'Target_Date?': 'string', 'Remote_Job?': 'boolean', 'Department_Name?': { 'id?': 'unknown', 'name?': 'string' } } as const;
const named = { 'id?': 'unknown', 'name?': 'string' } as const;
const stage = { id: 'unknown', 'name?': 'string', 'system_name?': 'string', 'sequence?': 'integer', 'color?': 'string', 'status?': [{ id: 'unknown', 'display_value?': 'string', 'actual_value?': 'string', 'is_system?': 'boolean' }] } as const;
export const zohorecruit = defineProvider({
  id: 'zohorecruit', name: 'Zoho Recruit', docs: `${ref}/multi-dc.html`, categories: ['hr'],
  fields: [{ name: 'accountsHost', title: 'Data centre', choices: accounts, default: 'accounts.zoho.com', help: 'The Zoho Accounts host of your data centre: United States accounts.zoho.com, Europe accounts.zoho.eu.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://accounts.zoho.com/oauth/v2/auth', tokenUrl: 'https://{accountsHost}/oauth/v2/token', scopeSeparator: ',', authorizeParams: { response_type: 'code', access_type: 'offline', prompt: 'consent' }, send: { header: 'authorization', value: 'Zoho-oauthtoken {token}' }, help: "It can also read candidates' addresses and salaries and users' dates of birth, and download the files attached to candidates and job openings." }],
  scopes: { default: ['ZohoRecruit.users.READ', 'ZohoRecruit.modules.candidate.READ', 'ZohoRecruit.modules.jobopening.READ', 'ZohoRecruit.settings.stage.READ'] },
  save: { apiDomain: 'tokenAnswer.api_domain' },
  http: { baseUrl: 'https://{apiDomain}/recruit/v2', host: ['www.zohoapis.com', 'www.zohoapis.eu', ...accounts] },
  identify: { request: { path: '/users', query: { type: 'CurrentUser' } }, id: 'users.0.id', name: ['users.0.full_name', 'users.0.email'] },
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'data', more: 'info.more_records' }, stages: { kind: 'page', send: { query: 'page' }, list: 'stages', more: 'info.more_records' } },
  operations: {
    'candidates.list': { docs: `${ref}/get-records.html`, path: '/Candidates', paging: 'page', records: 'data', params: perPage, result: { data: [candidate] } },
    'candidates.get': { docs: `${ref}/get-records.html`, path: '/Candidates/{id}', params: id, result: { data: [candidate] } },
    'jobOpenings.list': { docs: `${ref}/get-records.html`, path: '/Job_Openings', paging: 'page', records: 'data', params: perPage, result: { data: [jobOpening] } },
    'jobOpenings.get': { docs: `${ref}/get-records.html`, path: '/Job_Openings/{id}', params: id, result: { data: [jobOpening] } },
    'users.list': { docs: `${ref}/get-users.html`, path: '/users', params: { type: { in: 'query', type: 'string', enum: ['AllUsers', 'ActiveUsers', 'DeactiveUsers', 'ConfirmedUsers', 'NotConfirmedUsers', 'DeletedUsers', 'ActiveConfirmedUsers', 'AdminUsers', 'ActiveConfirmedAdmins', 'CurrentUser'] } }, result: { users: [{ id: 'unknown', 'full_name?': 'string', 'email?': 'string', 'status?': 'string', 'confirm?': 'boolean', 'role?': named, 'profile?': named }] } },
    'stages.list': { docs: `${ref}/get-all-stages.html`, path: '/settings/stages', paging: 'stages', records: 'stages', params: perPage, noContent: 'null', result: { stages: [stage] } },
  },
});
