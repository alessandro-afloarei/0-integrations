import { defineProvider } from '../catalogue.js';

/** Seafile on the person's own server: their email and password ask for an account token, which reaches every library
 * the account can, shared and group ones too. An upload goes through a link the server answers, and is not declared.
 * The answers' `avatar_url` and `creator_avatar_url` are left out. Not for SeafilePlus Cloud or an account
 * with two-factor authentication. */
const ref = 'https://seafile-api.readme.io/reference/';
const repo = { repo_id: { in: 'path', type: 'string', required: true, description: "The library's id." } } as const;

export const seafile = defineProvider({
  id: 'seafile', name: 'Seafile', docs: `${ref}authentication`,
  categories: ['storage'],
  // Not for SeafilePlus Cloud, "a SaaS provided by Seafile" (https://www.seafile.com/en/product/seafile_plus_cloud/),
  // whose terms say "Don’t share your account credentials" (https://www.seafile.com/en/terms_of_service/): this sign-in
  // keeps the password with the app, to ask for a new token. An account with two-factor authentication cannot connect:
  // the one-time code, "only needed if 2FA is activated for your account", cannot be asked for each new token.
  fields: [{ name: 'server', title: 'Seafile server', help: 'The host name of your own Seafile server, version 11.0 or later, such as seafile.example.com, without https://. If it is available on a non-standard port, add the port it answers HTTPS on (seafile.example.com:8443). The server must answer on HTTPS with a publicly trusted certificate: Seahub on 8000 or the file server on 8082 reached directly (plain HTTP, with no proxy in front), any other server on plain HTTP, or one with a self-signed certificate cannot connect. Not for a SeafilePlus Cloud account, or an account with two-factor authentication.' },
    { name: 'username', title: 'Email' }, { name: 'password', title: 'Password', secret: true,
      help: 'With it the app acts as your account in every library your account reaches, and can read your files\' contents.' }],
  // https://seafile-api.readme.io/reference/post_api2-auth-token
  auth: [{ kind: 'token', request: { url: 'https://{server}/api2/auth-token/', json: true, token: 'token',
    body: { username: '{username}', password: '{password}' } } }],
  // A 429 asks for a backoff: https://seafile-api.readme.io/reference/errors
  http: { baseUrl: 'https://{server}', host: '*', retry: {} },
  paging: { history: { kind: 'cursor', next: 'next_start_commit', send: { query: 'commit_id' } } },
  // `email` is the account's unchangeable user id (https://seafile-api.readme.io/reference/terms), not its address.
  identify: { request: { path: '/api2/account/info/' }, id: 'email', name: ['name', 'contact_email'] },
  operations: {
    'libraries.list': { docs: `${ref}get_api2-repos`, path: '/api2/repos/',
      params: { type: { in: 'query', type: 'string', enum: ['mine', 'shared', 'group', 'org'], description: 'Without it, every library the account can reach.' },
        nameContains: { in: 'query', type: 'string', description: 'Part of the library name.' } },
      result: [{ id: 'string', 'name?': 'string', 'type?': 'string', 'owner?': 'string', 'size?': 'integer', 'mtime?': 'number',
        'encrypted?': 'boolean', 'permission?': 'string' }] },
    'items.list': { docs: `${ref}get_api2-repos-repo-id-dir`, path: '/api2/repos/{repo_id}/dir/',
      params: { ...repo, p: { in: 'query', type: 'string', description: 'The folder path, such as /docs.' },
        t: { in: 'query', type: 'string', enum: ['f', 'd'], description: '`f` for files only, `d` for folders only.' },
        recursive: { in: 'query', type: 'string', enum: ['0', '1'], description: '`1` lists every level below the folder.' } },
      result: [{ id: 'string', 'name?': 'string', 'type?': 'string', 'size?': 'integer', 'mtime?': 'number', 'permission?': 'string' }] },
    'items.search': { docs: `${ref}get_api-v2-1-search-file`, path: '/api/v2.1/search-file/',
      params: { repo_id: { in: 'query', type: 'string', required: true, description: "The library's id." },
        q: { in: 'query', type: 'string', required: true, description: 'Part of the file name.' } },
      result: { data: [{ path: 'string', 'size?': 'integer', 'mtime?': 'string', 'type?': 'string' }] } },
    'files.get': { docs: `${ref}get_api2-repos-repo-id-file-detail`, path: '/api2/repos/{repo_id}/file/detail/',
      params: { ...repo, p: { in: 'query', type: 'string', required: true, description: "The file's path, such as /docs/a.pdf." } },
      result: { id: 'string', 'name?': 'string', 'type?': 'string', 'size?': 'integer', 'last_modified?': 'string', 'permission?': 'string' } },
    'versions.list': { docs: `${ref}get_api-v2-1-repos-repo-id-file-history`, path: '/api/v2.1/repos/{repo_id}/file/history/',
      paging: 'history', records: 'data',
      params: { ...repo, path: { in: 'query', type: 'string', required: true, description: "The file's path." } },
      result: { data: [{ commit_id: 'string', 'rev_file_id?': 'string', 'path?': 'string', 'size?': 'integer', 'ctime?': 'string',
        'creator_email?': 'string', 'rev_renamed_old_path?': 'string' }] } },
    // `usage` and `total` are left out: the page shows each as a string (`"22020651,"`), and no page settles their
    // type.
    'usage.get': { docs: `${ref}get_api2-account-info`, path: '/api2/account/info/',
      result: { 'space_usage?': 'string' } },
    // The answer is the link itself, a JSON string ("Return a download link for this file"), in the sample on the
    // server under `/seafhttp/`. It is fetched bare and never handed over: no page says whether it needs the account
    // token. `reuse`, to open the link "more than once in one hour", is never sent.
    'files.download': { docs: `${ref}get_api2-repos-repo-id-file`, path: '/api2/repos/{repo_id}/file/', result: 'bytes', link: true,
      params: { ...repo, p: { in: 'query', type: 'string', required: true, description: "The file's path, such as /docs/a.pdf." } } },
    // The file as it was at a commit. The answer is the link itself, as the download's ("Return to the link to download
    // the file"), and is fetched bare and never handed over.
    'versions.download': { docs: `${ref}get_api2-repos-repo-id-file-revision`, path: '/api2/repos/{repo_id}/file/revision/', result: 'bytes', link: true,
      params: { ...repo, p: { in: 'query', type: 'string', required: true, description: "The file's path, such as /docs/a.pdf." },
        commit_id: { in: 'query', type: 'string', required: true, description: "The commit's id, such as a `commit_id` of `versions.list`." } } },
    // Adds a folder, never replacing one: "Newly created directory will be renamed if the name is duplicated."
    'folders.create': { docs: `${ref}post_api2-repos-repo-id-dir`, method: 'POST', kind: 'write', path: '/api2/repos/{repo_id}/dir/',
      multipart: true, params: { ...repo, p: { in: 'query', type: 'string', required: true, description: "The new folder's path, never `/`." },
        operation: { in: 'form', type: 'mkdir', required: true, description: 'Creates the folder.' } },
      result: 'string' },
  },
});
