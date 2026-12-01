import { defineProvider } from '../catalogue.js';

/** Metabase with a group's API key, which acts as a user Metabase makes for the key, not as the person `metabase` signs
 * in with a password. The host is typed, so it is reached only through the address guard unless the app passes its own
 * `fetch`. The account is the key's own user, local to that host: an app keys the connection by host and account id. */
export const metabasekey = defineProvider({
  id: 'metabasekey', name: 'Metabase (API key)', docs: 'https://www.metabase.com/docs/latest/people-and-groups/api-keys',
  categories: ['analytics'],
  fields: [{ name: 'host', title: 'Metabase host', help: 'The host name of your Metabase, without https://: for a self-hosted one, as its Site URL gives it (the web address people use to access it), such as metabase.example.com; on Metabase Cloud, yourcompany.metabaseapp.com or its custom domain. If a self-hosted Metabase\'s HTTPS port is not 443, add it (metabase.example.com:8443); if it runs on a subpath, add that too (example.com/metabase), though Metabase does not officially support a subpath. Its HTTP port (MB_JETTY_PORT, 3000 by default) and any other plain HTTP server, or one with a certificate that is not publicly trusted, cannot connect, nor can a Metabase Cloud instance whose IP allowlist leaves out the address the app connects from.' },
    { name: 'apiKey', title: 'API key', secret: true,
      help: 'For your own Metabase: on Metabase Cloud and the paid plans, Metabase\'s terms let only your employees and independent contractors use it, for your internal business purposes. In the Admin settings: Settings, Authentication, API Keys, Manage, then Create API Key; Metabase shows it once, and it works until it is deleted or regenerated. The key acts as the group you choose for it, not as a person: it has the same permissions as that group, and through the API it can do whatever that group can, changes included, so a key in the Administrators group has unrestricted access to all data and can change the Admin settings. For a narrow key, make a group with access to only what this app needs and choose it for the key. If that group is deleted, the key keeps working in the All Users group.' }],
  auth: [{ kind: 'key', send: { header: 'x-api-key' } }],
  http: { baseUrl: 'https://{host}/api', host: '*' },
  // Every operation of the API reference takes the key, which comes with a user of its own: the current user here.
  // https://www.metabase.com/docs/latest/api
  identify: { request: { path: '/user/current' }, id: 'id', name: 'common_name' },
});
