import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const fail = reason => { console.error(reason); process.exit(1); };
const USAGE = 'usage: pnpm new <id> [--auth key|oauth2|token], where <id> is lowercase letters and digits starting with a letter';
let parsed;
try {
  parsed = parseArgs({ allowPositionals: true, options: { auth: { type: 'string', multiple: true, default: ['key'] } } });
} catch { fail(USAGE); }
const { positionals: [id = '', ...extra], values: { auth: [auth, ...repeated] } } = parsed;
if (extra.length > 0 || repeated.length > 0 || !/^[a-z][a-z0-9]*$/u.test(id)) fail(USAGE);

const RESERVED = new Set(('arguments await break case catch class const continue debugger default delete do else enum eval export '
  + 'extends false finally for function if implements import in instanceof interface let new null package private protected public '
  + 'return static super switch this throw true try typeof var void while with yield').split(' '));
if (RESERVED.has(id)) fail(`${id} is a word JavaScript reserves, so it cannot name the entry's export: pick another id`);

const AUTH_BLOCKS = {
  key: `  fields: [{ name: 'apiKey', title: 'API key', secret: true }],\n  auth: [{ kind: 'key' }],`,
  oauth2: `  auth: [{ kind: 'oauth2', authorizeUrl: 'https://TODO/authorize', tokenUrl: 'https://TODO/token', authorizeParams: { response_type: 'code' } }],\n  scopes: { default: ['TODO'] },\n  revoke: { url: 'https://TODO/revoke', token: ['refresh', 'access'] },`,
  token: `  fields: [{ name: 'clientId', title: 'Client ID' }, { name: 'clientSecret', title: 'Client secret', secret: true }],\n  auth: [{ kind: 'token', request: { url: 'https://TODO/token', body: { grant_type: 'client_credentials' }, basic: ['{clientId}', '{clientSecret}'] } }],`,
};
if (!Object.hasOwn(AUTH_BLOCKS, auth)) fail(`unknown --auth ${JSON.stringify(auth)}: expected key, oauth2, or token`);

const path = `src/catalogue/${id}.ts`;
const skeleton = `import { defineProvider } from '../catalogue-helpers.js';

export const ${id} = defineProvider({
  id: '${id}', name: 'TODO', docs: 'https://TODO', categories: [],
${AUTH_BLOCKS[auth]}
  http: { baseUrl: 'https://TODO' },
  identify: { request: { path: '/TODO' }, id: 'TODO', name: 'TODO' },
});
`;

try {
  writeFileSync(path, skeleton, { flag: 'wx' });
} catch (error) {
  fail(error.code === 'EEXIST' ? `${path} exists: pick another id or edit that entry`
    : `cannot write ${path}: run pnpm new from the repository's root`);
}
console.log(`${path}\nNext: fill it from the provider's docs, then pnpm providers && pnpm check.`);
