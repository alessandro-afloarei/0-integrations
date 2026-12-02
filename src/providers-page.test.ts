import { existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, test } from 'vitest';
import { defineProvider, signInWith, type Auth, type Entry, type Field, type Operation, type Shape, type Value, type Webhook, type When } from './catalogue.js';
import { catalogueEntries, catalogueRecordings } from './kit.test-support.js';
import { namesAppKey, personFields, shapeAt } from './rules.js';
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
/** Entry text: a code span the entry wrote is kept; outside one, each character Markdown or HTML could read as
 * syntax is escaped. */
const esc = (text: string) => text.replace(/(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)|[\\`*_[\]<>&~]/g, match => (match.length > 1 ? match : `\\${match}`));
/** A code span whose delimiter is longer than any backtick run inside it, padded where the value meets one. */
function code(text: string): string {
  const fence = '`'.repeat(Math.max(0, ...[...text.matchAll(/`+/g)].map(run => run[0].length)) + 1);
  const pad = /^`|`$/.test(text) ? ' ' : '';
  return `${fence}${pad}${text}${pad}${fence}`;
}
/** One half of HTTP Basic: an empty one in words, since an empty code span would open a span Markdown never closes. */
const basicPart = (name: string, value: string) => (value === '' ? `an empty ${name}` : `${name} ${code(value)}`);
/** A table cell: a pipe escaped and a line break as `<br>`, so a value never splits its row. */
const cell = (text: string) => text.replaceAll('|', '\\|').replace(/\r?\n/g, '<br>');
/** A table, or nothing for no rows: a page never shows an empty one. */
const table = (head: readonly string[], rows: readonly (readonly string[])[]) => (rows.length === 0 ? []
  : [`| ${head.join(' | ')} |`, `|${'---|'.repeat(head.length)}`, ...rows.map(cells => `| ${cells.map(cell).join(' | ')} |`), '']);
const SCALAR: Record<string, string> = { string: 'a string', integer: 'an integer', number: 'a number', boolean: 'a boolean',
  unknown: 'any JSON value', bytes: 'a file, as a `Blob`' };
const capital = (text: string) => text.replace(/^./, letter => letter.toUpperCase());
/** A JS property access for an operation id: `issues.get`, or `['x-y'].get` for a segment that is no identifier. */
const access = (id: string) => id.split('.').map(part => (/^[A-Za-z_$][\w$]*$/.test(part) ? `.${part}` : `[${JSON.stringify(part)}]`)).join('');

/** A declared shape in words: a key ending in `?` is optional. */
function describe(shape: Shape): string {
  if (typeof shape !== 'object') return SCALAR[String(shape)] ?? code(String(shape));
  if (Array.isArray(shape)) return `a list, each ${describe((shape as readonly Shape[])[0] ?? 'unknown')}`;
  const keys = Object.entries(shape);
  return keys.length === 0 ? 'an empty object' : `an object with ${keys.map(([name, value]) => `${code(name)} (${describe(value)})`).join(', ')}`;
}

/** A rule in words: "the body's `type` is `ping`". */
function condition(rule: When): string {
  const subject = rule.path !== undefined ? `the body's ${code(rule.path)}` : rule.header === undefined ? undefined : `the ${code(rule.header)} header`;
  const test = rule.equals !== undefined ? `is ${code(String(rule.equals))}` : rule.in ? `is one of ${rule.in.map(code).join(', ')}`
    : rule.startsWith !== undefined ? `starts with ${code(rule.startsWith)}` : rule.contains !== undefined ? `contains ${code(rule.contains)}` : 'is present';
  return [...subject ? [`${subject} ${test}`] : [], ...rule.status === undefined ? [] : [rule.status === 'error' ? 'the status is outside 2xx' : `the status is ${String(rule.status)}`]].join(' and ');
}

/** How a credential travels on a call. */
const sent = (send: Auth['send']) => send === undefined ? 'as a Bearer token in `authorization`'
  : 'header' in send ? `in the ${code(send.header)} header${send.value === undefined ? '' : ` as ${code(send.value)}`}`
    : 'basic' in send ? `by HTTP Basic, ${basicPart('user', send.basic[0])} and ${basicPart('password', send.basic[1])}`
      : 'query' in send ? `in the query, ${Object.keys(send.query).map(code).join(', ')}` : 'signed';

/** Where a value `save` keeps is read at sign-in. */
const source = (value: Value): string => typeof value !== 'string' ? value.map(source).join(', else ')
  : value.includes('{') ? `${code(value)}, filled from the account lookup's answer`
    : value.startsWith('tokenAnswer.') ? `the token answer's ${code(value.slice('tokenAnswer.'.length))}`
      : /^(?:callback|connection)\./.test(value) ? `the callback's ${code(value.slice(value.indexOf('.') + 1))}` : `the account lookup's answer at ${code(value)}`;

function signIn(entry: Entry, auth: Auth, first: boolean): string[] {
  const narrowed = signInWith(entry, auth.kind) as Entry, fields = narrowed.fields ?? [];
  const pin = `pin it in ${code(`oauth${access(entry.id)}.values`)}`;
  const person = new Set(personFields(narrowed).map(field => field.name));
  const who = (field: Field) => (person.has(field.name) ? ['the person', ...field.secret ? ['secret'] : [], ...field.optional ? ['optional'] : []].join(', ') : `the app (${pin})`);
  const shown = auth.kind === 'oauth2' ? fields.filter(field => !field.secret) : fields;
  const revoke = entry.revoke;
  const base = (name: string | undefined) => (name === undefined ? '' : ` on the ${code(name)} base (${code(entry.http.bases?.[name] ?? '')})`);
  const scope = auth.kind === 'token' ? auth.request.body.scope : undefined;
  // Where each other `{name}` of its URLs comes from: a host a field's choice gives, or a value kept at sign-in.
  const notes = [...shown.flatMap(field => Object.entries(field.hosts ?? {}).map(([name, pairs]) => `- ${code(`{${name}}`)}: the host the ${
    code(field.name)} choice gives: ${Object.entries(pairs).map(([choice, host]) => `${code(choice)} gives ${code(host)}`).join(', ')}.`)),
  ...Object.entries(narrowed.save ?? {}).map(([name, value]) => `- ${code(`{${name}}`)}: kept at sign-in from ${source(value)}.`)];
  return [`### ${capital(SIGN_IN[auth.kind])}`, '',
    ...first ? [] : [`Offered in place of the first sign-in by ${code(`signInWith(${entry.id}, '${auth.kind}')`)} in ${code('entries')}.`, ''],
    auth.kind === 'key' ? auth.send && 'sigv4' in auth.send ? 'The person enters an access key pair that signs every call (AWS Signature Version 4); the secret key itself is never sent. Nothing to refresh or revoke.'
      : `The person enters a key, sent on every call ${sent(auth.send)}: nothing to refresh or revoke.`
      : auth.kind === 'token' ? `What the person enters is posted to ${code(auth.request.url)} for a short-lived token, sent on every call ${sent(auth.send)} and asked for again when it expires or is refused; nothing is revoked.`
        : `The person consents at ${code(auth.authorizeUrl)}; the code is exchanged at ${code(auth.tokenUrl)}; the access token is sent on every call ${sent(auth.send)}.`, '',
    ...narrowed.http.baseUrl === entry.http.baseUrl ? [] : [`This sign-in calls ${code(narrowed.http.baseUrl)}.`, ''],
    ...table(['Field', 'Title', 'Entered by', 'Default', 'Choices', 'Help'], shown.map(field =>
      [code(field.name), esc(field.title), who(field), field.default === undefined ? '' : code(field.default), (field.choices ?? []).map(code).join(', '), esc(field.help ?? '')])),
    ...notes.length === 0 ? [] : [...notes, ''],
    ...scope === undefined ? [] : [`- Scopes asked: ${listed(scope.split(/\s+/).filter(Boolean).map(code))}.`, ''],
    ...auth.kind === 'oauth2' ? [...auth.help === undefined ? [] : [`Before consenting, the person reads: “${esc(auth.help)}”`, ''],
      `- Redirect URI to register: the handler's ${code('baseUrl')} followed by ${code(`/callback/${entry.id}`)}.`,
      `- Scopes asked: ${(entry.scopes?.default ?? []).map(code).join(', ') || 'none'}${entry.scopes?.requireGranted ? '; each must be granted' : ''}.`,
      `- Refresh: a grant with a refresh token is refreshed at ${code(auth.refreshUrl ?? auth.tokenUrl)}.`,
      `- Revoke: ${revoke === undefined ? 'none declared' : 'url' in revoke ? `RFC 7009 at ${code(revoke.url)}, sending ${revoke.token.map(kind => `the ${kind} token`).join(', else ')}`
        : 'request' in revoke ? `a call carrying the access token, ${revoke.request.graphql === undefined ? code(`${revoke.request.method ?? 'GET'} ${revoke.request.path ?? '/'}`) : 'GraphQL'}${base(revoke.request.base)}`
          : `a request the app's OAuth client signs, ${code(`${revoke.client.method ?? 'POST'} ${revoke.client.url}`)}, with ${[revoke.client.token].flat().map(kind => `the ${kind} token`).join(', else ')}`}${
        JSON.stringify(revoke ?? {}).includes('{clientId}') ? `; ${code('{clientId}')} is the app's OAuth client id` : ''}.`, ''] : []];
}

/** What a call answers, by the client's rules: a paged one yields records, a download is the unread `Response`. */
function returns(op: Operation): string {
  if (op.paging !== undefined) {
    const list = op.records === undefined ? op.result : op.result === undefined ? ['unknown'] as const : shapeAt(op.result, op.records);
    const empty = op.noContent ? '; an empty 204 ends the walk with no record' : '';
    return Array.isArray(list) ? `Yields each record: ${describe((list as readonly Shape[])[0] ?? 'unknown')}${empty}.`
      : `Yields each page's whole answer: ${op.result === undefined ? 'as the provider sends it' : describe(op.result)}${empty}.`;
  }
  const head = 'method' in op && op.method === 'HEAD';
  const answer = head ? `the response's headers${op.result === undefined || describe(op.result) === 'an empty object' ? '' : `: ${describe(op.result)}`}`
    : op.result === 'bytes' ? "the provider's `Response`, body unread" : op.result === undefined ? 'the answer as the provider sends it, or `null` when it is empty' : describe(op.result);
  return `Returns ${answer}${op.noContent ? ', or `null` when the provider answers an empty 204' : ''}${op.notFound ? ', or `null` when it is not found' : ''}.`;
}

function operation(entry: Entry, id: string, op: Operation): string[] {
  const paging = op.paging === undefined ? undefined : entry.paging?.[op.paging];
  const request = 'graphql' in op ? 'GraphQL, `POST` to the base' : code(`${op.method ?? 'GET'} ${op.path}`);
  const fence = '`'.repeat(Math.max(2, ...'graphql' in op ? [...op.graphql.matchAll(/`+/g)].map(run => run[0].length) : []) + 1);
  const params = Object.entries(op.params ?? {}).map(([name, param]) => [code(name),
    [param.in, ...param.firstPage ? ['first page only'] : [], ...param.segments ? ['`/`-joined segments'] : []].join(', '),
    `${describe(param.type)}${param.enum ? `, one of ${param.enum.map(code).join(', ')}` : ''}${param.nullable ? ', or null' : ''}`,
    param.required ? 'yes' : 'no', esc(param.description ?? '')]);
  return [`### ${code(`api${access(id)}(…)`)}`, '', [request + (op.base === undefined ? '' : ` on the ${code(op.base)} base (${code(entry.http.bases?.[op.base] ?? '')})`),
    ...op.multipart ? ['sent as `multipart/form-data`'] : [], ...op.docs === undefined ? [] : [`[docs](<${op.docs}>)`]].join(' · '), '',
    ...'graphql' in op ? [`${fence}graphql`, op.graphql, fence, ''] : [],
    ...table(['Parameter', 'In', 'Type', 'Required', 'Description'], params),
    ...op.anyOf ? [`Give every argument of at least one set: ${op.anyOf.map(set => set.map(code).join(' and ')).join('; or ')}.`, ''] : [],
    returns(op), '',
    ...paging ? [`Paged (${code(paging.kind)}), read with ${code('for await')}.${op.since
      ? ` It [reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) through ${code(op.since.param)}.` : ''}`, ''] : []];
}

function webhook(entry: Entry, hook: Webhook): string[] {
  const signed = 'signed' in hook ? code(hook.signed) : 'the raw body';
  const stamp = 'timestamp' in hook ? hook.timestamp : undefined;
  const challenge = hook.challenge, delivery = hook.deliveryId;
  return ['## Webhook', '',
    hook.kind === 'hmac' ? `HMAC-${hook.hash === 'sha1' ? 'SHA1' : 'SHA256'} of ${signed}, ${hook.encoding ?? 'hex'}, in the ${code(hook.header)} header${
      hook.prefix === undefined ? '' : ` after ${code(hook.prefix)}`}${hook.part === undefined ? hook.between === undefined ? '' : `, any of its ${code(hook.between)}-separated pieces` : `, any of its ${code(hook.part)} pieces`}${hook.secret === undefined ? '' : `; the key is the secret's ${hook.secret} decoding`}.`
      : hook.kind === 'ed25519' ? `Ed25519: the ${code(hook.header)} header is the hex signature of ${signed}; the secret is the provider's public key in hex.`
        : hook.kind === 'publicKey' ? `RSA (${hook.algorithm}): the ${code(hook.header)} header is the base64 signature of ${signed}; the secret is ${hook.keyId === undefined
          ? "the provider's public key, SPKI PEM" : `the provider's key set as JSON (${code('{ "keys": [...] }')}), the key used the one whose ${code('kid')} the ${code(hook.keyId)} header names`}.`
          : hook.kind === 'token' ? `The ${code(hook.header)} header is the secret itself.`
            : hook.kind === 'basic' ? 'HTTP Basic: the `authorization` header is `Basic ` and the base64 of the secret, `user:password`.' : 'Standard Webhooks: the secret base64, after an optional `whsec_`.',
    ...stamp ? [`The timestamp, in ${'header' in stamp ? `the ${code(stamp.header)} header` : 'part' in stamp
      ? `the ${code(stamp.part)} piece` : `the body's ${code(stamp.path)}`}, is ${stamp.unchecked ? 'signed, its age not compared' : 'checked for age'}.`] : [],
    ...delivery ? [`Each delivery is deduped on ${'header' in delivery ? `the ${code(delivery.header)} header` : `the body's ${delivery.body.map(code).join(', ')}${
      delivery.each === undefined ? '' : `, each event of ${delivery.each === true ? 'the body' : code(delivery.each)} on its own`}`}.`] : [],
    ...challenge ? [`A handshake${challenge.when === undefined ? '' : ` when ${condition(challenge.when)}`} is answered with ${typeof challenge.echo === 'string' ? `the body's ${code(challenge.echo)}`
      : 'query' in challenge.echo ? `the ${code(challenge.echo.query)} query parameter` : `the ${code(challenge.echo.header)} header`}${challenge.text ? ' as text' : ''}${
      challenge.unsigned ? '; it carries no signature' : ''}.`] : [], '',
    `The handler checks deliveries at its ${code('baseUrl')} followed by ${code(`/webhooks/${entry.id}`)}.`, ''];
}

/** One provider's page, built from its entry alone. */
function providerPage(entry: Entry, recordings: Recorded): string {
  const tier = tierOf(entry.id, recordings);
  const operations = Object.entries(entry.operations ?? {});
  const config = [`${code('entries')} takes it`, ...entry.auth.some(auth => auth.kind === 'oauth2')
    ? [`${code(`oauth${access(entry.id)}`)} holds the app's OAuth client and the ${code('values')} it pins`] : [],
    ...namesAppKey(entry) ?[`${code(`appKeys${access(entry.id)}`)} the app's own key`] : [],
    ...entry.webhook ? [`${code('webhooks')} its ${code('secrets')} and ${code('onDelivery')}`] : []];
  return [`# ${esc(entry.name)}`, '',
    `Generated from [${code(`src/catalogue/${entry.id}.ts`)}](../../src/catalogue/${entry.id}.ts) by \`pnpm providers\`: do not edit. Every provider: [providers](../providers.md).`, '',
    ...entry.docs === undefined ? [] : [`- Docs: <${entry.docs}>`],
    `- Id: ${code(entry.id)}, imported from ${code(`0-integrations/catalogue/${entry.id}`)}`,
    `- Categories: ${listed(entry.categories ?? [])}`,
    `- Tier: ${tier}, ${TIER[tier]} ([tiers](../../ROADMAP.md#tiers))`,
    `- Base URL: ${code(entry.http.baseUrl)}`,
    ...Object.entries(entry.http.bases ?? {}).map(([name, url]) => `- The ${code(name)} base: ${code(url)}`),
    `- Connect: [the handler](../modules/handler.md#the-config): ${config.join('; ')}.`,
    `- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, ${code('api')}${
      operations.some(([, op]) => op.paging !== undefined) ? `; a paged one is read with ${code('for await')}` : ''}.`, '',
    '## Sign-in', '', ...entry.auth.flatMap((auth, index) => signIn(entry, auth, index === 0)),
    '## Operations', '', ...operations.length === 0 ? [`None declared: ${code('api.json(path)')} calls the provider.`, '']
      : [`A key ending in \`?\` is optional: when the provider leaves it out or sends null, the result has no such key${
        entry.http.xml === true ? ', except a list, which is then empty' : ''}.`, '', ...operations.flatMap(([id, op]) => operation(entry, id, op))],
    ...entry.webhook ? webhook(entry, entry.webhook) : []].join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

/** The files in the pages' directory that no entry gives: each fails the check until it is deleted. */
const orphans = (files: readonly string[], ids: readonly string[]) => files.filter(file => !ids.some(id => file === `${id}.md`));

/** Each page by its path, the index first, as the generator writes them. */
async function generated(): Promise<[string, string][]> {
  const entries = (await catalogueEntries()).map(([, entry]) => entry), recordings = catalogueRecordings();
  return [['docs/providers.md', providersPage(entries, recordings)], ...entries.map(entry => [`docs/providers/${entry.id}.md`, providerPage(entry, recordings)] as [string, string])];
}

test('docs/providers.md and each docs/providers/<id>.md are the pages the entries give', async () => {
  // `pnpm providers` (`-u`) writes every page; any other run, in CI or not, fails on one missing as on one stale.
  const writing = expect.getState().snapshotState.snapshotUpdateState === 'all';
  const pages = await generated();
  for (const [path, text] of pages) {
    if (!writing) expect(existsSync(path), `${path} is missing: run pnpm providers`).toBe(true);
    await expect(text, `${path} is out of date: run pnpm providers`).toMatchFileSnapshot(`../${path}`);
  }
  expect(orphans(readdirSync('docs/providers'), pages.slice(1).map(([path]) => path.slice('docs/providers/'.length, -'.md'.length))),
    'pages whose entry is gone: delete them').toEqual([]);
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
  fields: [{ name: 'region', title: 'Region', choices: ['eu', 'us'], default: 'us', app: true, hosts: { webHost: { eu: 'web.eu.kilo.test', us: 'web.kilo.test' } } },
    { name: 'workspace', title: 'Workspace', optional: true }, { name: 'apiKey', title: 'API key', secret: true }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{webHost}/authorize', tokenUrl: 'https://{region}.kilo.test/token', help: 'Reads every contact.' },
    { kind: 'key', send: { header: 'x-api-key' }, http: { baseUrl: 'https://kilo.test/v2' }, save: {},
      fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'Under Settings | API.' }, { name: 'workspace', title: 'Workspace', optional: true }] },
    { kind: 'token', fields: [{ name: 'client', title: 'Client' }, { name: 'secret', title: 'Secret', secret: true }],
      request: { url: 'https://kilo.test/token', body: { client_id: '{client}', client_secret: '{secret}', scope: 'read write' } } }],
  scopes: { default: ['contacts.read'] }, revoke: { url: 'https://{region}.kilo.test/revoke', token: ['refresh', 'access'] },
  save: { tenant: 'tokenAnswer.tenant_id' },
  http: { baseUrl: 'https://{region}.kilo.test/{tenant}/api', bases: { files: 'https://files.kilo.test' } },
  paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'cursor' } } },
  operations: {
    'contacts.list': { path: '/contacts', paging: 'cursor', records: 'items', since: { param: 'changed' },
      params: { changed: { in: 'query', type: 'string', description: 'An ISO 8601 instant.' }, view: { in: 'query', type: 'string', firstPage: true } },
      result: { items: [{ id: 'string', 'name?': 'string' }], 'next?': 'string' } },
    'contacts.create': { method: 'POST', path: '/contacts', docs: 'https://kilo.test/docs/create',
      params: { name: { in: 'body', type: 'string', required: true }, tags: { in: 'body', type: ['string'] },
        kind: { in: 'body', type: 'string', enum: ['person', 'company'] } }, result: { id: 'string' } },
    'contacts.get': { path: '/contacts/{id}', params: { id: { in: 'path', type: 'string', required: true } }, result: { id: 'string' }, noContent: 'null', notFound: 'null' },
    'files.get': { path: '/f/{key}', base: 'files', params: { key: { in: 'path', type: 'string', required: true, segments: true } }, result: 'bytes' },
    'files.head': { method: 'HEAD', path: '/f', result: { 'content-length?': 'integer' } },
    'files.put': { method: 'POST', path: '/f', multipart: true, params: { file: { in: 'form', type: 'bytes', required: true } }, result: {} },
    'tags.list': { path: '/tags', paging: 'cursor', result: ['string'] } },
  webhook: { kind: 'hmac', header: 'x-kilo-signature', prefix: 'sha256=', deliveryId: { header: 'x-kilo-delivery' },
    challenge: { when: { path: 'type', equals: 'ping' }, echo: 'challenge' } } });
const op = (id: keyof typeof kilo.operations) => operation(kilo, id, kilo.operations[id]).join('\n');

test('an OAuth 2 sign-in: the app pins its own field, a person fills the rest, never the key sign-in\'s secret; a host a choice gives, a value kept at sign-in, the consent line, scopes, refresh and revoke in order', () => {
  expect(signIn(kilo, kilo.auth[0], true).join('\n')).toBe(['### OAuth 2', '',
    'The person consents at `https://{webHost}/authorize`; the code is exchanged at `https://{region}.kilo.test/token`; the access token is sent on every call as a Bearer token in `authorization`.', '',
    '| Field | Title | Entered by | Default | Choices | Help |', '|---|---|---|---|---|---|',
    '| `region` | Region | the app (pin it in `oauth.kilo.values`) | `us` | `eu`, `us` |  |',
    '| `workspace` | Workspace | the person, optional |  |  |  |', '',
    '- `{webHost}`: the host the `region` choice gives: `eu` gives `web.eu.kilo.test`, `us` gives `web.kilo.test`.',
    "- `{tenant}`: kept at sign-in from the token answer's `tenant_id`.", '',
    'Before consenting, the person reads: “Reads every contact.”', '',
    "- Redirect URI to register: the handler's `baseUrl` followed by `/callback/kilo`.",
    '- Scopes asked: `contacts.read`.',
    '- Refresh: a grant with a refresh token is refreshed at `https://{region}.kilo.test/token`.',
    '- Revoke: RFC 7009 at `https://{region}.kilo.test/revoke`, sending the refresh token, else the access token.', ''].join('\n'));
});

test('a host typed whole is the app\'s to pin, never the person\'s', () => {
  const whole = { ...kilo, http: { ...kilo.http, host: '*' } } as Entry;
  expect(signIn(whole, whole.auth[0], true).join('\n')).toContain('| `workspace` | Workspace | the app (pin it in `oauth.kilo.values`) |');
});

test('a later key sign-in: its header, its own base, every field the person\'s, and signInWith', () => {
  expect(signIn(kilo, kilo.auth[1], false).join('\n')).toBe(['### Key', '',
    "Offered in place of the first sign-in by `signInWith(kilo, 'key')` in `entries`.", '',
    'The person enters a key, sent on every call in the `x-api-key` header: nothing to refresh or revoke.', '',
    'This sign-in calls `https://kilo.test/v2`.', '',
    '| Field | Title | Entered by | Default | Choices | Help |', '|---|---|---|---|---|---|',
    '| `apiKey` | API key | the person, secret |  |  | Under Settings \\| API. |', '| `workspace` | Workspace | the person, optional |  |  |  |', ''].join('\n'));
});

test('a token sign-in shows the scopes its request asks', () => {
  const lines = signIn(kilo, kilo.auth[2], false);
  expect(lines).toContain('What the person enters is posted to `https://kilo.test/token` for a short-lived token, sent on every call as a Bearer token in `authorization` and asked for again when it expires or is refused; nothing is revoked.');
  expect(lines).toContain('- Scopes asked: `read`, `write`.');
});

test('an access key pair that signs every call is never said to be sent', () => {
  const s3 = { ...kilo, auth: [{ kind: 'key', send: { sigv4: { accessKey: '{workspace}', region: 'us-east-1', service: 's3' } } }] } as Entry;
  expect(signIn(s3, s3.auth[0], true)[2]).toBe('The person enters an access key pair that signs every call (AWS Signature Version 4); the secret key itself is never sent. Nothing to refresh or revoke.');
});

test('a paged operation yields each record, a first-page-only parameter is marked, and since is linked', () => {
  expect(op('contacts.list')).toBe(['### `api.contacts.list(…)`', '', '`GET /contacts`', '',
    '| Parameter | In | Type | Required | Description |', '|---|---|---|---|---|', '| `changed` | query | a string | no | An ISO 8601 instant. |',
    '| `view` | query, first page only | a string | no |  |', '',
    'Yields each record: an object with `id` (a string), `name?` (a string).', '',
    'Paged (`cursor`), read with `for await`. It [reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) through `changed`.', ''].join('\n'));
  expect(op('tags.list')).toContain('Yields each record: a string.');
});

test('an operation with a body, a list and a closed set', () => {
  expect(op('contacts.create')).toBe(['### `api.contacts.create(…)`', '',
    '`POST /contacts` · [docs](<https://kilo.test/docs/create>)', '',
    '| Parameter | In | Type | Required | Description |', '|---|---|---|---|---|', '| `name` | body | a string | yes |  |',
    '| `tags` | body | a list, each a string | no |  |', '| `kind` | body | a string, one of `person`, `company` | no |  |', '',
    'Returns an object with `id` (a string).', ''].join('\n'));
});

test('what an unpaged call answers: null on a 204 or a 404, a download\'s unread Response, a HEAD\'s headers, an empty object', () => {
  expect(op('contacts.get')).toContain('Returns an object with `id` (a string), or `null` when the provider answers an empty 204, or `null` when it is not found.');
  expect(op('files.get')).toContain("`GET /f/{key}` on the `files` base (`https://files.kilo.test`)");
  expect(op('files.get')).toContain('| `key` | path, `/`-joined segments | a string | yes |  |');
  expect(op('files.get')).toContain("Returns the provider's `Response`, body unread.");
  expect(op('files.head')).toContain("Returns the response's headers: an object with `content-length?` (an integer).");
  expect(op('files.put')).toContain('`POST /f` · sent as `multipart/form-data`');
  expect(op('files.put')).toContain('| `file` | form | a file, as a `Blob` | yes |  |');
  expect(op('files.put')).toContain('Returns an empty object.');
});

test('a webhook with a delivery id and a challenge, its condition in words', () => {
  expect(webhook(kilo, kilo.webhook).join('\n')).toBe(['## Webhook', '',
    'HMAC-SHA256 of the raw body, hex, in the `x-kilo-signature` header after `sha256=`.', 'Each delivery is deduped on the `x-kilo-delivery` header.',
    'A handshake when the body\'s `type` is `ping` is answered with the body\'s `challenge`.', '',
    "The handler checks deliveries at its `baseUrl` followed by `/webhooks/kilo`.", ''].join('\n'));
});

test('a key set webhook names its JSON key set and kid; Basic names its prefix and base64', () => {
  expect(webhook(kilo, { kind: 'publicKey', header: 'x-sig', algorithm: 'rsa-sha256', keyId: 'x-key-id' })[2]).toBe(
    'RSA (rsa-sha256): the `x-sig` header is the base64 signature of the raw body; the secret is the provider\'s key set as JSON (`{ "keys": [...] }`), the key used the one whose `kid` the `x-key-id` header names.');
  expect(webhook(kilo, { kind: 'basic' })[2]).toBe('HTTP Basic: the `authorization` header is `Basic ` and the base64 of the secret, `user:password`.');
});

test('the page links the provider\'s docs first, each base, the handler and the client', () => {
  const page = providerPage({ ...kilo, docs: 'https://kilo.test/docs' }, []);
  expect(page.split('\n').slice(4, 12).join('\n')).toBe(['- Docs: <https://kilo.test/docs>', '- Id: `kilo`, imported from `0-integrations/catalogue/kilo`',
    '- Categories: crm', '- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))',
    '- Base URL: `https://{region}.kilo.test/{tenant}/api`', '- The `files` base: `https://files.kilo.test`',
    "- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.kilo` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.",
    '- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.'].join('\n'));
});

test('entry text cannot become HTML, emphasis, a link or a broken code span; a pipe stays in its cell', () => {
  expect(esc('as in <bucket>.s3.amazonaws.com')).toBe('as in \\<bucket\\>.s3.amazonaws.com');
  expect(esc('code-<code>, HTML: <b> & <em>')).toBe('code-\\<code\\>, HTML: \\<b\\> \\& \\<em\\>');
  expect(esc('replace / with _-ava2f-_ and *x* [y](z) ~~s~~')).toBe('replace / with \\_-ava2f-\\_ and \\*x\\* \\[y\\](z) \\~\\~s\\~\\~');
  expect(esc('each `/` kept, `<a_b>` as written, a lone ` escaped')).toBe('each `/` kept, `<a_b>` as written, a lone \\` escaped');
  // A span closes only on a run of its own length, as Markdown reads it.
  expect(esc('`a``<b>` then <i>')).toBe('`a``<b>` then \\<i\\>');
  expect(esc('``a` <b>')).toBe('\\`\\`a\\` \\<b\\>');
  expect(prose('`a``<b>` then <i>')).toBe(' then <i>');
  // A backtick after an even run of backslashes opens a span; a span never crosses a blank line.
  expect(prose('\\\\`x` <i>, \\`y <b>')).toBe('\\\\ <i>, \\`y <b>');
  expect(prose('a `b\n\nc` <i>')).toBe('a `b\n\nc` <i>');
  expect(code('a`b')).toBe('``a`b``');
  expect(code('`x`')).toBe('`` `x` ``');
  expect(cell(code('{field}:{asc|desc}'))).toBe('`{field}:{asc\\|desc}`');
  expect(cell(esc('Under Settings | API,\nthen <Keys>.'))).toBe('Under Settings \\| API,<br>then \\<Keys\\>.');
});

test('a page whose entry is gone, or any other file there, is an orphan', () => {
  expect(orphans(['acme.md', 'kilo.md', 'zeta.md', 'notes.txt'], ['acme', 'zeta'])).toEqual(['kilo.md', 'notes.txt']);
});

// Every page the catalogue gives.

/** A page's text with its code, autolinks and link targets taken out: what Markdown reads as prose. */
const prose = (text: string) => text.replace(/^(`{3,})[^\n]*\n[\s\S]*?^\1$/gm, '').replace(/(?<!`)(?<!(?<!\\)(?:\\\\)*\\)(`+)(?!`)(?:(?!\n\n)[\s\S])*?(?<!`)\1(?!`)/g, '').replace(/\]\(<[^>]*>\)|<https?:[^>\s]*>/g, '');

test('docs/providers.md links each page, and every relative link of the pages resolves', async () => {
  const pages = await generated(), paths = new Set(pages.map(([path]) => path));
  for (const [path, text] of pages) {
    const links = [...text.matchAll(/\]\(([^)\s]+)\)/g)].map(match => match[1] ?? '').filter(link => !/^(<?https?:|#)/.test(link));
    for (const link of links) {
      const target = join(dirname(path), link.split('#')[0] ?? '');
      expect(paths.has(target) || existsSync(target), `${path}: ${link}`).toBe(true);
    }
  }
  for (const [path] of pages.slice(1)) expect(pages[0]?.[1]).toContain(`](${path.slice('docs/'.length)})`);
});

test('no page shows undefined, an object, a template left unfilled, a secret-looking sample, raw HTML or emphasis, or a broken or empty table', async () => {
  const cells = (line: string) => line.split(/(?<!\\)\|/).length;
  for (const [file, text] of await generated()) {
    expect(text, file).not.toMatch(/undefined|\[object Object\]|\$\{|\{\{|\bNaN\b/);
    expect(text, file).not.toMatch(/\b(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]{8,}|AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{20,}|xox[abprs]-[A-Za-z0-9-]{10,}|-----BEGIN/);
    expect(prose(text).replaceAll('<br>', ''), file).not.toMatch(/(?<!\\)[<>_*~&`]/);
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
