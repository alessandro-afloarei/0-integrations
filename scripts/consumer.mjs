// Packs the package and checks it as a consumer installs it, with no network: every subpath imports, a consumer file
// type-checks under nodenext, and no declaration file names zod, which stays private to the library.
import { execFileSync } from 'node:child_process';
import { globSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dir = mkdtempSync(join(root, '.consumer-test-'));
const run = (command, args) => execFileSync(command, args, { cwd: dir, stdio: 'inherit' });
const write = (name, text) => writeFileSync(join(dir, name), text);
try {
  run('pnpm', ['pack', '--pack-destination', dir]);
  const tarball = readdirSync(dir).find(file => file.endsWith('.tgz'));
  const types = JSON.parse(readFileSync(join(root, 'node_modules/@types/node/package.json'), 'utf8')).version;
  write('package.json', JSON.stringify({ name: 'consumer', private: true, type: 'module' }));
  run('pnpm', ['add', '--offline', `./${tarball}`, `@types/node@${types}`]);
  const installed = realpathSync(join(dir, 'node_modules/0-integrations'));
  const { exports } = JSON.parse(readFileSync(join(installed, 'package.json'), 'utf8'));
  // Each key of `exports`, the wildcard as each built catalogue file.
  const subpaths = Object.keys(exports).flatMap(key => (key === './catalogue/*'
    ? readdirSync(join(installed, 'dist/catalogue')).filter(file => file.endsWith('.js')).map(file => `./catalogue/${file.slice(0, -3)}`)
    : [key]));
  write('imports.mjs', subpaths.map(path => `await import('0-integrations${path.slice(1)}'${path.endsWith('.json') ? ", { with: { type: 'json' } }" : ''});`).join('\n'));
  run('node', ['imports.mjs']);
  write('consumer.ts', `import { signInWith } from '0-integrations/catalogue';
import { attio } from '0-integrations/catalogue/attio';
import { notion } from '0-integrations/catalogue/notion';
import { client } from '0-integrations/client';
import { finishConnect } from '0-integrations/connect';

export const connected = finishConnect(signInWith(attio, 'key'), { secret: { apiKey: 'a-key' } });
export const page: Promise<{ markdown: string; truncated: boolean }> = client(notion, { token: 'a-key' }).pages.markdown({ pageId: 'p1' });
`);
  write('tsconfig.json', JSON.stringify({ compilerOptions: { strict: true, module: 'nodenext', moduleResolution: 'nodenext',
    target: 'es2023', types: ['node'], noEmit: true }, include: ['consumer.ts'] }));
  run(join(root, 'node_modules/.bin/tsc'), ['-p', dir]);
  const zod = globSync('dist/**/*.d.ts', { cwd: installed }).filter(file => /["']zod(\/[^"']*)?["']/u.test(readFileSync(join(installed, file), 'utf8')));
  if (zod.length > 0) throw new Error(`these declaration files name zod: ${zod.join(', ')}`);
  console.log(`consumer: ${subpaths.length} subpaths import, the consumer file type-checks, no declaration names zod`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
