// Packs the package and checks it as a consumer installs it, React beside it for `0-integrations/react`: every subpath
// imports (a SQL file reads), a consumer file naming every module subpath's types type-checks under nodenext, and no
// declaration file names zod, which stays private to the library, or React's JSX namespace, which React 18.2 lacks.
import { execFileSync } from 'node:child_process';
import { globSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

const root = realpathSync(resolve(import.meta.dirname, '..'));
// Outside the checkout (the system's temporary folder, `TMPDIR` honoured), so neither Node nor TypeScript can find a
// package in the checkout's own node_modules that the tarball does not install.
const temporary = realpathSync(tmpdir());
// `..`, or `..` and a separator: a folder of the checkout named `..scratch` is inside it.
const up = relative(root, temporary);
if (up !== '..' && !up.startsWith(`..${sep}`) && !isAbsolute(up)) {
  console.error(`consumer: the temporary folder ${temporary} is inside the checkout, where the checkout's own packages would be found; set TMPDIR to a folder outside it`);
  process.exit(1);
}
const dir = realpathSync(mkdtempSync(join(temporary, '0-integrations-consumer-')));
const run = (command, args, cwd = dir) => execFileSync(command, args, { cwd, stdio: 'inherit' });
const write = (name, text) => writeFileSync(join(dir, name), text);
try {
  run('pnpm', ['pack', '--pack-destination', dir], root);
  const tarball = readdirSync(dir).find(file => file.endsWith('.tgz'));
  // The checkout's own versions: `@types/node`, and React, the optional peer `0-integrations/react` imports, with its types.
  const version = name => JSON.parse(readFileSync(join(root, 'node_modules', name, 'package.json'), 'utf8')).version;
  // The checkout's own pnpm, so the install prefers the store the checkout installed from and fetches only what it
  // lacks, as a consumer's install does (a fresh machine's metadata cache is empty, where `--offline` cannot resolve).
  const { packageManager } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  write('package.json', JSON.stringify({ name: 'consumer', private: true, type: 'module', packageManager }));
  run('pnpm', ['add', '--prefer-offline', `./${tarball}`, ...['@types/node', 'react', '@types/react'].map(name => `${name}@${version(name)}`)]);
  const installed = realpathSync(join(dir, 'node_modules/0-integrations'));
  const { exports } = JSON.parse(readFileSync(join(installed, 'package.json'), 'utf8'));
  // Each key of `exports`, the wildcard as each built catalogue file.
  const subpaths = Object.keys(exports).flatMap(key => (key === './catalogue/*'
    ? readdirSync(join(installed, 'dist/catalogue')).filter(file => file.endsWith('.js')).map(file => `./catalogue/${file.slice(0, -3)}`)
    : [key]));
  // A `.sql` subpath is a file to read, not a module: it is resolved and read, never imported or named as types.
  const sql = subpaths.filter(path => path.endsWith('.sql'));
  const modules = subpaths.filter(path => !path.endsWith('.sql'));
  write('imports.mjs', ["import { readFileSync } from 'node:fs';", "import { fileURLToPath } from 'node:url';",
    ...modules.map(path => `await import('0-integrations${path.slice(1)}'${path.endsWith('.json') ? ", { with: { type: 'json' } }" : ''});`),
    ...sql.map(path => `if (!/(?:create|alter) table/iu.test(readFileSync(fileURLToPath(import.meta.resolve('0-integrations${path.slice(1)}')), 'utf8'))) throw new Error('${path} is empty');`)].join('\n'));
  run('node', ['imports.mjs']);
  // Every subpath's declarations, so one naming a package the tarball does not install fails the check.
  const named = modules.map((path, at) => (path.endsWith('.json') ? `import m${String(at)} from '0-integrations${path.slice(1)}' with { type: 'json' };`
    : `import type * as m${String(at)} from '0-integrations${path.slice(1)}';`)).join('\n');
  write('consumer.ts', `${named}
import { signInWith } from '0-integrations/catalogue';
import { attio } from '0-integrations/catalogue/attio';
import { notion } from '0-integrations/catalogue/notion';
import { client } from '0-integrations/client';
import { finishConnect } from '0-integrations/connect';
import { Connect } from '0-integrations/react';
import { createElement } from 'react';

export const connected = finishConnect(signInWith(attio, 'key'), { secret: { apiKey: 'a-key' } });
export const page: Promise<{ markdown: string; truncated: boolean }> = client(notion, { token: 'a-key' }).pages.markdown({ pageId: 'p1' });
export const screen = createElement(Connect, { base: '/api/integrations', words: { 'label:connect': 'Connect {provider}' } });
`);
  write('tsconfig.json', JSON.stringify({ compilerOptions: { strict: true, module: 'nodenext', moduleResolution: 'nodenext',
    target: 'es2023', types: ['node'], noEmit: true, resolveJsonModule: true }, include: ['consumer.ts'] }));
  const tsc = join(root, 'node_modules/.bin/tsc');
  run(tsc, ['-p', dir]);
  // Every file TypeScript reads, its own libraries aside, is the consumer's install: none is found further up the tree.
  const typescript = realpathSync(join(root, 'node_modules/typescript'));
  const outside = execFileSync(tsc, ['-p', dir, '--listFilesOnly'], { cwd: dir, encoding: 'utf8' }).split('\n')
    .filter(file => file !== '' && !file.startsWith(dir) && !file.startsWith(typescript));
  if (outside.length > 0) throw new Error(`these files are not in the tarball's install: ${outside.join(', ')}`);
  const zod = globSync('dist/**/*.d.ts', { cwd: installed }).filter(file => /["']zod(\/[^"']*)?["']/u.test(readFileSync(join(installed, file), 'utf8')));
  if (zod.length > 0) throw new Error(`these declaration files name zod: ${zod.join(', ')}`);
  // `@types/react` before 18.2.7 has no `JSX` namespace, and the peer range starts at 18.2.0: a component's declared
  // return type is one every version has (`ReactElement`).
  const jsx = globSync('dist/**/*.d.ts', { cwd: installed }).filter(file => /\bJSX\./u.test(readFileSync(join(installed, file), 'utf8')));
  if (jsx.length > 0) throw new Error(`these declaration files name React's JSX namespace, which React 18.2's types lack: ${jsx.join(', ')}`);
  console.log(`consumer: ${subpaths.length} subpaths resolve (each module imports, each SQL file reads), a consumer file naming the modules type-checks, no declaration names zod or React's JSX namespace`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
