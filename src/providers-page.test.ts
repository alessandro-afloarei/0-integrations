import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, test } from 'vitest';
import { signInWith, type Auth, type Entry, type Field, type Operation, type Shape, type Value, type Webhook, type When } from './catalogue.js';
import { catalogueEntries, catalogueRecordings, replayEvidence } from './kit.test-support.js';
import { namesAppKey, personFields, shapeAt } from './rules.js';

/**
 * `docs/providers.md` and one page per entry, `docs/providers/<id>.md`, rendered from the entries alone, as this test's
 * file snapshots: `pnpm providers` (this test with `-u`) writes them, and without it this test fails until each
 * committed page is the one the entries give. A page whose entry is gone fails too, until it is deleted.
 */

const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { exports: Record<string, unknown> };
const modules = new Set(Object.keys(pkg.exports).filter(path => path.endsWith('/fake')).map(path => path.slice(2, -5)));
type Evidence = NonNullable<Awaited<ReturnType<typeof replayEvidence>>>;
const SIGN_IN: Record<Auth['kind'], string> = { key: 'key', oauth2: 'OAuth 2', token: 'token' };
const listed = (items: readonly string[]) => (items.length > 0 ? items.join(', ') : '—');

/** One table row: the entry's link to its page, categories, every sign-in, operation ids in declared order (one that
 * reads only what changed marked `(since)`), webhook and tier. */
function row(entry: Entry): string {
  const methods = Object.entries(entry.operations ?? {}).map(([id, op]) => op.since ? `${id} (since)` : id);
  if (modules.has(entry.id)) methods.push(`[typed module](modules/${entry.id}.md)`);
  return `| [${entry.name}](providers/${entry.id}.md) | ${listed(entry.categories ?? [])} | ${
    listed(entry.auth.map(auth => SIGN_IN[auth.kind]))} | ${methods.join(', ') || 'raw requests'} | ${entry.webhook?.kind ?? '—'} | declared |`;
}

/** The whole page, entries sorted by id; no date or path, so the same entries always give the same page. */
function providersPage(entries: readonly Entry[], evidence: readonly Evidence[]): string {
  const sorted = [...entries].sort((a, b) => (a.id < b.id ? -1 : 1));
  const operations = sorted.flatMap(entry => Object.values(entry.operations ?? {}));
  const raw = operations.filter(op => op.result === undefined).length;
  const kinds = new Map<string, number>();
  for (const { webhook } of sorted) if (webhook) kinds.set(webhook.kind, (kinds.get(webhook.kind) ?? 0) + 1);
  const webhooks = listed([...kinds].sort(([a], [b]) => (a < b ? -1 : 1)).map(([kind, count]) => `${kind} ${String(count)}`));
  return ['# Providers', '',
    `Generated from \`src/catalogue/\` by \`pnpm providers\`. The library declares ${String(sorted.length)} providers and ${String(operations.length)} operations. ${String(raw)} operations leave the response shape to the provider.`,
    `Links to ${String(modules.size)} typed modules appear beside catalogue operations. A \`(since)\` method [reads only what changed](modules/client.md#a-list-that-reads-only-what-changed).`,
    `Test-account replays cover ${String(evidence.length)} paths. Each replay applies only to the sign-in and call on its provider page. See [tiers](../ROADMAP.md#tiers).`, '',
    `Webhook schemes include ${webhooks}. See the [waiting list](waiting-list.md) for missing capabilities.`, '',
    '| Provider | Categories | Sign-in | Operations | Webhook | Tier |', '|---|---|---|---|---|---|',
    ...sorted.map(row), ''].join('\n');
}

// One provider's page.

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
    ...auth.kind === 'key' && !narrowed.identify?.request ? [`The handler saves this key without a provider check and returns ${code('unverified: true')}. Check it with a provider call before relying on it.`, ''] : [],
    ...narrowed.http.baseUrl === entry.http.baseUrl ? [] : [`This sign-in calls ${code(narrowed.http.baseUrl)}.`, ''],
    ...table(['Field', 'Title', 'Entered by', 'Default', 'Choices', 'Help'], shown.map(field =>
      [code(field.name), esc(field.title), who(field), field.default === undefined ? '' : code(field.default), (field.choices ?? []).map(code).join(', '), esc(field.help ?? '')])),
    ...notes.length === 0 ? [] : [...notes, ''],
    ...scope === undefined ? [] : [`- Scopes asked: ${listed(scope.split(/\s+/).filter(Boolean).map(code))}.`, ''],
    ...auth.kind === 'oauth2' ? [...auth.help === undefined ? [] : [`Before consenting, the person reads: “${esc(auth.help)}”`, ''],
      `- Redirect URI to register: the handler's ${code('baseUrl')} followed by ${code(`/callback/${entry.id}`)}.`,
      `- Scopes asked: ${(entry.scopes?.default ?? []).map(code).join(', ') || 'none'}${entry.scopes?.requireGranted ? '; each must be granted' : ''}.`,
      ...entry.scopes?.sets === undefined ? [] : [`- Optional scope sets (${code('withScopes')}): ${Object.entries(entry.scopes.sets).map(([name, list]) => `${code(name)} (${list.map(code).join(', ')})`).join('; ')}.`],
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
    [param.whole ? 'whole body' : param.in, ...param.firstPage ? ['first page only'] : [], ...param.segments ? ['`/`-joined segments'] : []].join(', '),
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
  const challenge = hook.challenge, delivery = hook.deliveryId, deauthorize = hook.deauthorize;
  return ['## Webhook', '',
    hook.kind === 'hmac' ? `HMAC-${hook.hash === 'sha1' ? 'SHA1' : 'SHA256'} of ${signed}, ${hook.encoding ?? 'hex'}, in the ${code(hook.header)} header${
      hook.prefix === undefined ? '' : ` after ${code(hook.prefix)}`}${hook.part === undefined ? hook.between === undefined ? '' : `, any of its ${code(hook.between)}-separated pieces` : `, any of its ${code(hook.part)} pieces`}${hook.secret === undefined ? '' : `; the key is the secret's ${hook.secret} decoding`}.`
      : hook.kind === 'ed25519' ? `Ed25519: the ${code(hook.header)} header is the hex signature of ${signed}; the secret is the provider's public key in hex.`
        : hook.kind === 'publicKey' ? `RSA (${hook.algorithm}): the ${code(hook.header)} header is the base64 signature of ${signed}; the secret is ${hook.keyId === undefined
          ? "the provider's public key, SPKI PEM" : `the provider's key set as JSON (${code('{ "keys": [...] }')}), the key used the one whose ${code('kid')} the ${code(hook.keyId)} header names`}.`
          : hook.kind === 'jwt' ? `JWT (${hook.algorithm.toUpperCase()}${hook.detached ? ', detached payload' : ''}): ${hook.header === undefined ? 'the raw body is the signed JWT' : `the ${code(hook.header)} header${hook.prefix === undefined ? '' : ` after ${code(hook.prefix)}`} holds the signed JWT`}${hook.bodyHash === undefined ? '' : `, whose ${code(hook.bodyHash.claim)} claim holds the raw body's SHA-256 hex digest`}${hook.issuer === undefined ? '' : ` with issuer ${code(hook.issuer)}`}; the secret is ${hook.algorithm === 'hs256' ? 'the shared signing secret' : hook.keyId ? `the provider's JWKS as JSON (${code('{ "keys": [...] }')})` : "the provider's public key, SPKI PEM"}.`
          : hook.kind === 'token' ? `The ${code(hook.header)} header is the secret itself.`
            : hook.kind === 'basic' ? 'HTTP Basic: the `authorization` header is `Basic ` and the base64 of the secret, `user:password`.' : 'Standard Webhooks: the secret base64, after an optional `whsec_`.',
    ...stamp ? [`The timestamp, in ${'header' in stamp ? `the ${code(stamp.header)} header` : 'part' in stamp
      ? `the ${code(stamp.part)} piece` : `the body's ${code(stamp.path)}`}, is ${stamp.unchecked ? 'signed, its age not compared' : 'checked for age'}.`] : [],
    ...delivery ? [`Each delivery is deduped on ${'header' in delivery ? `the ${code(delivery.header)} header` : `the body's ${delivery.body.map(code).join(', ')}${
      delivery.each === undefined ? '' : `, each event of ${delivery.each === true ? 'the body' : code(delivery.each)} on its own`}`}; ${
      'body' in delivery && delivery.each !== undefined ? 'an event' : 'a delivery'} without it is not deduped.`] : [],
    ...challenge ? [`A handshake${challenge.when === undefined ? '' : ` when ${condition(challenge.when)}`} is answered with ${typeof challenge.echo === 'string' ? `the body's ${code(challenge.echo)}`
      : 'query' in challenge.echo ? `the ${code(challenge.echo.query)} query parameter` : `the ${code(challenge.echo.header)} header`}${challenge.text ? ' as text' : ''}${
      challenge.hmac === undefined ? '' : ` and, under ${code(challenge.hmac)}, its HMAC-SHA256 keyed with the secret, hex`}${
      challenge.unsigned ? '; it carries no signature' : ''}.`] : [],
    ...deauthorize ? [`When ${condition(deauthorize.when)}, the handler removes matching OAuth 2 grants across owners before ${code('onDelivery')}. It matches the account at ${code(deauthorize.account)} and preserves grants authorized after ${
      deauthorize.at ? `${code(deauthorize.at)} or, if absent, ` : ''}the first delivery. Retries reuse that cutoff.`] : [], '',
    `The handler checks deliveries at its ${code('baseUrl')} followed by ${code(`/webhooks/${entry.id}`)}.`, ''];
}

/** One provider's page, built from its entry alone. */
function providerPage(entry: Entry, evidence: readonly Evidence[]): string {
  const operations = Object.entries(entry.operations ?? {});
  const specialist = modules.has(entry.id);
  const config = [`${code('entries')} takes it`, ...entry.auth.some(auth => auth.kind === 'oauth2')
    ? [`${code(`oauth${access(entry.id)}`)} holds the app's OAuth client and the ${code('values')} it pins`] : [],
    ...namesAppKey(entry) ?[`${code(`appKeys${access(entry.id)}`)} the app's own key`] : [],
    ...entry.webhook ? [`${code('webhooks')} its ${code('secrets')} and ${code('onDelivery')}`] : []];
  return [`# ${esc(entry.name)}`, '',
    `Generated from [${code(`src/catalogue/${entry.id}.ts`)}](../../src/catalogue/${entry.id}.ts) by \`pnpm providers\`: do not edit. Every provider: [providers](../providers.md).`, '',
    ...entry.docs === undefined ? [] : [`- Docs: <${entry.docs}>`],
    `- Id: ${code(entry.id)}, imported from ${code(`0-integrations/catalogue/${entry.id}`)}`,
    `- Categories: ${listed(entry.categories ?? [])}`,
    '- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))',
    ...evidence.filter(item => item.file.startsWith(`${entry.id}.`)).map(item =>
      `- [${code(item.provider)}](../../src/catalogue/${item.file}) replayed ${code(item.auth)} with ${code(item.operation)} on ${item.recordedAt}. ${esc(item.source)}`),
    ...specialist ? [`- [Typed module ${code(`0-integrations/${entry.id}`)}](../modules/${entry.id}.md)`] : [],
    `- Base URL: ${code(entry.http.baseUrl)}`,
    ...Object.entries(entry.http.bases ?? {}).map(([name, url]) => `- The ${code(name)} base: ${code(url)}`),
    `- Connect: [the handler](../modules/handler.md#the-config): ${config.join('; ')}.`,
    ...operations.length ? [`- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, ${code('api')}${
      operations.some(([, op]) => op.paging !== undefined) ? `; a paged one is read with ${code('for await')}` : ''}.`] : [], '',
    '## Sign-in', '', ...entry.auth.flatMap((auth, index) => signIn(entry, auth, index === 0)),
    '## Operations', '', ...operations.length === 0 ? [
      ...specialist ? [`See the [typed module](../modules/${entry.id}.md) for its methods.`, ''] : [],
      `Use [the client](../modules/client.md) for raw requests with ${code('api.json(path)')}.`, '']
      : [`A key ending in \`?\` is optional: when the provider leaves it out or sends null, the result has no such key${
        entry.http.xml === true ? ', except a list, which is then empty' : ''}.`, '', ...operations.flatMap(([id, op]) => operation(entry, id, op))],
    ...entry.webhook ? webhook(entry, entry.webhook) : []].join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

/** The files in the pages' directory that no entry gives: each fails the check until it is deleted. */
const orphans = (files: readonly string[], ids: readonly string[]) => files.filter(file => !ids.some(id => file === `${id}.md`));

/** Each page by its path, the index first, as the generator writes them. */
const catalogue = new Map(await catalogueEntries());
const entries = [...catalogue.values()];
const evidence: Evidence[] = [];
for (const recording of catalogueRecordings()) {
  const entry = catalogue.get(recording.file.split('.')[0] ?? '');
  if (!entry) throw new Error(`missing provider for ${recording.file}`);
  const path = await replayEvidence(entry, recording);
  if (path) evidence.push(path);
}
const pages: [string, string][] = [['docs/providers.md', providersPage(entries, evidence)],
  ...entries.map(entry => [`docs/providers/${entry.id}.md`, providerPage(entry, evidence)] as [string, string])];

test('every dedicated provider module has a guide and a matching public import', () => {
  for (const id of modules) {
    expect(catalogue.has(id) && Object.hasOwn(pkg.exports, `./${id}`)).toBe(true);
    expect(pages.find(([file]) => file === `docs/providers/${id}.md`)?.[1]).toContain(`](../modules/${id}.md)`);
  }
});

test('docs/providers.md and each docs/providers/<id>.md are the pages the entries give', async () => {
  // `pnpm providers` (`-u`) writes every page; any other run, in CI or not, fails on one missing as on one stale.
  const writing = expect.getState().snapshotState.snapshotUpdateState === 'all';
  for (const [path, text] of pages) {
    if (!writing) expect(existsSync(path), `${path} is missing: run pnpm providers`).toBe(true);
    await expect(text, `${path} is out of date: run pnpm providers`).toMatchFileSnapshot(`../${path}`);
  }
  expect(orphans(readdirSync('docs/providers'), pages.slice(1).map(([path]) => path.slice('docs/providers/'.length, -'.md'.length))),
    'pages whose entry is gone: delete them').toEqual([]);
});

// Every page the catalogue gives.

/** A page's text with its code, autolinks and link targets taken out: what Markdown reads as prose. */
const prose = (text: string) => text.replace(/^(`{3,})[^\n]*\n[\s\S]*?^\1$/gm, '').replace(/(?<!`)(?<!(?<!\\)(?:\\\\)*\\)(`+)(?!`)(?:(?!\n\n)[\s\S])*?(?<!`)\1(?!`)/g, '').replace(/\]\(<[^>]*>\)|<https?:[^>\s]*>/g, '');

test('docs/providers.md links each page, and every relative link of the pages resolves', () => {
  const paths = new Set(pages.map(([path]) => path));
  for (const [path, text] of pages) {
    const links = [...text.matchAll(/\]\(([^)\s]+)\)/g)].map(match => match[1] ?? '').filter(link => !/^(<?https?:|#)/.test(link));
    for (const link of links) {
      const target = join(dirname(path), link.split('#')[0] ?? '');
      expect(paths.has(target) || existsSync(target), `${path}: ${link}`).toBe(true);
    }
  }
  for (const [path] of pages.slice(1)) expect(pages[0]?.[1]).toContain(`](${path.slice('docs/'.length)})`);
});

test('no page shows undefined, an object, a template left unfilled, a secret-looking sample, raw HTML or emphasis, or a broken or empty table', () => {
  const cells = (line: string) => line.split(/(?<!\\)\|/).length;
  for (const [file, text] of pages) {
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
