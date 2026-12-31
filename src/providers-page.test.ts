import { existsSync, globSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, test } from 'vitest';
import { signInWith, type Auth, type Entry, type Field, type Operation, type Shape, type Value, type Webhook, type When } from './catalogue.js';
import { catalogueEntries, catalogueRecordings, replayEvidence } from './kit.test-support.js';
import { isLiteral, namesAppKey, personFields, shapeAt } from './rules.js';

// Generates docs/providers.md and docs/providers/<id>.md as file snapshots (`pnpm providers`).

const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { exports: Record<string, unknown> };
const modules = new Set(Object.keys(pkg.exports).filter(path => path.endsWith('/fake')).map(path => path.slice(2, -5)));
type Evidence = NonNullable<Awaited<ReturnType<typeof replayEvidence>>>;
const SIGN_IN: Record<Auth['kind'], string> = { key: 'key', oauth2: 'OAuth 2', token: 'token' };
const listed = (items: readonly string[]) => (items.length > 0 ? items.join(', ') : '—');

function row(entry: Entry): string {
  const methods = Object.entries(entry.operations ?? {}).map(([id, op]) => op.since ? `${id} (since)` : id);
  if (modules.has(entry.id)) methods.push(`[typed module](modules/${entry.id}.md)`);
  return `| [${entry.name}](providers/${entry.id}.md) | ${listed(entry.categories ?? [])} | ${
    listed(entry.auth.map(auth => SIGN_IN[auth.kind]))} | ${methods.join(', ') || 'raw requests'} | ${entry.webhook?.kind ?? '—'} |`;
}

function providersPage(entries: readonly Entry[], evidence: readonly Evidence[]): string {
  const sorted = [...entries].sort((a, b) => (a.id < b.id ? -1 : 1));
  const operations = sorted.flatMap(entry => Object.values(entry.operations ?? {}));
  const raw = operations.filter(op => op.result === undefined).length;
  const kinds = new Map<string, number>();
  for (const { webhook } of sorted) if (webhook) kinds.set(webhook.kind, (kinds.get(webhook.kind) ?? 0) + 1);
  const webhooks = listed([...kinds].sort(([a], [b]) => (a < b ? -1 : 1)).map(([kind, count]) => `${kind} ${String(count)}`));
  const replayLine = evidence.length === 0
    ? 'All entries are declared from official provider docs (no live test-account replays yet; see [tiers](../ROADMAP.md#tiers)).'
    : `Test-account replays cover ${String(evidence.length)} paths; each applies only to the sign-in and call on its provider page ([tiers](../ROADMAP.md#tiers)).`;
  return ['# Providers', '',
    `Generated from \`src/catalogue/\` by \`pnpm providers\`. Declares ${String(sorted.length)} providers and ${String(operations.length)} operations (${String(raw)} untyped).`,
    `Links to ${String(modules.size)} typed modules appear beside catalogue operations. A \`(since)\` method [reads only what changed](modules/client.md#a-list-that-reads-only-what-changed).`,
    'In operation signatures, `integer` means a safe whole `number` in TypeScript.',
    replayLine, '',
    `Webhook schemes: ${webhooks}.`, '',
    '| Provider | Categories | Sign-in | Operations | Webhook |', '|---|---|---|---|---|',
    ...sorted.map(row), ''].join('\n');
}

const esc = (text: string) => text.replace(/(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)|[\\`*_[\]<>&~]/g, match => (match.length > 1 ? match : `\\${match}`));
function code(text: string): string {
  const fence = '`'.repeat(Math.max(0, ...[...text.matchAll(/`+/g)].map(run => run[0].length)) + 1);
  const pad = /^`|`$/.test(text) ? ' ' : '';
  return `${fence}${pad}${text}${pad}${fence}`;
}
const basicPart = (name: string, value: string) => (value === '' ? `an empty ${name}` : `${name} ${code(value)}`);
const cell = (text: string) => text.replaceAll('|', '\\|').replace(/\r?\n/g, '<br>');
function table(head: readonly string[], rows: readonly (readonly string[])[]): string[] {
  const keep = head.map((_, index) => index).filter(index => rows.some(cells => (cells[index] ?? '') !== ''));
  if (keep.length === 0) return [];
  return [`| ${keep.map(index => head[index] ?? '').join(' | ')} |`,
    `|${'---|'.repeat(keep.length)}`,
    ...rows.map(cells => `| ${keep.map(index => cell(cells[index] ?? '')).join(' | ')} |`), ''];
}
const capital = (text: string) => text.replace(/^./, letter => letter.toUpperCase());
const access = (id: string) => id.split('.').map(part => (/^[A-Za-z_$][\w$]*$/.test(part) ? `.${part}` : `[${JSON.stringify(part)}]`)).join('');

function shapeType(shape: Shape): string {
  if (shape === 'bytes') return 'Blob';
  if (typeof shape !== 'object') return isLiteral(shape) ? JSON.stringify(shape) : String(shape);
  if (Array.isArray(shape)) return `${shapeType((shape as readonly Shape[])[0] ?? 'unknown')}[]`;
  const keys = Object.entries(shape);
  if (keys.length === 0) return '{}';
  return `{ ${keys.map(([raw, value]) => {
    const opt = raw.endsWith('?') ? '?' : '';
    const base = opt ? raw.slice(0, -1) : raw;
    const key = /^[A-Za-z_$][\w$]*$/.test(base) ? base : JSON.stringify(base);
    return `${key}${opt}: ${shapeType(value)}`;
  }).join('; ')} }`;
}
const describe = (shape: Shape) => code(shapeType(shape));

function condition(rule: When): string {
  const subject = rule.path !== undefined ? `the body's ${code(rule.path)}` : rule.header === undefined ? undefined : `the ${code(rule.header)} header`;
  const test = rule.equals !== undefined ? `is ${code(String(rule.equals))}` : rule.in ? `is one of ${rule.in.map(code).join(', ')}`
    : rule.startsWith !== undefined ? `starts with ${code(rule.startsWith)}` : rule.contains !== undefined ? `contains ${code(rule.contains)}` : 'is present';
  return [...subject ? [`${subject} ${test}`] : [], ...rule.status === undefined ? [] : [rule.status === 'error' ? 'the status is outside 2xx' : `the status is ${String(rule.status)}`]].join(' and ');
}

const sent = (send: Auth['send']) => send === undefined ? 'as a Bearer token in `authorization`'
  : 'header' in send ? `in the ${code(send.header)} header${send.value === undefined ? '' : ` as ${code(send.value)}`}`
    : 'basic' in send ? `by HTTP Basic, ${basicPart('user', send.basic[0])} and ${basicPart('password', send.basic[1])}`
      : 'query' in send ? `in the query, ${Object.keys(send.query).map(code).join(', ')}` : 'signed';

const source = (value: Value): string => typeof value !== 'string' ? value.map(source).join(', else ')
  : value.includes('{') ? `${code(value)}, filled from the account lookup's answer`
    : value.startsWith('tokenAnswer.') ? `the token answer's ${code(value.slice('tokenAnswer.'.length))}`
      : /^(?:callback|connection)\./.test(value) ? `the callback's ${code(value.slice(value.indexOf('.') + 1))}` : `the account lookup's answer at ${code(value)}`;

function signIn(entry: Entry, auth: Auth, first: boolean): string[] {
  const narrowed = signInWith(entry, auth.kind) as Entry, fields = narrowed.fields ?? [];
  const pin = `pin it in ${code(`oauth${access(entry.id)}.values`)}`;
  const person = new Set(personFields(narrowed).map(field => field.name));
  const who = (field: Field) => (person.has(field.name) ? ['the user', ...field.secret ? ['secret'] : [], ...field.optional ? ['optional'] : []].join(', ') : `the app (${pin})`);
  const shown = auth.kind === 'oauth2' ? fields.filter(field => !field.secret) : fields;
  const revoke = entry.revoke;
  const base = (name: string | undefined) => (name === undefined ? '' : ` on the ${code(name)} base (${code(entry.http.bases?.[name] ?? '')})`);
  const scope = auth.kind === 'token' ? auth.request.body.scope : undefined;
  const notes = [...shown.flatMap(field => Object.entries(field.hosts ?? {}).map(([name, pairs]) => `- ${code(`{${name}}`)}: host from ${
    code(field.name)} (${Object.entries(pairs).map(([choice, host]) => `${code(choice)} → ${code(host)}`).join(', ')}).`)),
  ...Object.entries(narrowed.save ?? {}).map(([name, value]) => `- ${code(`{${name}}`)}: kept at sign-in from ${source(value)}.`)];
  return [`### ${capital(SIGN_IN[auth.kind])}`, '',
    ...first ? [] : [`Use ${code(`signInWith(${entry.id}, '${auth.kind}')`)} in ${code('entries')} to select this sign-in.`, ''],
    auth.kind === 'key' ? auth.send && 'sigv4' in auth.send ? 'The user enters an access key pair that signs every call (AWS Signature Version 4); the secret key is never sent. Nothing to refresh or revoke.'
      : `The user enters a key, sent on every call ${sent(auth.send)}; nothing to refresh or revoke.`
      : auth.kind === 'token' ? `Credentials are posted to ${code(auth.request.url)} for a short-lived token, sent ${sent(auth.send)} and renewed on expiry or 401; nothing is revoked.`
        : `The user consents at ${code(auth.authorizeUrl)}; the code is exchanged at ${code(auth.tokenUrl)}; the access token is sent ${sent(auth.send)}.`, '',
    ...auth.kind === 'key' && !narrowed.identify?.request ? [`The handler saves this key without a provider check and returns ${code('unverified: true')}. Check it with a provider call before relying on it.`, ''] : [],
    ...narrowed.http.baseUrl === entry.http.baseUrl ? [] : [`This sign-in calls ${code(narrowed.http.baseUrl)}.`, ''],
    ...table(['Field', 'Title', 'Entered by', 'Default', 'Choices', 'Help'], shown.map(field =>
      [code(field.name), esc(field.title), who(field), field.default === undefined ? '' : code(field.default), (field.choices ?? []).map(code).join(', '), esc(field.help ?? '')])),
    ...notes.length === 0 ? [] : [...notes, ''],
    ...scope === undefined ? [] : [`- Scopes: ${listed(scope.split(/\s+/).filter(Boolean).map(code))}.`, ''],
    ...auth.kind === 'oauth2' ? [...auth.help === undefined ? [] : [`Before consenting, the user reads: “${esc(auth.help)}”`, ''],
      `- Redirect URI: ${code('<baseUrl>/callback/' + entry.id)}.`,
      `- Scopes: ${(entry.scopes?.default ?? []).map(code).join(', ') || 'none'}${entry.scopes?.requireGranted ? ' (all required)' : ''}.`,
      ...entry.scopes?.sets === undefined ? [] : [`- Optional scope sets (${code('withScopes')}): ${Object.entries(entry.scopes.sets).map(([name, list]) => `${code(name)} (${list.map(code).join(', ')})`).join('; ')}.`],
      ...entry.scopes?.optional === undefined ? [] : [`- Scope sets an account may lack (${code('withScopes')}, asked for as ${code('optional_scope')}): ${Object.entries(entry.scopes.optional).map(([name, list]) => `${code(name)} (${list.map(code).join(', ')})`).join('; ')}.`],
      `- Refresh: ${code(auth.refreshUrl ?? auth.tokenUrl)}.`,
      `- Revoke: ${revoke === undefined ? 'none declared' : 'url' in revoke ? `RFC 7009 at ${code(revoke.url)}, sending ${revoke.token.map(kind => `${kind} token`).join(', else ')}`
        : 'request' in revoke ? `${revoke.request.graphql === undefined ? code(`${revoke.request.method ?? 'GET'} ${revoke.request.path ?? '/'}`) : 'GraphQL'} with the access token${base(revoke.request.base)}`
          : `client-authenticated ${code(`${revoke.client.method ?? 'POST'} ${revoke.client.url}`)} with ${[revoke.client.token].flat().map(kind => `${kind} token`).join(', else ')}`}${
        JSON.stringify(revoke ?? {}).includes('{clientId}') ? ` (${code('{clientId}')} is the OAuth client id)` : ''}.`, ''] : []];
}

function returns(op: Operation): string {
  if (op.paging !== undefined) {
    const list = op.records === undefined ? op.result : op.result === undefined ? ['unknown'] as const : shapeAt(op.result, op.records);
    const empty = op.noContent ? '; empty 204 ends the walk' : '';
    return Array.isArray(list) ? `Yields ${describe((list as readonly Shape[])[0] ?? 'unknown')}${empty}.`
      : `Yields each page: ${op.result === undefined ? 'provider response as-is' : describe(op.result)}${empty}.`;
  }
  const head = 'method' in op && op.method === 'HEAD';
  const answer = head ? `response headers${op.result === undefined || shapeType(op.result) === '{}' ? '' : `: ${describe(op.result)}`}`
    : op.result === 'bytes' ? 'unread `Response`' : op.result === undefined ? 'provider response as-is' : describe(op.result);
  const empty = [...!head && op.result === undefined ? ['when empty'] : [], ...op.noContent ? ['on empty 204'] : [], ...op.notFound ? ['on 404'] : []];
  return `Returns ${answer}${empty.length === 0 ? '' : ` (or \`null\` ${empty.join(' or ')})`}.`;
}

function operation(entry: Entry, id: string, op: Operation): string[] {
  const paging = op.paging === undefined ? undefined : entry.paging?.[op.paging];
  const request = 'graphql' in op ? 'GraphQL (`POST` to base)' : code(`${op.method ?? 'GET'} ${op.path}`);
  const fence = '`'.repeat(Math.max(2, ...'graphql' in op ? [...op.graphql.matchAll(/`+/g)].map(run => run[0].length) : []) + 1);
  const params = Object.entries(op.params ?? {}).map(([name, param]) => [code(name),
    [param.whole ? 'whole body' : param.in, ...param.firstPage ? ['first page only'] : [], ...param.segments ? ['`/`-joined segments'] : []].join(', '),
    `${describe(param.type)}${param.enum ? ` (${param.enum.map(code).join(', ')})` : ''}${param.nullable ? ' or `null`' : ''}`,
    param.required ? 'yes' : 'no', esc(param.description ?? '')]);
  return [`### ${code(`api${access(id)}(…)`)}`, '', [request + (op.base === undefined ? '' : ` on the ${code(op.base)} base (${code(entry.http.bases?.[op.base] ?? '')})`),
    ...op.multipart ? ['`multipart/form-data`'] : [], ...op.docs === undefined ? [] : [`[docs](<${op.docs}>)`]].join(' · '), '',
    ...'graphql' in op ? [`${fence}graphql`, op.graphql, fence, ''] : [],
    ...table(['Parameter', 'In', 'Type', 'Required', 'Description'], params),
    ...op.anyOf ? [`Require at least one set: ${op.anyOf.map(set => set.map(code).join(' and ')).join('; or ')}.`, ''] : [],
    returns(op), '',
    ...op.once ? [`Takes an [\`idempotencyKey\`](../modules/client.md#a-write-that-is-made-once)${op.once.uuid ? ', a UUID' : op.once.max === undefined ? '' : ` of up to ${String(op.once.max)} characters`}, sent as ${code(op.once.name)}.`, ''] : [],
    ...paging ? [`Paged (${code(paging.kind)}), read with ${code('for await')}.${op.since
      ? ` [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via ${code(op.since.param)}${op.since.unit ? `, sent as ${{ epochSeconds: 'Unix seconds', epochMs: 'Unix milliseconds', date: 'a day' }[op.since.unit]}` : ''}${op.since.value === undefined ? ''
      : `, sent as ${code(typeof op.since.value === 'string' ? op.since.value : JSON.stringify(op.since.value))}`}.` : ''}`, ''] : []];
}

function webhook(entry: Entry, hook: Webhook): string[] {
  const signed = 'signed' in hook ? code(hook.signed) : 'the raw body';
  const stamp = 'timestamp' in hook ? hook.timestamp : undefined;
  const challenge = hook.challenge, delivery = hook.deliveryId, deauthorize = hook.deauthorize;
  return ['## Webhook', '',
    hook.kind === 'hmac' ? `HMAC-${hook.hash === 'sha1' ? 'SHA1' : 'SHA256'} of ${signed} (${hook.encoding ?? 'hex'}) in ${code(hook.header)}${
      hook.prefix === undefined ? '' : ` after ${code(hook.prefix)}`}${hook.part === undefined ? hook.between === undefined ? '' : `, any ${code(hook.between)}-separated piece` : `, any ${code(hook.part)} piece`}${hook.secret === undefined ? '' : ` (secret ${hook.secret}-decoded)`}.`
      : hook.kind === 'ed25519' ? `Ed25519: ${code(hook.header)} is the hex signature of ${signed}; secret is the hex public key.`
        : hook.kind === 'publicKey' ? `RSA (${hook.algorithm}): ${code(hook.header)} is the base64 signature of ${signed}; secret is ${hook.keyId === undefined
          ? 'SPKI PEM public key' : `JWKS JSON (${code('{ "keys": [...] }')}) matched by ${code('kid')} from ${code(hook.keyId)}`}.`
          : hook.kind === 'jwt' ? `JWT (${hook.algorithm.toUpperCase()}${hook.detached ? ', detached payload' : ''}): ${hook.header === undefined ? 'raw body is the signed JWT' : `${code(hook.header)}${hook.prefix === undefined ? '' : ` after ${code(hook.prefix)}`} holds the signed JWT`}${hook.bodyHash === undefined ? '' : ` with SHA-256 hex digest in ${code(hook.bodyHash.claim)}`}${hook.issuer === undefined ? '' : ` and issuer ${code(hook.issuer)}`}; secret is ${hook.algorithm === 'hs256' ? 'the shared secret' : hook.keyId ? `JWKS JSON (${code('{ "keys": [...] }')})` : 'SPKI PEM public key'}.`
          : hook.kind === 'token' ? `Header ${code(hook.header)} matches the shared secret.`
            : hook.kind === 'basic' ? `HTTP Basic: \`authorization\` is \`Basic \` + base64(\`user:password\`).${hook.account === undefined ? ''
              : ` A delivery that names its account (${hook.account.map(code).join(', ')}) is also let in with that account's own password: ${code('accountSecret')}.`}`
              : 'Standard Webhooks: base64 secret (optional `whsec_` prefix).',
    ...stamp ? [`Timestamp in ${'header' in stamp ? code(stamp.header) : 'part' in stamp
      ? `${code(stamp.part)} piece` : `body ${code(stamp.path)}`} (${stamp.unchecked ? 'signed, age unchecked' : 'checked for age'}).`] : [],
    ...delivery ? [`Deduped on ${'header' in delivery ? code(delivery.header) : `body ${delivery.body.map(code).join(', ')}${
      delivery.each === undefined ? '' : ` (per item in ${delivery.each === true ? 'body' : code(delivery.each)})`}`}; ${
      'body' in delivery && delivery.each !== undefined ? 'events' : 'deliveries'} without it are not deduped.`] : [],
    ...challenge ? [`Handshake${challenge.when === undefined ? '' : ` when ${condition(challenge.when)}`} echoes ${typeof challenge.echo === 'string' ? `body ${code(challenge.echo)}`
      : 'query' in challenge.echo ? `query ${code(challenge.echo.query)}` : `header ${code(challenge.echo.header)}`}${challenge.text ? ' as text' : ''}${
      challenge.hmac === undefined ? '' : ` plus hex HMAC-SHA256 under ${code(challenge.hmac)}`}${
      challenge.unsigned ? ' (unsigned)' : ''}.`] : [],
    ...deauthorize ? [`Deauthorization when ${condition(deauthorize.when)}: removes matching OAuth 2 grants across owners before ${code('onDelivery')} by account ${code(deauthorize.account)}, preserving grants authorized after ${
      deauthorize.at ? `${code(deauthorize.at)} (or first receipt if absent)` : 'first receipt'}.`] : [], '',
    `Webhook endpoint: ${code('<baseUrl>/webhooks/' + entry.id)}.`, ''];
}

function providerPage(entry: Entry, evidence: readonly Evidence[]): string {
  const operations = Object.entries(entry.operations ?? {});
  const specialist = modules.has(entry.id);
  const config = [`${code('entries')} includes it`, ...entry.auth.some(auth => auth.kind === 'oauth2')
    ? [`${code(`oauth${access(entry.id)}`)} holds OAuth client + pinned ${code('values')}`] : [],
    ...namesAppKey(entry) ? [`${code(`appKeys${access(entry.id)}`)} holds the app key`] : [],
    ...entry.webhook ? [`${code('webhooks')} holds ${code('secrets')} + ${code('onDelivery')}`] : []];
  return [`# ${esc(entry.name)}`, '',
    `Generated from [${code(`src/catalogue/${entry.id}.ts`)}](../../src/catalogue/${entry.id}.ts) by \`pnpm providers\`. All providers: [providers](../providers.md).`, '',
    ...entry.docs === undefined ? [] : [`- Docs: <${entry.docs}>`],
    `- Import: ${code(`import { ${entry.id} } from '0-integrations/catalogue/${entry.id}'`)}`,
    `- Categories: ${listed(entry.categories ?? [])}`,
    '- Tier: declared ([tiers](../../ROADMAP.md#tiers))',
    ...evidence.filter(item => item.file.startsWith(`${entry.id}.`)).map(item =>
      `- [${code(item.provider)}](../../src/catalogue/${item.file}) replayed ${code(item.auth)} with ${code(item.operation)} on ${item.recordedAt}. ${esc(item.source)}`),
    ...specialist ? [`- Typed module: [${code(`0-integrations/${entry.id}`)}](../modules/${entry.id}.md)`] : [],
    `- Base URL: ${code(entry.http.baseUrl)}`,
    ...Object.entries(entry.http.bases ?? {}).map(([name, url]) => `- Base ${code(name)}: ${code(url)}`),
    `- Handler: [${code('integrations()')}](../modules/handler.md#the-config) — ${config.join('; ')}.`,
    ...operations.length ? [`- Client: [${code('client()')}](../modules/client.md#operations) — methods below on ${code('api')}${
      operations.some(([, op]) => op.paging !== undefined) ? ` (paged ops use ${code('for await')})` : ''}.`] : [], '',
    '## Sign-in', '', ...entry.auth.flatMap((auth, index) => signIn(entry, auth, index === 0)),
    '## Operations', '', ...operations.length === 0 ? [
      ...specialist ? [`See the [typed module](../modules/${entry.id}.md) for its methods.`, ''] : [],
      `Use [the client](../modules/client.md) for raw requests via ${code('api.json(path)')}.`, '']
      : [`Optional keys (${code('?')}) are omitted when absent or null${entry.http.xml === true ? ' (lists default to empty)' : ''}.`, '',
        ...operations.flatMap(([id, op]) => operation(entry, id, op))],
    ...entry.webhook ? webhook(entry, entry.webhook) : []].join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

const orphans = (files: readonly string[], ids: readonly string[]) => files.filter(file => !ids.some(id => file === `${id}.md`));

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
  const writing = expect.getState().snapshotState.snapshotUpdateState === 'all';
  for (const [path, text] of pages) {
    if (!writing) expect(existsSync(path), `${path} is missing: run pnpm providers`).toBe(true);
    await expect(text, `${path} is out of date: run pnpm providers`).toMatchFileSnapshot(`../${path}`);
  }
  expect(orphans(readdirSync('docs/providers'), pages.slice(1).map(([path]) => path.slice('docs/providers/'.length, -'.md'.length))),
    'pages whose entry is gone: delete them').toEqual([]);
});

const unfenced = (text: string) => text.replace(/^(`{3,})[^\n]*\n[\s\S]*?^\1$/gm, '');
const prose = (text: string) => unfenced(text).replace(/(?<!`)(?<!(?<!\\)(?:\\\\)*\\)(`+)(?!`)(?:(?!\n\n)[\s\S])*?(?<!`)\1(?!`)/g, '').replace(/\]\(<[^>]*>\)|<https?:[^>\s]*>/g, '');

function headingAnchors(markdown: string): Set<string> {
  const counts = new Map<string, number>();
  const anchors = new Set<string>();
  for (const match of unfenced(markdown).matchAll(/^#{1,6}\s+(.+)$/gm)) {
    const raw = (match[1] ?? '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[`*_~]/g, '').trim().toLowerCase();
    const base = raw.replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s/g, '-');
    const seen = counts.get(base) ?? 0;
    counts.set(base, seen + 1);
    anchors.add(seen === 0 ? base : `${base}-${String(seen)}`);
  }
  return anchors;
}

test('all docs and generated provider pages resolve every relative link and heading anchor', () => {
  const generated = new Map(pages);
  const humanDocs = globSync(['*.md', 'docs/**/*.md', 'examples/**/*.md', '.github/**/*.md']).filter(path => !generated.has(path));
  const anchorCache = new Map<string, Set<string>>();
  const anchorsOf = (file: string) => {
    const anchors = anchorCache.get(file) ?? headingAnchors(generated.get(file) ?? readFileSync(file, 'utf8'));
    anchorCache.set(file, anchors);
    return anchors;
  };
  const checkLinks = (file: string, text: string) => {
    for (const match of unfenced(text).matchAll(/\]\(([^)\s]+)\)/g)) {
      const link = match[1] ?? '';
      if (/^(?:<?https?:|mailto:)/.test(link)) continue;
      const [rel = '', hash] = link.split('#');
      const target = rel === '' ? file : join(dirname(file), rel);
      expect(generated.has(target) || existsSync(target), `${file}: broken link ${link}`).toBe(true);
      if (hash && target.endsWith('.md')) {
        expect(anchorsOf(target).has(hash), `${file}: missing anchor #${hash} in ${target}`).toBe(true);
      }
    }
  };
  for (const [file, text] of pages) checkLinks(file, text);
  for (const file of humanDocs) checkLinks(file, readFileSync(file, 'utf8'));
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
