import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, test } from 'vitest';
import { defineProvider, type Auth, type Entry, type Field, type Operation, type Shape, type Webhook, type When } from './catalogue.js';
import { catalogueEntries, catalogueRecordings } from './kit.test-support.js';
import { tierOf } from './tier.js';

/**
 * `docs/providers.md` and one page per entry, `docs/providers/<id>.md`, rendered from the entries alone, as this test's
 * file snapshots: `pnpm providers` (this test with `-u`) writes them, and without it this test fails until each
 * committed page is the one the entries give. A page whose entry is gone fails too, until it is deleted.
 */

type Recorded = readonly { file: string; synthetic: boolean }[];
const SIGN_IN: Record<Auth['kind'], string> = { key: 'key', oauth2: 'OAuth 2', token: 'token' };
const listed = (items: readonly string[]) => (items.length > 0 ? items.join(', ') : '—');

/** One table row: the entry's link to its page, categories, every sign-in, operation ids in declared order (one that
 * reads only what changed marked `(since)`), webhook and tier. */
function row(entry: Entry, recordings: Recorded): string {
  return `| [${entry.name}](providers/${entry.id}.md) | ${listed(entry.categories ?? [])} | ${
    listed(entry.auth.map(auth => SIGN_IN[auth.kind]))} | ${listed(Object.entries(entry.operations ?? {}).map(([id, op]) => (op.since ? `${id} (since)` : id)))} | ${
    entry.webhook?.kind ?? '—'} | ${tierOf(entry.id, recordings)} |`;
}

/** The whole page, entries sorted by id; no date or path, so the same entries always give the same page. */
function providersPage(entries: readonly Entry[], recordings: Recorded): string {
  const sorted = [...entries].sort((a, b) => (a.id < b.id ? -1 : 1));
  const recorded = sorted.filter(entry => tierOf(entry.id, recordings) === 'recorded').length;
  const operations = sorted.reduce((sum, entry) => sum + Object.keys(entry.operations ?? {}).length, 0);
  const kinds = new Map<string, number>();
  for (const { webhook } of sorted) if (webhook) kinds.set(webhook.kind, (kinds.get(webhook.kind) ?? 0) + 1);
  const webhooks = listed([...kinds].sort(([a], [b]) => (a < b ? -1 : 1)).map(([kind, count]) => `${kind} ${String(count)}`));
  return ['# Providers', '',
    `Generated from \`src/catalogue/\` by \`pnpm providers\`: do not edit. ${String(sorted.length)} providers: ${
      String(sorted.length - recorded)} declared, ${String(recorded)} recorded;`,
    `${String(operations)} typed operations, \`(since)\` on one that [reads only what changed](modules/client.md#a-list-that-reads-only-what-changed); webhooks: ${webhooks}. What waits is in the [waiting list](waiting-list.md).`,
    'Each provider links to its own page: its sign-ins, operations and webhook.', '',
    '| Provider | Categories | Sign-in | Operations | Webhook | Tier |', '|---|---|---|---|---|---|',
    ...sorted.map(entry => row(entry, recordings)), ''].join('\n');
}

// One provider's page.

const TIER: Record<'declared' | 'recorded', string> = { declared: 'the entry passes the schema and the lints',
  recorded: 'a real sign-in and first call, captured from a real account, replay in CI' };
const BASE = 'https://app.example.com/api/integrations';
const tick = (text: string) => `\`${text}\``;
/** A table cell: a pipe escaped and a line break as `<br>`, so a value never splits its row. */
const cell = (text: string) => text.replaceAll('|', '\\|').replace(/\r?\n/g, '<br>');
/** A table, or nothing for no rows: a page never shows an empty one. */
const table = (head: readonly string[], rows: readonly (readonly string[])[]) => (rows.length === 0 ? []
  : [`| ${head.join(' | ')} |`, `|${'---|'.repeat(head.length)}`, ...rows.map(cells => `| ${cells.map(cell).join(' | ')} |`), '']);
const SCALAR: Record<string, string> = { string: 'a string', integer: 'an integer', number: 'a number', boolean: 'a boolean',
  unknown: 'any JSON value', bytes: "the file's bytes" };

/** A declared shape in words: a key ending in `?` may be missing or null. */
function describe(shape: Shape): string {
  if (typeof shape !== 'object') return SCALAR[String(shape)] ?? tick(String(shape));
  if (Array.isArray(shape)) return `a list, each ${describe((shape as readonly Shape[])[0] ?? 'unknown')}`;
  return `an object with ${Object.entries(shape).map(([key, value]) => `${tick(key)} (${describe(value)})`).join(', ')}`;
}

const when = (rule: When) => tick(Object.entries(rule).map(([key, value]) => `${key}=${String(value)}`).join(' '));
/** A JS property access for an operation id: `issues.get`, or `['x-y'].get` for a segment that is no identifier. */
const access = (id: string) => id.split('.').map(part => (/^[A-Za-z_$][\w$]*$/.test(part) ? `.${part}` : `[${JSON.stringify(part)}]`)).join('');
const key = (name: string) => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name));

/** How to connect one sign-in and make a first call: the handler config lines and `open(...)`, the entry's values in. */
function connect(entry: Entry, auth: Auth, fields: readonly Field[], first: boolean): string[] {
  const id = entry.id;
  const names = (list: readonly Field[]) => `{ ${list.map(field => key(field.name)).join(', ')} }`;
  const plain = fields.filter(field => !field.app && !field.secret);
  const app = fields.filter(field => field.app);
  const values = app.map(field => `${key(field.name)}: ${JSON.stringify(field.default ?? field.choices?.[0] ?? '…')}`).join(', ');
  const [opId, op] = Object.entries(entry.operations ?? {})[0] ?? [];
  const args = Object.entries(op?.params ?? {}).filter(([, param]) => param.required).map(([name]) => `${key(name)}: …`);
  return ['```ts', `import { ${id} } from '0-integrations/catalogue/${id}';`, ...first ? [] : ["import { signInWith } from '0-integrations/catalogue';"], '',
    '// In integrations({ ... }):', `entries: [${first ? id : `signInWith(${id}, '${auth.kind}')`}],`,
    ...auth.kind === 'oauth2' ? [`oauth: { ${key(id)}: { client: { clientId, clientSecret }${values ? `, values: { ${values} }` : ''} } },`] : [],
    ...JSON.stringify(entry).includes('{appKey}') ? [`appKeys: { ${key(id)}: appKey },`] : [], '',
    auth.kind === 'oauth2' ? `// Redirect URI: ${BASE}/callback/${id}; the person starts with a form posted to ${BASE}/connect/${id}.`
      : `// The person's form posts { secret: ${names(fields.filter(field => field.secret))}${plain.length > 0 ? `, values: ${names(plain)}` : ''} } to ${BASE}/connect/${id}.`,
    `const api = await app.open(${id}, connectionId, owner);`,
    opId === undefined ? '// No operation declared: api?.json(path) calls the provider.' : `const answer = await api?${access(opId)}(${args.length > 0 ? `{ ${args.join(', ')} }` : ''});`,
    '```', ''];
}

function signIn(entry: Entry, auth: Entry['auth'][number], first: boolean): string[] {
  const fields = auth.fields ?? entry.fields ?? [];
  const who = (field: Field) => (field.app ? 'the app' : ['the person', ...field.secret ? ['secret'] : [], ...field.optional ? ['optional'] : []].join(', '));
  const revoke = entry.revoke;
  return [`### ${SIGN_IN[auth.kind].replace(/^./, letter => letter.toUpperCase())}`, '',
    auth.kind === 'key' ? 'The person enters a key, sent on every call as entered: nothing to refresh or revoke.'
      : auth.kind === 'token' ? `What the person enters is posted to ${tick(auth.request.url)} for a short-lived token, asked again when it expires or is refused; nothing is revoked.`
        : `The person consents at ${tick(auth.authorizeUrl)}; the code is exchanged at ${tick(auth.tokenUrl)}.`, '',
    ...table(['Field', 'Title', 'Entered by', 'Default', 'Choices', 'Help'], fields.map(field =>
      [tick(field.name), field.title, who(field), field.default === undefined ? '' : tick(field.default), (field.choices ?? []).map(tick).join(', '), field.help ?? ''])),
    ...auth.kind === 'oauth2' ? [...auth.help === undefined ? [] : [`Before consenting, the person reads: “${auth.help}”`, ''],
      `- Scopes asked: ${listed((entry.scopes?.default ?? []).map(tick))}${entry.scopes?.requireGranted ? '; each must be granted' : ''}.`,
      `- Refresh: a grant with a refresh token is refreshed at ${tick(auth.refreshUrl ?? auth.tokenUrl)}.`,
      `- Revoke: ${revoke === undefined ? 'none declared' : 'url' in revoke ? `RFC 7009 at ${tick(revoke.url)}, the ${revoke.token.join(' and ')} token`
        : 'request' in revoke ? `a call carrying the access token, ${revoke.request.graphql === undefined ? tick(`${revoke.request.method ?? 'GET'} ${revoke.request.path ?? '/'}`) : 'GraphQL'}`
          : `a request the app's OAuth client signs, ${tick(`${revoke.client.method ?? 'POST'} ${revoke.client.url}`)}, with the ${revoke.client.token} token`}.`, ''] : [],
    ...connect(entry, auth, fields, first)];
}

function operation(entry: Entry, id: string, op: Operation): string[] {
  const paging = op.paging === undefined ? undefined : entry.paging?.[op.paging];
  const request = 'graphql' in op ? 'GraphQL, `POST` to the base' : tick(`${op.method ?? 'GET'} ${op.path}`);
  const params = Object.entries(op.params ?? {}).map(([name, param]) => [tick(name), param.in,
    `${describe(param.type)}${param.enum ? `, one of ${param.enum.map(tick).join(', ')}` : ''}${param.nullable ? ', or null' : ''}`,
    param.required ? 'yes' : 'no', param.description ?? '']);
  return [`### ${tick(id)}`, '', [request + (op.base === undefined ? '' : ` on the ${tick(op.base)} base`), ...op.docs === undefined ? [] : [`[docs](${op.docs})`]].join(' · '), '',
    ...'graphql' in op ? ['```graphql', op.graphql, '```', ''] : [],
    ...table(['Parameter', 'In', 'Type', 'Required', 'Description'], params),
    ...op.anyOf ? [`Give every argument of at least one set: ${op.anyOf.map(set => set.map(tick).join(' and ')).join('; or ')}.`, ''] : [],
    `Returns ${op.result === undefined ? 'the answer as the provider sends it: the entry declares no shape' : describe(op.result)}${op.notFound ? ', or null when it is not found' : ''}.`, '',
    ...paging ? [`Paged (${tick(paging.kind)}): a walk reads ${op.records === undefined ? 'each answer' : `the records at ${tick(op.records)}`}.${op.since
      ? ` It [reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) through ${tick(op.since.param)}.` : ''}`, ''] : []];
}

function webhook(entry: Entry, hook: Webhook): string[] {
  const signed = 'signed' in hook ? tick(hook.signed) : 'the raw body';
  const stamp = 'timestamp' in hook ? hook.timestamp : undefined;
  const challenge = hook.challenge, delivery = hook.deliveryId;
  return ['## Webhook', '',
    hook.kind === 'hmac' ? `HMAC-${hook.hash === 'sha1' ? 'SHA1' : 'SHA256'} of ${signed}, ${hook.encoding ?? 'hex'}, in the ${tick(hook.header)} header${
      hook.prefix === undefined ? '' : ` after ${tick(hook.prefix)}`}${hook.part === undefined ? hook.between === undefined ? '' : `, any of its ${tick(hook.between)}-separated pieces` : `, any of its ${tick(hook.part)} pieces`}${hook.secret === undefined ? '' : `; the key is the secret's ${hook.secret} decoding`}.`
      : hook.kind === 'ed25519' ? `Ed25519: the ${tick(hook.header)} header is the hex signature of ${signed}, the secret the provider's public key.`
        : hook.kind === 'publicKey' ? `RSA (${hook.algorithm}): the ${tick(hook.header)} header is the base64 signature of ${signed}, the secret the provider's public key${
          hook.keyId === undefined ? '' : `, or its key set with the key named in ${tick(hook.keyId)}`}.`
          : hook.kind === 'token' ? `The ${tick(hook.header)} header is the secret itself.`
            : hook.kind === 'basic' ? 'HTTP Basic: `authorization` holds the secret, `user:password`.' : 'Standard Webhooks: the secret base64, after an optional `whsec_`.',
    ...stamp ? [`The timestamp, in ${'header' in stamp ? `the ${tick(stamp.header)} header` : 'part' in stamp
      ? `the ${tick(stamp.part)} piece` : `the body's ${tick(stamp.path)}`}, is ${stamp.unchecked ? 'signed, its age not compared' : 'checked for age'}.`] : [],
    ...delivery ? [`Each delivery is deduped on ${'header' in delivery ? `the ${tick(delivery.header)} header` : `${delivery.body.map(tick).join(', ')}${
      delivery.each === undefined ? '' : `, each event of ${delivery.each === true ? 'the body' : tick(delivery.each)} on its own`}`}.`] : [],
    ...challenge ? [`A handshake${challenge.when === undefined ? '' : ` where ${when(challenge.when)} holds`} is answered with ${typeof challenge.echo === 'string' ? `the body's ${tick(challenge.echo)}`
      : 'query' in challenge.echo ? `the ${tick(challenge.echo.query)} query parameter` : `the ${tick(challenge.echo.header)} header`}${challenge.text ? ' as text' : ''}${
      challenge.unsigned ? '; it carries no signature' : ''}.`] : [], '',
    `The handler checks deliveries at ${tick(`${BASE}/webhooks/${entry.id}`)} once ${tick(`webhooks: { secrets: { ${key(entry.id)}: secret } }`)} holds the secret.`, ''];
}

/** One provider's page, built from its entry alone. */
function providerPage(entry: Entry, recordings: Recorded): string {
  const tier = tierOf(entry.id, recordings);
  const operations = Object.entries(entry.operations ?? {});
  return [`# ${entry.name}`, '',
    `Generated from [${tick(`src/catalogue/${entry.id}.ts`)}](../../src/catalogue/${entry.id}.ts) by \`pnpm providers\`: do not edit. Every provider: [providers](../providers.md).`, '',
    `- Id: ${tick(entry.id)}, imported from ${tick(`0-integrations/catalogue/${entry.id}`)}`,
    `- Categories: ${listed(entry.categories ?? [])}`,
    `- Tier: ${tier}, ${TIER[tier]} ([tiers](../../ROADMAP.md#tiers))`,
    ...entry.docs === undefined ? [] : [`- Docs: ${entry.docs}`],
    `- Base URL: ${tick(entry.http.baseUrl)}`, '',
    '## Sign-in', '', ...entry.auth.flatMap((auth, index) => signIn(entry, auth, index === 0)),
    '## Operations', '', ...operations.length === 0 ? ['None declared: `api.json(path)` calls the provider.', '']
      : ['A key ending in `?` may be missing or null.', '', ...operations.flatMap(([id, op]) => operation(entry, id, op))],
    ...entry.webhook ? webhook(entry, entry.webhook) : []].join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

/** The files in the pages' directory that no entry gives: each fails the check until it is deleted. */
const orphans = (files: readonly string[], ids: readonly string[]) => files.filter(file => !ids.some(id => file === `${id}.md`));

test('docs/providers.md and each docs/providers/<id>.md are the pages the entries give', async () => {
  const entries = (await catalogueEntries()).map(([, entry]) => entry), recordings = catalogueRecordings();
  await expect(providersPage(entries, recordings), 'docs/providers.md is out of date: run pnpm providers').toMatchFileSnapshot('../docs/providers.md');
  for (const entry of entries) {
    await expect(providerPage(entry, recordings), `docs/providers/${entry.id}.md is out of date: run pnpm providers`)
      .toMatchFileSnapshot(`../docs/providers/${entry.id}.md`);
  }
  expect(orphans(readdirSync('docs/providers'), entries.map(entry => entry.id)), 'pages whose entry is gone: delete them').toEqual([]);
});

// The index.

const zeta = defineProvider({ id: 'zeta', name: 'Zeta', docs: 'https://zeta.test/docs', categories: ['chat'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://zeta.test/authorize', tokenUrl: 'https://zeta.test/token' }], scopes: { default: [] },
  http: { baseUrl: 'https://api.zeta.test' }, webhook: { kind: 'hmac', header: 'x-signature' },
  operations: { 'channels.list': { docs: 'https://zeta.test/docs/channels', path: '/channels' } } });
const acme = defineProvider({ id: 'acme', name: 'Acme', docs: 'https://acme.test/docs', categories: ['tasks', 'docs'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.acme.test' },
  operations: { 'tasks.list': { docs: 'https://acme.test/docs/tasks', path: '/tasks' },
    'tasks.get': { docs: 'https://acme.test/docs/task', path: '/tasks/{id}', params: { id: { in: 'path', type: 'string', required: true } } } } });

test('a key entry and an OAuth entry with a webhook render to these rows, sorted by id, each linking its page; only a real recording makes one recorded', () => {
  expect(providersPage([zeta, acme], [{ file: 'zeta.recording.json', synthetic: false }, { file: 'acme.recording.json', synthetic: true }]))
    .toBe(`# Providers

Generated from \`src/catalogue/\` by \`pnpm providers\`: do not edit. 2 providers: 1 declared, 1 recorded;
3 typed operations, \`(since)\` on one that [reads only what changed](modules/client.md#a-list-that-reads-only-what-changed); webhooks: hmac 1. What waits is in the [waiting list](waiting-list.md).
Each provider links to its own page: its sign-ins, operations and webhook.

| Provider | Categories | Sign-in | Operations | Webhook | Tier |
|---|---|---|---|---|---|
| [Acme](providers/acme.md) | tasks, docs | key | tasks.list, tasks.get | — | declared |
| [Zeta](providers/zeta.md) | chat | OAuth 2 | channels.list | hmac | recorded |
`);
});

test('an operation that reads only what changed is marked', () => {
  const since = { param: 'changed' } as const;
  expect(row({ ...acme, operations: { ...acme.operations, 'tasks.list': { ...acme.operations['tasks.list'], since } } }, [])).toContain('| tasks.list (since), tasks.get |');
});

test('an entry that declares a key and OAuth 2 shows both sign-ins', () => {
  expect(row({ ...acme, auth: [acme.auth[0], zeta.auth[0]] }, [])).toContain('| key, OAuth 2 |');
});

// A provider's page, one feature at a time.

const kilo = defineProvider({ id: 'kilo', name: 'Kilo', categories: ['crm'],
  fields: [{ name: 'region', title: 'Region', choices: ['eu', 'us'], default: 'us', app: true }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{region}.kilo.test/authorize', tokenUrl: 'https://{region}.kilo.test/token', help: 'Reads every contact.' },
    { kind: 'key', fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'Under Settings | API,\nthen Keys.' },
      { name: 'workspace', title: 'Workspace', optional: true }] }],
  scopes: { default: ['contacts.read'] }, revoke: { url: 'https://{region}.kilo.test/revoke', token: ['refresh'] },
  http: { baseUrl: 'https://{region}.kilo.test/api' },
  paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'cursor' } } },
  operations: {
    'contacts.list': { path: '/contacts', paging: 'cursor', records: 'items', since: { param: 'changed' },
      params: { changed: { in: 'query', type: 'string', description: 'An ISO 8601 instant.' } },
      result: { items: [{ id: 'string', 'name?': 'string' }], 'next?': 'string' } },
    'contacts.create': { method: 'POST', path: '/contacts', docs: 'https://kilo.test/docs/create',
      params: { name: { in: 'body', type: 'string', required: true }, tags: { in: 'body', type: ['string'] },
        kind: { in: 'body', type: 'string', enum: ['person', 'company'] } }, result: { id: 'string' } } },
  webhook: { kind: 'hmac', header: 'x-kilo-signature', prefix: 'sha256=', deliveryId: { header: 'x-kilo-delivery' },
    challenge: { when: { path: 'type', equals: 'ping' }, echo: 'challenge' } } });
const BLOCK = '```';

test('an OAuth 2 sign-in: a field the app sets with its choices and default, the consent line, scopes, refresh, revoke and the connect', () => {
  expect(signIn(kilo, kilo.auth[0], true).join('\n')).toBe(['### OAuth 2', '',
    'The person consents at `https://{region}.kilo.test/authorize`; the code is exchanged at `https://{region}.kilo.test/token`.', '',
    '| Field | Title | Entered by | Default | Choices | Help |', '|---|---|---|---|---|---|',
    '| `region` | Region | the app | `us` | `eu`, `us` |  |', '',
    'Before consenting, the person reads: “Reads every contact.”', '',
    '- Scopes asked: `contacts.read`.',
    '- Refresh: a grant with a refresh token is refreshed at `https://{region}.kilo.test/token`.',
    '- Revoke: RFC 7009 at `https://{region}.kilo.test/revoke`, the refresh token.', '',
    `${BLOCK}ts`, "import { kilo } from '0-integrations/catalogue/kilo';", '',
    '// In integrations({ ... }):', 'entries: [kilo],', 'oauth: { kilo: { client: { clientId, clientSecret }, values: { region: "us" } } },', '',
    '// Redirect URI: https://app.example.com/api/integrations/callback/kilo; the person starts with a form posted to https://app.example.com/api/integrations/connect/kilo.',
    'const api = await app.open(kilo, connectionId, owner);', 'const answer = await api?.contacts.list();', BLOCK, ''].join('\n'));
});

test("a second sign-in: its own fields, secret and optional, a pipe and a line break kept inside their cell, and signInWith", () => {
  expect(signIn(kilo, kilo.auth[1], false).join('\n')).toBe(['### Key', '',
    'The person enters a key, sent on every call as entered: nothing to refresh or revoke.', '',
    '| Field | Title | Entered by | Default | Choices | Help |', '|---|---|---|---|---|---|',
    '| `apiKey` | API key | the person, secret |  |  | Under Settings \\| API,<br>then Keys. |',
    '| `workspace` | Workspace | the person, optional |  |  |  |', '',
    `${BLOCK}ts`, "import { kilo } from '0-integrations/catalogue/kilo';", "import { signInWith } from '0-integrations/catalogue';", '',
    '// In integrations({ ... }):', "entries: [signInWith(kilo, 'key')],", '',
    "// The person's form posts { secret: { apiKey }, values: { workspace } } to https://app.example.com/api/integrations/connect/kilo.",
    'const api = await app.open(kilo, connectionId, owner);', 'const answer = await api?.contacts.list();', BLOCK, ''].join('\n'));
});

test('a paged operation that reads only what changed', () => {
  expect(operation(kilo, 'contacts.list', kilo.operations['contacts.list']).join('\n')).toBe(['### `contacts.list`', '', '`GET /contacts`', '',
    '| Parameter | In | Type | Required | Description |', '|---|---|---|---|---|', '| `changed` | query | a string | no | An ISO 8601 instant. |', '',
    'Returns an object with `items` (a list, each an object with `id` (a string), `name?` (a string)), `next?` (a string).', '',
    'Paged (`cursor`): a walk reads the records at `items`. It [reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) through `changed`.', ''].join('\n'));
});

test('an operation with a body, a list and a closed set', () => {
  expect(operation(kilo, 'contacts.create', kilo.operations['contacts.create']).join('\n')).toBe(['### `contacts.create`', '',
    '`POST /contacts` · [docs](https://kilo.test/docs/create)', '',
    '| Parameter | In | Type | Required | Description |', '|---|---|---|---|---|', '| `name` | body | a string | yes |  |',
    '| `tags` | body | a list, each a string | no |  |', '| `kind` | body | a string, one of `person`, `company` | no |  |', '',
    'Returns an object with `id` (a string).', ''].join('\n'));
});

test('a webhook with a delivery id and a challenge', () => {
  expect(webhook(kilo, kilo.webhook).join('\n')).toBe(['## Webhook', '',
    'HMAC-SHA256 of the raw body, hex, in the `x-kilo-signature` header after `sha256=`.', 'Each delivery is deduped on the `x-kilo-delivery` header.',
    'A handshake where `path=type equals=ping` holds is answered with the body\'s `challenge`.', '',
    'The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/kilo` once `webhooks: { secrets: { kilo: secret } }` holds the secret.', ''].join('\n'));
});

test('a page whose entry is gone, or any other file there, is an orphan', () => {
  expect(orphans(['acme.md', 'kilo.md', 'zeta.md', 'notes.txt'], ['acme', 'zeta'])).toEqual(['kilo.md', 'notes.txt']);
});

// Every committed page.

const pages = () => readdirSync('docs/providers').map(file => [join('docs/providers', file), readFileSync(join('docs/providers', file), 'utf8')] as const);

test('every entry has a committed page, and docs/providers.md links each', async () => {
  const index = readFileSync('docs/providers.md', 'utf8');
  for (const [id] of await catalogueEntries()) {
    expect(existsSync(`docs/providers/${id}.md`), id).toBe(true);
    expect(index).toContain(`](providers/${id}.md)`);
  }
});

test('every relative link of the pages resolves', () => {
  for (const [file, text] of [...pages(), ['docs/providers.md', readFileSync('docs/providers.md', 'utf8')] as const]) {
    const links = [...text.matchAll(/\]\(([^)\s]+)\)/g)].map(match => match[1] ?? '').filter(link => !/^(https?:|#)/.test(link));
    for (const link of links) expect(existsSync(join(dirname(file), link.split('#')[0] ?? '')), `${file}: ${link}`).toBe(true);
  }
});

test('no page shows undefined, an object, a template left unfilled, a secret-looking sample, or a broken or empty table', () => {
  const cells = (line: string) => line.split(/(?<!\\)\|/).length;
  for (const [file, text] of pages()) {
    expect(text, file).not.toMatch(/undefined|\[object Object\]|\$\{|\{\{|\bNaN\b/);
    expect(text, file).not.toMatch(/\b(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]{8,}|AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{20,}|xox[abprs]-[A-Za-z0-9-]{10,}|-----BEGIN/);
    const lines = text.split('\n');
    lines.forEach((line, index) => {
      if (!line.startsWith('|---')) return;
      const head = lines[index - 1] ?? '', body = lines.slice(index + 1);
      const rows = body.slice(0, body.findIndex(next => !next.startsWith('|')));
      expect(rows.length, `${file}: a table with no rows`).toBeGreaterThan(0);
      for (const tableRow of [line, ...rows]) expect(cells(tableRow), `${file}: ${tableRow}`).toBe(cells(head));
    });
  }
});
