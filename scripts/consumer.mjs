import { execFileSync } from 'node:child_process';
import { cpSync, globSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

const root = realpathSync(resolve(import.meta.dirname, '..'));
// Must be outside the checkout so resolution cannot leak into repo node_modules.
const temporary = realpathSync(tmpdir());
const up = relative(root, temporary);
if (up !== '..' && !up.startsWith(`..${sep}`) && !isAbsolute(up)) {
  console.error(`consumer: the temporary folder ${temporary} is inside the checkout, where the checkout's own packages would be found; set TMPDIR to a folder outside it`);
  process.exit(1);
}
const dir = realpathSync(mkdtempSync(join(temporary, '0-integrations-consumer-')));
const run = (command, args, cwd = dir) => execFileSync(command, args, { cwd, stdio: 'inherit' });
const write = (name, text) => writeFileSync(join(dir, name), text);
const readme = readFileSync(join(root, 'README.md'), 'utf8');
const example = (heading, language) => {
  const section = readme.split(`## ${heading}\n`)[1]?.split('\n## ')[0];
  const body = section?.split(`\`\`\`${language}\n`)[1]?.split('\n```')[0];
  if (!body) throw new Error(`missing ${heading} ${language} example`);
  return body;
};
try {
  run('pnpm', ['pack', '--pack-destination', dir], root);
  const tarball = readdirSync(dir).find(file => file.endsWith('.tgz'));
  const version = name => JSON.parse(readFileSync(join(root, 'node_modules', name, 'package.json'), 'utf8')).version;
  const { packageManager } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  write('package.json', JSON.stringify({ name: 'consumer', private: true, type: 'module', packageManager }));
  const add = (...packages) => run('pnpm', ['add', '--prefer-offline', ...packages]);
  add(`./${tarball}`, `@types/node@${version('@types/node')}`);
  const installed = realpathSync(join(dir, 'node_modules/0-integrations'));
  const { exports } = JSON.parse(readFileSync(join(installed, 'package.json'), 'utf8'));
  const subpaths = Object.keys(exports).flatMap(key => (key === './catalogue/*'
    ? readdirSync(join(installed, 'dist/catalogue')).filter(file => file.endsWith('.js')).map(file => `./catalogue/${file.slice(0, -3)}`)
    : [key]));
  const sql = subpaths.filter(path => path.endsWith('.sql'));
  // Each of these needs an optional peer, which is installed further down.
  const modules = subpaths.filter(path => !path.endsWith('.sql') && !['./react', './react-operations', './mcp', './opentelemetry'].includes(path));
  write('imports.mjs', ["import { readFileSync } from 'node:fs';", "import { fileURLToPath } from 'node:url';",
    "import assert from 'node:assert/strict';",
    "assert.throws(() => import.meta.resolve('react'), { code: 'ERR_MODULE_NOT_FOUND' });",
    "assert.throws(() => import.meta.resolve('@modelcontextprotocol/server'), { code: 'ERR_MODULE_NOT_FOUND' });",
    "assert.throws(() => import.meta.resolve('@opentelemetry/api'), { code: 'ERR_MODULE_NOT_FOUND' });",
    ...modules.map(path => `await import('0-integrations${path.slice(1)}'${path.endsWith('.json') ? ", { with: { type: 'json' } }" : ''});`),
    ...sql.map(path => `if (!/(?:create|alter) (?:unlogged )?table/iu.test(readFileSync(fileURLToPath(import.meta.resolve('0-integrations${path.slice(1)}')), 'utf8'))) throw new Error('${path} is empty');`)].join('\n'));
  run('node', ['imports.mjs']);
  const named = modules.map((path, at) => (path.endsWith('.json') ? `import m${String(at)} from '0-integrations${path.slice(1)}' with { type: 'json' };`
    : `import type * as m${String(at)} from '0-integrations${path.slice(1)}';`)).join('\n');
  write('consumer.ts', `${named}
import { signInWith } from '0-integrations/catalogue';
import { attio } from '0-integrations/catalogue/attio';
import { notion } from '0-integrations/catalogue/notion';
import { client } from '0-integrations/client';
import { finishConnect } from '0-integrations/connect';
import { integrations, type IntegrationsConfig, type Owner } from '0-integrations/handler';
import { brevo } from '0-integrations/catalogue/brevo';
import { slack } from '0-integrations/catalogue/slack';
import { slackClient } from '0-integrations/slack';
import { microsoft } from '0-integrations/catalogue/microsoft';
import { graphMailbox } from '0-integrations/microsoft';
import { aircall } from '0-integrations/catalogue/aircall';

declare const config: Omit<IntegrationsConfig, 'entries' | 'oauth'>, owner: Owner;
const confidential = { client: { clientId: 'id', clientSecret: 'secret' } };
const app = integrations({ ...config, entries: [brevo, slack, microsoft],
  oauth: { brevo: { client: { clientId: 'id' } }, slack: confidential, microsoft: confidential } });
const chat = await app.open(slack, 'one', owner), mail = await app.open(microsoft, 'two', owner);
if (chat) await slackClient(chat).channels();
if (mail) await graphMailbox(mail).identify();
const transcript = await client(aircall, { token: 'key', values: { apiId: 'id' } }).calls.transcript({ callId: 1 });
export const text: string | undefined = transcript?.transcription.content.utterances[0]?.text;
export const connected = finishConnect(signInWith(attio, 'key'), { secret: { apiKey: 'a-key' } });
export const page: Promise<{ markdown: string; truncated: boolean }> = client(notion, { token: 'a-key' }).pages.markdown({ pageId: 'p1' });
`);
  write('quickstart.ts', example('Quickstart', 'ts'));
  write('tsconfig.json', JSON.stringify({ compilerOptions: { strict: true, module: 'nodenext', moduleResolution: 'nodenext',
    target: 'es2023', types: ['node'], jsx: 'react-jsx', resolveJsonModule: true }, include: ['consumer.ts', 'quickstart.ts', 'screen.tsx', 'mcp.ts', 'spans.ts', 'operations.tsx'] }));
  const tsc = join(root, 'node_modules/.bin/tsc');
  run(tsc, ['-p', dir]);
  const form = example('Quickstart', 'html');
  const method = /method="(\w+)"/u.exec(form)?.[1], action = /action="([^"]+)"/u.exec(form)?.[1];
  if (!method || !action) throw new Error('incomplete quickstart form');
  write('start.mjs', `import assert from 'node:assert/strict';
import { linearApp } from './quickstart.js';
const app = linearApp(async () => ({ tenantId: 'tenant', ownerId: 'user' }), { clientId: 'id', clientSecret: 'secret' });
const origin = 'http://localhost:3000';
const response = await app.handler(new Request(new URL(${JSON.stringify(action)}, origin),
  { method: ${JSON.stringify(method)}, headers: { origin }, body: new URLSearchParams() }));
assert.equal(response.status, 303);
const consent = new URL(response.headers.get('location'));
assert.equal(consent.origin + consent.pathname, 'https://linear.app/oauth/authorize');
assert.equal(consent.searchParams.get('redirect_uri'), origin + '/api/integrations/callback/linear');
assert.ok(consent.searchParams.get('state'));
`);
  run('node', ['start.mjs']);
  write('mcp.ts', `import { mcpHandler } from '0-integrations/mcp';
import type { AgentTool } from '0-integrations/tools';
declare const tools: AgentTool[];
export const answer: Promise<Response> = mcpHandler({ name: 'consumer', version: '1.0.0' })(new Request('https://app.test/mcp'), tools);
`);
  for (const sdk of ['2.0.0', version('@modelcontextprotocol/server')]) {
    add(`@modelcontextprotocol/server@${sdk}`);
    run(tsc, ['-p', dir]);
    run('node', ['--input-type=module', '--eval', `import { mcpHandler } from '0-integrations/mcp';
    const { status } = await mcpHandler({ name: 'consumer', version: '1.0.0' })(new Request('https://app.test/mcp'), []);
    if (status !== 405) throw new Error('the MCP endpoint answered a GET with ' + status);`]);
  }
  write('spans.ts', `import { linear } from '0-integrations/catalogue/linear';
import { client } from '0-integrations/client';
import type { IntegrationsConfig } from '0-integrations/handler';
import { callSpans } from '0-integrations/opentelemetry';
export const config: Pick<IntegrationsConfig, 'onCall'> = { onCall: callSpans() };
export const api = client(linear, { token: 'a-token', onCall: callSpans() });
`);
  for (const sdk of ['1.0.0', version('@opentelemetry/api')]) {
    add(`@opentelemetry/api@${sdk}`);
    run(tsc, ['-p', dir]);
    run('node', ['--input-type=module', '--eval', `import { callSpans } from '0-integrations/opentelemetry';
    const request = { method: 'GET', host: 'api.test:8443', startedAt: Date.now(), durationMs: 1, status: 200 };
    callSpans()({ provider: 'x', operation: null, method: 'GET', kind: 'read', path: null, startedAt: Date.now(), durationMs: 1, status: 200, errorCode: null, detail: null, requestId: null, requests: [request] });`]);
  }
  write('screen.tsx', example('Connect UI', 'tsx'));
  write('operations.tsx', `import { Operations } from '0-integrations/react-operations';
export default function Support() { return <Operations base="/api/operations" words={{ 'view.log': 'History' }} className="support" />; }
`);
  for (const peers of [['react@18.2.0', '@types/react@18.2.0', '@types/scheduler@0.16.8'],
    [`react@${version('react')}`, `@types/react@${version('@types/react')}`]]) {
    add(...peers);
    run(tsc, ['-p', dir]);
    run('node', ['--input-type=module', '--eval', "import Screen from './screen.js'; import Support from './operations.js'; if (!Screen().type || !Support().type) throw new Error('missing component');"]);
  }
  const typescript = realpathSync(join(root, 'node_modules/typescript'));
  const outside = execFileSync(tsc, ['-p', dir, '--listFilesOnly'], { cwd: dir, encoding: 'utf8' }).split('\n')
    .filter(file => file !== '' && !file.startsWith(dir) && !file.startsWith(typescript));
  if (outside.length > 0) throw new Error(`these files are not in the tarball's install: ${outside.join(', ')}`);
  const zod = globSync('dist/**/*.d.ts', { cwd: installed }).filter(file => /["']zod(\/[^"']*)?["']/u.test(readFileSync(join(installed, file), 'utf8')));
  if (zod.length > 0) throw new Error(`these declaration files name zod: ${zod.join(', ')}`);
  // @types/react < 18.2.7 lacks the JSX namespace; public components must return ReactElement.
  const jsx = globSync('dist/**/*.d.ts', { cwd: installed }).filter(file => /\bJSX\./u.test(readFileSync(join(installed, file), 'utf8')));
  if (jsx.length > 0) throw new Error(`these declaration files name React's JSX namespace, which React 18.2's types lack: ${jsx.join(', ')}`);
  if (process.argv.includes('--browser')) {
    const server = process.env.INTEGRATIONS_TEST_DATABASE_URL;
    if (!server) throw new Error('The browser tests require INTEGRATIONS_TEST_DATABASE_URL');
    const { testDatabase } = await import('../e2e/support/database.ts');
    // e2e types import its optional AI peer even for deterministic tests.
    add(`react-dom@${version('react-dom')}`, `postgres@${version('postgres')}`,
      'e2e@0.26.1', '@e2e-dev/web@0.17.2', 'esbuild@0.28.2', 'ai@7.0.186', '@types/json-schema@7.0.15');
    cpSync(join(root, 'scripts/browser'), dir, { recursive: true });
    cpSync(join(root, 'examples/reference-app/app.ts'), join(dir, 'app.ts'));
    const strict = ['--strict', '--module', 'nodenext', '--target', 'es2024'];
    // Reference app needs Node RequestInit.duplex; browser test needs DOM types.
    run(tsc, [...strict, '--lib', 'es2024', '--types', 'node', '--declaration', '--outDir', 'tests', 'app.ts']);
    write('mount.js', `import { createElement } from 'react'; import { createRoot } from 'react-dom/client';
      import Screen from './screen.js'; createRoot(document.body).render(createElement(Screen));`);
    run(join(dir, 'node_modules/.bin/esbuild'), ['mount.js', '--bundle', '--minify', '--outfile=bundle.js']);
    write('mount-operations.js', `import { createElement } from 'react'; import { createRoot } from 'react-dom/client';
      import { Operations } from '0-integrations/react-operations'; createRoot(document.body).render(createElement(Operations, { base: '/api/operations' }));`);
    run(join(dir, 'node_modules/.bin/esbuild'), ['mount-operations.js', '--bundle', '--minify', '--outfile=operations.js']);
    run(tsc, [...strict, '--noEmit', 'e2e.config.ts', 'tests/connect.e2e.ts', 'tests/operations.e2e.ts']);
    // Each with a database of its own: the operator screens show every connection there is.
    for (const test of ['connect', 'operations']) {
      const { url, drop } = await testDatabase(server);
      try {
        execFileSync(join(dir, 'node_modules/.bin/e2e'), ['run', `tests/${test}.e2e.ts`, '--retries', '0', '--reporter', 'list'], {
          cwd: dir, stdio: 'inherit', env: { ...process.env, E2E_TELEMETRY_DISABLED: '1', INTEGRATIONS_TEST_DATABASE_URL: url },
        });
      } finally { await drop(); }
    }
  }
  console.log(`consumer: ${process.version}, ${subpaths.length} subpaths, server-only Linear redirect, React 18.2.0 and ${version('react')} passed`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
