import { defineProvider } from '../catalogue.js';

/** Zoho WorkDrive (API v1) on OAuth 2, per data centre: the consent on accounts.zoho.com, the token requests on the
 * person's Zoho Accounts host, calls on the token answer's `api_domain`. Answers also carry `download_url`,
 * `permalink`, `thumbnail_url`, `shortcut_link`, `share_data`, `embed_props` and `links`; none is declared. No revoke
 * or upload. */
const ref = 'https://www.zoho.com/workdrive/developer/docs/api/v1';
/** US, EU, IN, AU, JP, CA and SA: the accounts hosts the Zoho Accounts page lists, and WorkDrive's API host of each. */
const accounts = ['accounts.zoho.com', 'accounts.zoho.eu', 'accounts.zoho.in', 'accounts.zoho.com.au', 'accounts.zoho.jp',
  'accounts.zohocloud.ca', 'accounts.zoho.sa'] as const;
const apis = ['www.zohoapis.com', 'www.zohoapis.eu', 'www.zohoapis.in', 'www.zohoapis.com.au', 'www.zohoapis.jp',
  'www.zohoapis.ca', 'www.zohoapis.sa'] as const;
const resource = { resource_id: { in: 'path', type: 'string', required: true, description: "The file's or folder's id." } } as const;
const limit = { 'page[limit]': { in: 'query', type: 'string', description: 'Items per page: 50 by default and at most.' } } as const;
const file = { id: 'string', 'attributes?': { 'name?': 'string', 'type?': 'string', 'parent_id?': 'string', 'is_folder?': 'boolean',
  'created_time_in_millisecond?': 'integer', 'modified_time_in_millisecond?': 'integer',
  'storage_info?': { 'size_in_bytes?': 'integer' } } } as const;
const teamFolder = { id: 'string', 'attributes?': { 'name?': 'string', 'description?': 'string', 'parent_id?': 'string',
  'is_public_within_team?': 'boolean', 'created_time_in_milliseconds?': 'integer',
  'storage_info?': { 'size_in_bytes?': 'integer', 'files_count?': 'integer' } } } as const;
const version = { id: 'string', 'attributes?': { 'version_number?': 'integer', 'file_size?': 'integer', 'notes?': 'string',
  'created_by?': 'string', 'created_time_in_milliseconds?': 'integer', 'resource_id?': 'string' } } as const;

export const zohoworkdrive = defineProvider({
  id: 'zohoworkdrive', name: 'Zoho WorkDrive', docs: `${ref}/oauth-authentication-overview.html`,
  categories: ['storage'],
  fields: [{ name: 'accountsHost', title: 'Data centre', choices: accounts, default: 'accounts.zoho.com',
    help: 'The Zoho Accounts host of your data centre, by the domain you reach WorkDrive on: United States (zoho.com) accounts.zoho.com, Europe (zoho.eu) accounts.zoho.eu, India (zoho.in) accounts.zoho.in, Australia (zoho.com.au) accounts.zoho.com.au, Japan (zoho.jp) accounts.zoho.jp, Canada (zohocloud.ca) accounts.zohocloud.ca, Saudi Arabia (zoho.sa) accounts.zoho.sa.' }],
  // The client is registered in Zoho's US centre, the consent host being the centre "where your app is registered"
  // (https://www.zoho.com/developer/oauth/web-server-apps/get-authorization-code.html): one registered in another
  // centre cannot use this entry. It enables Multi DC, its id common to all centres, its secret per centre (an app
  // passes the connection's centre's) unless one serves all: https://www.zoho.com/developer/oauth/multi-dc-support.html
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://accounts.zoho.com/oauth/v2/auth', tokenUrl: 'https://{accountsHost}/oauth/v2/token',
    scopeSeparator: ',', authorizeParams: { response_type: 'code', access_type: 'offline' },
    send: { header: 'authorization', value: 'Zoho-oauthtoken {token}' },
    help: "It reaches every team folder and file you can see in Zoho WorkDrive: each file's content, versions and comments, who it is shared with, its external share links and who viewed or downloaded it, and it can ask Zia about a file's content. It could also upload files and new versions of them, copy files and folders, zip and unzip them into new files, create link files and Zoho documents, convert files to Zoho formats, and generate AI summaries of files." }],
  // Making or changing external links and team-folder members needs scopes of their own; the entry sends nothing else
  // its scopes allow.
  scopes: { default: ['WorkDrive.users.READ', 'WorkDrive.teamfolders.READ', 'WorkDrive.files.READ', 'WorkDrive.files.CREATE'] },
  save: { apiDomain: 'tokenAnswer.api_domain' },
  // The API hosts first, so the kit's named host is one. Every request names the JSON:API media type (415 without it):
  // https://www.zoho.com/workdrive/developer/docs/api/v1/getting-started-request-header.html
  // No revoke: WorkDrive's pages document none, and Zoho's disagree on host and path. Its products' pages put the token
  // in the URL's query on the person's Accounts host ("{Accounts_URL}/oauth/v2/token/revoke?token={refresh_token}",
  // https://www.zoho.com/crm/developer/docs/api/v8/revoke-tokens.html); the Accounts page a form to
  // "{accounts-server-url}/oauth/v2/revoke/token", the host "where your app is registered":
  // https://www.zoho.com/accounts/protocol/oauth/revoke-refresh-token.html
  http: { baseUrl: 'https://{apiDomain}/workdrive/api/v1', host: [...apis, ...accounts],
    headers: { accept: 'application/vnd.api+json', 'content-type': 'application/vnd.api+json' }, retry: {} },
  identify: { request: { path: '/users/me' }, id: 'data.id', name: ['data.attributes.display_name', 'data.attributes.email_id'] },
  errors: { detail: 'errors.0.id' },
  // Counted from 0: https://www.zoho.com/workdrive/developer/docs/api/v1/getting-started-pagination.html
  paging: { offset: { kind: 'offset', send: { query: 'page[offset]' }, list: 'data' } },
  operations: {
    'teamFolders.list': { docs: `${ref}/get-team-folders-in-a-team.html`, path: '/teams/{team_id}/teamfolders', paging: 'offset',
      records: 'data', params: { team_id: { in: 'path', type: 'string', required: true, description: "The team's id." }, ...limit },
      result: { data: [teamFolder] } },
    'files.list': { docs: `${ref}/list-files-folders-inside-a-folder.html`, path: '/files/{folder_id}/files', paging: 'offset',
      records: 'data', noContent: 'null',
      params: { folder_id: { in: 'path', type: 'string', required: true, description: "The folder's id: a folder's `id`, or a file's `parent_id`." },
        ...limit },
      result: { data: [file] } },
    'files.get': { docs: `${ref}/get-file-folder-info.html`, path: '/files/{resource_id}', params: resource, result: { data: file } },
    'versions.list': { docs: `${ref}/get-file-versions.html`, path: '/files/{resource_id}/versions', params: resource,
      result: { data: [version] } },
    // Adds a folder in a folder or a team folder. A name in use is refused: 400 `R002`, "Folder with same name
    // exists". The page's answer sample is not the folder, so the answer is read as its entities are, under `data`.
    'folders.create': { docs: `${ref}/create-folder.html`, method: 'POST', path: '/files', kind: 'write',
      params: { data: { in: 'body', type: { type: 'files', attributes: { name: 'string', parent_id: 'string' } }, required: true,
        description: 'The new folder: its `name` (at most 200 characters) and `parent_id`, a folder or team folder id.' } },
      result: { 'data?': file } },
  },
});
