import { defineProvider } from '../catalogue.js';

/** Metabase signed in as a person, on a self-hosted server. Each process signs in its own session, which lasts
 * 14 days by default (`MAX_SESSION_AGE`); Metabase documents no limit on a person's sessions, so processes do not end
 * each other's. The host is typed, so it is reached only through the address guard unless the app passes its own
 * `fetch`. The account is the email entered, local to that host: an app keys the connection by host and account id. */
export const metabase = defineProvider({
  id: 'metabase', name: 'Metabase', docs: 'https://www.metabase.com/articles/set-up-metabase-from-code-with-the-api',
  categories: ['analytics'],
  fields: [{ name: 'host', title: 'Metabase host', help: 'The host name of your self-hosted Metabase as its Site URL gives it (the web address people use to access it), such as metabase.example.com, without https://. If its HTTPS port is not 443, add it (metabase.example.com:8443); if it runs on a subpath, add that too (example.com/metabase), though Metabase does not officially support a subpath. Its HTTP port (MB_JETTY_PORT, 3000 by default) and any other plain HTTP server, or one with a certificate that is not publicly trusted, cannot connect. Not for a Metabase Cloud account.' },
    { name: 'username', title: 'Email' }, { name: 'password', title: 'Password', secret: true }],
  auth: [{ kind: 'token', send: { header: 'x-metabase-session' }, request: { url: 'https://{host}/api/session',
    json: true, token: 'id', body: { username: '{username}', password: '{password}' } } }],
  http: { baseUrl: 'https://{host}/api', host: '*' },
  identify: { id: '{connection.username}' },
});
