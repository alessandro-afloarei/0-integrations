import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import { lookupNames } from '../account.js';
import { defineProvider, signInWith, type Category, type Entry, type Field, type Paging, type Shape, type Value, type Webhook } from '../catalogue.js';
import { finishConnect, startConnect } from '../connect.js';
import { ProviderHttpError } from '../errors.js';
import { callBase, credentialOf, filledBase } from '../http.js';
import { refreshGrant, revokeGrant } from '../oauth.js';
import { retryPolicy } from '../http-response.js';
import { BAD_KEY, catalogueEntries, catalogueRecordings, GOOD_KEY, recordedSignIn, replayProblem, signIn } from '../kit.test-support.js';
import { appKeyPlaced, appPlaced, argumentShape, bytesPlaced, linkCursorPlaced, linkPlaced, callbackDerived, multipartPlaced, callbackNames, callbackRefused, clashing, declaredUrls, ENGINE_PARAMS, EXCHANGE_PARAMS, exchangeName, headPlaced, hostPart, hostSplit, isLiteral, isRead, jsonPlaced, firstPagePlaced, optionalIn, optionalRecords, keepsPath, namedHosts, oauthUrls, pagedParam, pagedRecords, pagingPlaced, placed, placeholders, shapeAt, sinceRefused } from '../rules.js';
import { fakeDelivery, fakeFetch, fakeProvider, kitValues } from '../testing.js';
import { tierOf } from '../tier.js';
import { challengeAnswer, verifyWebhook } from '../webhooks.js';

const entries = await catalogueEntries();
const recordings = catalogueRecordings();
/** Whether a recording's file name names one of the entries: `<id>.` starts it. */
const besideAnEntry = (file: string, ids: readonly string[]) => ids.some(id => file.startsWith(`${id}.`));

const https = z.string().startsWith('https://');
/** A header name as `Headers` takes it: one lowercase HTTP token (RFC 9110). `Headers.get('X Signature')` throws. */
const headerMessage = 'a header name is one lowercase HTTP token: no space, `:` or capital';
const headerName = z.string().regex(/^[a-z0-9!#$%&'*+.^_`|~-]+$/u, headerMessage);
const template = z.string();
const whenObject = z.strictObject({ status: z.union([z.number().int(), z.literal('error')]).optional(), header: headerName.optional(),
  path: z.string().optional(), detail: z.union([z.string(), z.literal(true)]).optional(),
  equals: z.union([z.string(), z.number(), z.boolean()]).optional(), in: z.array(z.string()).optional(),
  startsWith: z.string().optional(), contains: z.string().optional() });
type Selects = { header?: string | undefined; path?: string | undefined; equals?: unknown; in?: unknown;
  startsWith?: unknown; contains?: unknown };
/** `header` or `path`, never both; a comparison needs one of them; a header's value is a string, so `equals` must be one. */
const selectsOne = (item: Selects) => !(item.header !== undefined && item.path !== undefined)
  && (item.header !== undefined || item.path !== undefined
    || [item.equals, item.in, item.startsWith, item.contains].every(part => part === undefined))
  && (item.header === undefined || item.equals === undefined || typeof item.equals === 'string');
const condition = <T extends Selects>(schema: z.ZodType<T>) =>
  schema.refine(selectsOne, 'a condition compares one header or one path, and a header only to a string');
const when = condition(whenObject);
/** A wait an answer states: one header, or several (the longest present counts), or one body path. */
const WAIT_UNIT = "a wait's `unit` is 's', 'ms', 'epochSeconds', 'epochMs' or 'iso8601', or on a header 'httpDate'";
const wait = z.strictObject({ header: z.union([headerName, z.array(headerName).min(1)]).optional(), path: z.string().optional(),
  unit: z.enum(['s', 'ms', 'epochSeconds', 'epochMs', 'iso8601', 'httpDate'], { error: WAIT_UNIT }) })
  .refine(item => (item.header === undefined) !== (item.path === undefined), 'a `wait` reads one `header` (or a list of headers) or one `path`')
  .refine(item => item.unit !== 'httpDate' || item.path === undefined, WAIT_UNIT);
/** A credential header's own text: what the transport carries in a header (no code unit past U+00FF), no control character. */
const SEND_VALUE = 'a header `value` holds no control character and nothing past U+00FF: the transport carries neither';
const send = z.union([z.strictObject({ header: headerName, value: template.regex(/^[^\p{Cc}\u{100}-\u{10FFFF}]*$/u, SEND_VALUE).optional() }), z.strictObject({ basic: z.tuple([template, template]) }),
  z.strictObject({ query: z.record(z.string(), template) })])
  .refine(item => !('query' in item) || Object.keys(item.query).length > 0, 'a query send names at least one parameter');
/** A key sign-in's send may also sign each request, for S3 alone. */
const keySend = z.union([send, z.strictObject({ sigv4: z.strictObject({ accessKey: template, region: template, service: z.literal('s3') }) })]);
const value = z.union([z.string(), z.array(z.string())]);
const method = z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);
/** A HEAD reads an operation's headers; identify and a revoke read or send a body. */
const operationMethod = z.enum(['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE']);
const request = z.strictObject({ method: method.optional(), path: template.optional(),
  query: z.record(z.string(), z.string()).optional(), graphql: z.string().optional(), base: z.string().optional(), json: z.literal(true).optional() });
const ONE_VALUE_ENUM = 'an enum lists two or more values: write the one value as the type';
const EMPTY_LITERAL = 'a literal type is the one value a caller sends: an empty string is none';
/** A type name, a literal (`true`, `false`, another string), a list or an object. */
const shape: z.ZodType<Shape> = z.lazy(() =>
  z.union([z.string().min(1, EMPTY_LITERAL), z.boolean(), z.tuple([shape]), z.record(z.string(), shape)]));
/** A shape's string literals, anywhere in it. */
const stringLiterals = (item: Shape): string[] => (typeof item === 'object' ? Object.values(item as Record<string, Shape>).flatMap(stringLiterals)
  : typeof item === 'string' && isLiteral(item) ? [item] : []);
/** Whether two different strings are one insertion, deletion or substitution apart. */
const oneEdit = (a: string, b: string) => { let at = 0; while (at < a.length && a[at] === b[at]) at++;
  return a.slice(at + 1) === b.slice(at + 1) || a.slice(at + 1) === b.slice(at) || a.slice(at) === b.slice(at + 1); };
/** Whether a shape holds a literal anywhere. */
const literalIn = (item: Shape): boolean => (typeof item === 'object' ? Object.values(item as Record<string, Shape>).some(literalIn) : isLiteral(item));
/** Every category once: the compiler refuses one missing from `Category` or not in it. */
const CATEGORIES: Record<Category, true> = { tasks: true, docs: true, chat: true, code: true, monitoring: true, crm: true,
  sales: true, mail: true, calendar: true, meetings: true, support: true, marketing: true, finance: true, hr: true,
  storage: true, ecommerce: true, phone: true, design: true, analytics: true, search: true };
const operationParts = { docs: https.optional(), kind: z.enum(['read', 'write', 'delete']).optional(),
  params: z.record(z.string(), z.strictObject({ in: z.enum(['path', 'query', 'body', 'form', 'variables', 'header']), type: shape,
    required: z.literal(true).optional(), nullable: z.literal(true).optional(), enum: z.array(z.string()).min(2, ONE_VALUE_ENUM).optional(),
    description: z.string().optional(), segments: z.literal(true).optional(), firstPage: z.literal(true).optional() }))
    .refine(params => Object.entries(params).every(([name, param]) => param.in !== 'header' || headerName.safeParse(name).success), headerMessage)
    .optional(),
  result: shape.optional(), records: z.string().optional(), paging: z.string().optional(), notFound: z.literal('null').optional(), noContent: z.literal('null').optional(),
  anyOf: z.array(z.array(z.string())).optional(), json: z.literal(true).optional(), base: z.string().optional(), multipart: z.literal(true).optional(),
  link: z.union([z.string(), z.literal(true)]).optional(),
  since: z.strictObject({ param: z.string() }).optional() };
const toleranceSeconds = z.number().int().positive().optional();
/** A refinement, not an enum, so a union of the two timestamp forms names this message rather than its own. */
const STAMP_UNIT = "a webhook timestamp's `unit` is 'epochMs' or 'iso8601', or on a header 'httpDate', or left out (epoch seconds)";
const unit = z.string().refine(value => ['epochMs', 'iso8601'].includes(value), STAMP_UNIT).optional();
/** A header's timestamp may also be an HTTP-date; a piece's (split on `,`) and a body's never. */
const timestamp = z.strictObject({ header: headerName, unit: z.string().refine(value => ['epochMs', 'iso8601', 'httpDate'].includes(value), STAMP_UNIT).optional(),
  toleranceSeconds });
/** A piece's name in a `name=value,…` header: what splits the pieces never sits in it. */
const partName = z.string().regex(/^[^\s,=]+$/u, 'a `part` names one `name=value` piece: give it a name with no `,`, `=` or space');
/** A refinement, as `unit` is, so the union of the two timestamp forms names this message. */
const unchecked = z.unknown().refine(value => value === true, '`unchecked` is `true` or left out (the timestamp is checked)').optional();
const BODY_THEN_UNCHECKED = 'an `unchecked` timestamp apart from `{body}`, `{url}` and `{method}` in `webhook.signed` by a literal that is not only digits (a `{body}` directly after it excepted, with no `{url}` or `{method}` after that body with only digits between)';
const ONE_SIDE = 'a `webhook.timestamp` with `{body}`, `{url}` and `{method}` on one side of it at most in `webhook.signed`';
const BODY_TIME = 'a webhook `timestamp` is read from one place, a `header`, a `part` or a body `path`, and a body `path` is always checked: leave out `unchecked`';
const BODY_PATH = 'a body `timestamp.path` is a dotted path of keys: no empty segment, and no `__proto__`, `constructor` or `prototype`';
/** A timestamp read from the signed body: checked, from no header or piece. */
const bodyTimestamp = z.strictObject({ path: z.string().refine(path => path.split('.').every(segment => segment !== ''
  && !['__proto__', 'constructor', 'prototype'].includes(segment)), BODY_PATH), unit, toleranceSeconds }, { error: issue => (issue.code === 'unrecognized_keys' ? BODY_TIME : undefined) });
/** An `hmac` timestamp: from a header or a piece, checked or `unchecked`, or from the body, checked. */
const hmacTimestamp = z.union([timestamp.extend({ unchecked }), z.strictObject({ part: partName, unit, toleranceSeconds, unchecked }), bodyTimestamp],
  { error: BODY_TIME })
  .refine(stamp => !('unchecked' in stamp) || !stamp.unchecked || (stamp.unit === undefined && stamp.toleranceSeconds === undefined),
    "an `unchecked` timestamp's age is never compared: leave out its `unit` and `toleranceSeconds`");
/** What every webhook kind may declare. */
const EACH_PATH = "a `deliveryId.each` is the events list's path (no empty segment), or `true` for a body that is the list";
const EACH_ONE = "a `deliveryId` with `each` names one body path: `eventIds` joins several with `:`, so two lists of parts could read alike";
const webhookParts = { deliveryId: z.union([z.strictObject({ header: headerName }), z.strictObject({ body: z.array(z.string()).min(1),
  each: z.union([z.literal(true), z.string().refine(path => path.split('.').every(segment => segment !== ''), EACH_PATH)], EACH_PATH).optional() })
  .refine(id => id.each === undefined || id.body.length <= 1, EACH_ONE)]).optional(),
  challenge: z.strictObject({ when: when.refine(item => item.equals !== undefined || item.in !== undefined, 'a `challenge.when` compares a value: give `equals` or `in`').optional(),
    echo: z.union([z.string().min(1), z.strictObject({ query: z.string().min(1, 'a challenge `query` names its parameter: give the name') }),
      z.strictObject({ header: headerName })]),
    text: z.literal(true).optional(), unsigned: z.literal(true).optional() })
    .refine(item => typeof item.echo === 'string' || item.text === true, 'a challenge read from a query or a header is answered as text: give `text: true`').optional() };
/** A body place's path: no empty segment, none that names a prototype. */
const bodyPath = z.string().refine(path => path.split('.').every(segment => segment !== '' && !['__proto__', 'constructor', 'prototype'].includes(segment)),
  'a `body` place is a dotted path of keys: no empty segment, and no `__proto__`, `constructor` or `prototype`');
const where = z.union([z.strictObject({ query: z.string() }), z.strictObject({ body: bodyPath }),
  z.strictObject({ variables: z.string().min(1, 'a `variables` place names the GraphQL variable: give the name') })]);
/** A `page` shape's count: of pages or of entries, one path to it. */
const countPath = z.string().min(1, "a `total` is a path to the answer's count: give it");
const total = z.strictObject({ pages: countPath.optional(), entries: countPath.optional() })
  .refine(item => (item.pages === undefined) !== (item.entries === undefined), 'a `total` counts `pages` or `entries`: give one of them');
/** A next link's directory: a whole one (`/me/`), so `/meetings` is not under `/me`. */
const pathPrefix = z.string().regex(/^\/(?:.*\/)?$/u, '`pathPrefix` is a whole directory: start and end it with `/` (`/me/`)').optional();
/** A link list's mark that its provider's link carries a cursor, never a page number or an offset. */
const linkCursorMark = z.literal(true, "`linkCursor` is `true` or left out: only where the provider's page shows the link carries a cursor").optional();
/** Whether an operation declares a `firstPage` parameter. */
const firstPaged = (op: { params?: Readonly<Record<string, { firstPage?: true }>> }) => Object.values(op.params ?? {}).some(param => param.firstPage);
const PAGING_PLACED = 'a GraphQL operation paged only on a shape whose `send` is `variables`, and a path operation never on one';
const SINCE_PLACED = "an `operations[].since` only on a `cursor` or `last` list, whose next page the walk asks for with the value it sends itself, or on a `nextUrl` or `linkHeader` list marked `linkCursor: true` (on a page number, an offset or a provider's link with no such mark, which may page by number underneath, a record changed during a pass moves, and those behind it shift past the reader), its `param` one of the operation's own optional `string` `query` or `body` parameters, with no `enum` or `firstPage` (a `body` one with no `.` in its name): the walk sends the bound there on every page and leaves it out of a full pass (on a link list, a `query` bound goes on the first page only, then the provider's link is followed as given; a `body` bound is sent on every page)";
const LINK_CURSOR_PLACED = "`linkCursor: true` only on a `nextUrl` or `linkHeader` shape, whose next page is the provider's link: on a `cursor`, `page`, `offset` or `last` shape the walk sends its own next value, and the mark would let a `since` through on a page number or an offset";
const FIRST_PAGE_PAGED = 'a `firstPage` parameter only on a paged operation: an unpaged call has no later page to leave it out of';
const FIRST_PAGE_PLACE = 'a `firstPage` parameter in `query` or `body` only, never named in its path\'s own query: a later page leaves it out of those';
const FIRST_PAGE_SEND = 'no `firstPage` parameter on a `linkHeader` or `nextUrl` walk: the next link carries the query itself';
const ONE_OF_EACH = 'at most one sign-in of each kind in `auth`: an app picks one by its kind';
const DELIVERY_SIGNED = 'no header `deliveryId` on a signed webhook (`hmac`, `ed25519`, `publicKey`): its signature does not cover a header, so a replay renames it; read the id from the body';
const KEY_ID_APART = "a `webhook.keyId` header apart from the webhook's signature and timestamp headers: it names the key, never the signature or a time";
const TIMEOUT_MAX = '`http.timeoutMs` is at most 2,147,483,647: the longest wait a timer holds';
const RETRY_UNLESS = '`retry.unless` lists one or more conditions, each stating a part: an empty one would hold for every answer and stop every retry';
const KEY_THEN_TOKEN = 'the `key` sign-in before the `token` one: the recorder records the first that is not OAuth 2, the key a person pastes';
const OAUTH_FIRST = 'OAuth 2 first, then the key or token: an entry used whole is its first sign-in, the one providers ask apps for other people to use';
const OWN_FIRST = "no own `fields`, `http`, `identify` or `save` on the first sign-in: its part is the entry's top level";
const CLIENT_AUTH = "`clientAuth` is `'basic'`, `'basicRaw'` or `'none'`, or left out (the client's id and secret in the body)";
const PUBLIC_PKCE = "a public client (`clientAuth: 'none'`) needs PKCE: leave `pkce` out";
const REPEAT_NAME = "`repeat` names `scope` and `redirect_uri`, each at most once: a token request sends the engine's own parameters itself";
const REPEAT_SCOPE = "`repeat: ['scope']` beside a non-empty `scopes.default` and `scopes.requireGranted`: a refresh never names a scope the grant lacks";
const OAUTH_SEND = "an OAuth 2 sign-in's `send` is a header or Basic: never `query`, which would put the token in a URL";
const OWN_PARAM = `\`authorizeParams\` never names a parameter the engine sends (${ENGINE_PARAMS.join(', ')}): leave it out`;
const EXCHANGE_OWN = `\`exchangeParams\` never names a value the engine sends on an exchange or a refresh (${EXCHANGE_PARAMS.join(', ')}), in any letter case, and a name holds only letters, digits, \`_\`, \`.\` and \`-\`: leave it out or rename it`;
const EXCHANGE_FIXED = '`exchangeParams` values are fixed text, never a template: no `{`';
/** A line a person reads, a field's or an OAuth 2 sign-in's: words, of any length. */
const help = z.string().regex(/\p{L}/u, "a field's help is a line a person reads: give it words, or leave it out").optional();
const fields = z.array(z.strictObject({ name: z.string(), title: z.string().min(1, "a field's title says what to enter: give it words"),
  secret: z.literal(true).optional(), default: z.string().optional(), help,
  choices: z.array(z.string()).optional(), optional: z.literal(true).optional(), app: z.literal(true).optional(),
  hosts: z.record(z.string(), z.record(z.string(), z.string())).optional() })).optional();
const identify = z.strictObject({ request: request.optional(), id: value.optional(), name: value.optional(),
  lowercase: z.literal(true).optional(),
  rejectWhen: z.array(condition(whenObject.extend({ detail: z.string().optional() }))).optional() }).optional();
/** What a later key or token sign-in may declare in place of the entry's: its fields, its base and host, its identify, its save. */
const hostPatterns = z.union([z.string(), z.array(z.string())]).optional();
const own = { fields, http: z.strictObject({ baseUrl: https, host: hostPatterns }).optional(), identify, save: z.record(z.string(), value).optional() };
/** The entry types as a schema. Tests only: no published declaration may name zod. */
const entrySchema = z.strictObject({
  // An id is the name its file exports it under, so it holds no `-`.
  id: z.string().regex(/^[a-z][a-z0-9]*$/u), name: z.string().min(1), docs: z.string().optional(),
  categories: z.array(z.enum(Object.keys(CATEGORIES) as [Category, ...Category[]])).optional(),
  fields,
  auth: z.array(z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('key'), send: keySend.optional(), ...own }),
    z.strictObject({ kind: z.literal('oauth2'), authorizeUrl: https, tokenUrl: https, refreshUrl: https.optional(),
      json: z.literal(true, '`json` is `true` or left out').optional(), pkce: z.literal(false).optional(),
      clientAuth: z.enum(['basic', 'basicRaw', 'none'], CLIENT_AUTH).optional(), scopeSeparator: z.literal(',').optional(),
      authorizeParams: z.record(z.string(), z.string()).refine(params => !ENGINE_PARAMS.some(name => name in params), OWN_PARAM).optional(), tokenTypes: z.array(z.string()).optional(),
      failed: when.optional(), reusesGrant: z.literal(true).optional(), help,
      exchangeParams: z.record(z.string(), z.string().refine(value => !value.includes('{'), EXCHANGE_FIXED))
        .refine(params => Object.keys(params).every(name => exchangeName(name)), EXCHANGE_OWN).optional(), send: z.custom(item => typeof item !== 'object' || item === null || !('query' in item), OAUTH_SEND).pipe(send).optional(),
      repeat: z.array(z.enum(['scope', 'redirect_uri'], REPEAT_NAME)).refine(names => new Set(names).size === names.length, REPEAT_NAME).optional() })
      .refine(item => !(item.clientAuth === 'none' && item.pkce === false), PUBLIC_PKCE),
    z.strictObject({ kind: z.literal('token'), send: send.optional(), ...own, request: z.strictObject({ url: https,
      body: z.record(z.string(), z.string("a token request's body is a flat record of templates")), json: z.literal(true).optional(), basic: z.tuple([template, template]).optional(),
      token: z.string().regex(/\S/u, "a token request's `token` is the token's path in the answer: give it, or leave it out")
        .optional() }) }),
  ])).min(1).refine(auth => new Set(auth.map(item => item.kind)).size === auth.length, ONE_OF_EACH)
    .refine(auth => { const at = (kind: string) => auth.findIndex(item => item.kind === kind); return at('key') < at('token') || at('token') < 0; }, KEY_THEN_TOKEN)
    .refine(auth => auth[0]?.kind === 'oauth2' || !auth.some(item => item.kind === 'oauth2'), OAUTH_FIRST)
    .refine(([first]) => !Object.keys(own).some(name => first !== undefined && name in first), OWN_FIRST),
  scopes: z.strictObject({ default: z.array(z.string()), requireGranted: z.literal(true).optional() }).optional(),
  identify,
  save: z.record(z.string(), value).optional(),
  revoke: z.union([z.strictObject({ url: https, token: z.array(z.enum(['refresh', 'access'])), goneErrors: z.array(z.string()).optional() }),
    z.strictObject({ request, goneErrors: z.array(z.string()).optional() }),
    z.strictObject({ client: z.strictObject({ url: https, method: z.literal('DELETE', "a `client` revoke's `method` is 'DELETE' or left out (POST)").optional(),
      token: z.union([z.enum(['access', 'refresh']), z.array(z.enum(['refresh', 'access']))]), body: z.record(z.string(), z.string()), json: z.literal(true).optional(),
      basic: z.tuple([template, template]).optional(), clientAuth: z.literal('basic').optional() }), goneErrors: z.array(z.string()).optional() })]).optional(),
  http: z.strictObject({ baseUrl: https, host: hostPatterns, bases: z.record(z.string(), https).optional(), headers: z.record(headerName, template.regex(/^\P{Cc}*$/u, 'an `http.headers` value holds no control character'), { error: issue => (issue.code === 'invalid_key' ? headerMessage : undefined) }).optional(),
    timeoutMs: z.number().int().positive().max(2_147_483_647, TIMEOUT_MAX).optional(), minIntervalMs: z.number().int().nonnegative().optional(), xml: z.literal(true).optional(),
    retry: z.strictObject({ limit: z.number().int().nonnegative().optional(), maxWaitMs: z.number().int().nonnegative().optional(),
      defaultWaitMs: z.number().int().nonnegative().optional(), onlyStated: z.literal(true).optional(), wait: wait.optional(),
      unless: z.array(when.refine(item => Object.keys(item).length > 0, RETRY_UNLESS)).min(1, RETRY_UNLESS).optional() }).optional(),
    rateLimit: z.strictObject({
      when: z.array(condition(whenObject.extend({ wait: wait.optional() }))),
      defaultWaitMs: z.number().int().nonnegative().optional() }).optional() }),
  errors: z.strictObject({ detail: value.optional(), allow: z.array(z.string()).optional(), failed: when.optional(),
    revoked: z.array(z.string()).optional(),
    rules: z.array(z.strictObject({ when, code: z.enum(['rejected', 'rate_limited', 'unavailable', 'not_found', 'request_failed', 'invalid_response']),
      detail: z.string().optional() })).optional() }).optional(),
  webhook: z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('hmac'), header: headerName, signed: template.optional(), prefix: z.string().optional(),
      encoding: z.literal('base64').optional(), hash: z.literal('sha1', "`hash` is 'sha1' or left out (SHA-256)").optional(),
      secret: z.enum(['base64', 'hex'], "`secret` is 'base64', 'hex' or left out (the key is the secret's own bytes)").optional(),
      part: partName.optional(), between: z.enum([',', ' ', ';'], "`between` is ',', ' ' or ';', or left out (',' with `part`)").optional(),
      timestamp: hmacTimestamp.optional(),
      ...webhookParts }),
    // A signature checked with a public key: no digest to prefix, encode, hash or pick from a list.
    z.strictObject({ kind: z.literal('ed25519'), header: headerName, signed: template.optional(),
      timestamp: z.union([timestamp, bodyTimestamp], { error: BODY_TIME }).optional(),
      ...webhookParts }, { error: issue => (issue.code === 'unrecognized_keys' && issue.keys.every(name => ['prefix', 'encoding', 'hash', 'part'].includes(name))
      ? 'an `ed25519` webhook takes no `prefix`, `encoding`, `hash` or `part`: leave them out' : undefined) }),
    // Signed with the provider's RSA key: the hash is the entry's; no digest to prefix, encode or pick from a list.
    z.strictObject({ kind: z.literal('publicKey'), header: headerName,
      algorithm: z.enum(['rsa-sha256', 'rsa-sha512'], "`algorithm` is 'rsa-sha256' or 'rsa-sha512': the entry's, never the delivery's"),
      signed: template.optional(), timestamp: z.union([timestamp, bodyTimestamp], { error: BODY_TIME }).optional(), keyId: headerName.optional(),
      ...webhookParts }, { error: issue => (issue.code === 'unrecognized_keys' && issue.keys.every(name => ['prefix', 'encoding', 'hash', 'secret', 'part', 'between'].includes(name))
      ? 'a `publicKey` webhook takes no `prefix`, `encoding`, `hash`, `secret`, `part` or `between`: leave them out' : undefined) }),
    // The header is compared whole: nothing is signed, so nothing to fill, prefix or time.
    z.strictObject({ kind: z.literal('token'), header: headerName, ...webhookParts }, { error: issue => (issue.code === 'unrecognized_keys'
      ? 'a `token` webhook takes only its `header` (and `deliveryId` and `challenge`): leave the rest out' : undefined) }),
    // The header is `authorization`, and nothing is signed.
    z.strictObject({ kind: z.literal('basic'), ...webhookParts }, { error: issue => (issue.code === 'unrecognized_keys'
      ? 'a `basic` webhook takes only `deliveryId` and `challenge`: its header is `authorization`, leave the rest out' : undefined) }),
    // The scheme fixes its headers, its signed content and its timestamp.
    z.strictObject({ kind: z.literal('standard'), ...webhookParts }, { error: issue => (issue.code === 'unrecognized_keys' && issue.keys.every(name => ['header', 'signed', 'timestamp', 'prefix', 'secret'].includes(name))
      ? 'a `standard` webhook takes no `header`, `signed`, `timestamp`, `prefix` or `secret`: Standard Webhooks fixes them' : undefined) }),
  ]).optional(),
  paging: z.record(z.string(), z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('cursor'), next: z.string(), more: z.string().optional(), send: where }),
    z.strictObject({ kind: z.literal('page'), send: where, list: z.string().optional(), more: z.string().optional(),
      zeroBased: z.literal(true, '`zeroBased` is `true` or left out (the first page is 1)').optional(),
      first: z.literal(1, "a `page` shape's `first` is `1`: a walk counted from 0 sends nothing first").optional(), total: total.optional() })
      .refine(shape => shape.first === undefined || shape.zeroBased === undefined, '`first` and `zeroBased` are never together: `first: 1` counts from 1'),
    z.strictObject({ kind: z.literal('offset'), send: where, list: z.string().optional(), more: z.string().optional(),
      first: z.literal([0, 1], "an `offset` shape's `first` is `0` or `1`, the value its page names first").optional(), total: total.optional() }),
    z.strictObject({ kind: z.literal('last'), next: z.string().min(1, "a `last` shape's `next` is the key of the last record that holds the next value: give it one"),
      send: where, list: z.string().optional(), more: z.string().optional() }),
    z.strictObject({ kind: z.literal('linkHeader'), pathPrefix, linkCursor: linkCursorMark }),
    z.strictObject({ kind: z.literal('nextUrl'), next: z.string(), more: z.string().optional(), pathPrefix, linkCursor: linkCursorMark }),
  ])).optional(),
  operations: z.record(z.string(), z.union([z.strictObject({ method: operationMethod.optional(), path: template, ...operationParts }),
    z.strictObject({ graphql: z.string(), ...operationParts })])).optional(),
});

/** Every function anywhere in a value, by its path. */
function functionsIn(value: unknown, at = ''): string[] {
  if (typeof value === 'function') return [at || '(root)'];
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, item]) => functionsIn(item, at ? `${at}.${key}` : key));
}

/** Every string anywhere in a value, keys included. */
function stringsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, item]) => [key, ...stringsIn(item)]);
}
/** `pnpm new` writes a skeleton whose every unknown is `TODO`: it fails here until each is filled. */
const TODO_RULE = "no TODO left from pnpm new: replace each with the provider's documented value";

/** What the engine cannot run, each a rule every entry passes. */
const reads = (entry: Entry, prefix: string) => lookupNames(entry).filter(name => name.startsWith(prefix));
const operations = (entry: Entry) => Object.values(entry.operations ?? {});
/** A token entry's request. */
const tokenRequest = (entry: Entry) => (entry.auth[0].kind === 'token' ? entry.auth[0].request : undefined);
/** The names a token request's body and Basic fill. */
const tokenSent = (request: NonNullable<ReturnType<typeof tokenRequest>>) =>
  [...Object.values(request.body), ...request.basic ?? []].flatMap(placeholders);
const plainFields = (entry: Entry) => (entry.fields ?? []).filter(field => field.secret !== true).map(field => field.name);
/** The hosts a chosen field's `hosts` pairs with its choice, by name. */
const pairedNames = (entry: Entry) => (entry.fields ?? []).flatMap(field => Object.keys(field.hosts ?? {}));
/** Whether a template names a field, or a host its choice fills. */
const fills = (field: Field, template: string) => placeholders(template).some(name => name === field.name || Object.hasOwn(field.hosts ?? {}, name));
/** The declared calls that may name a base: identify's request and a request revoke. */
const calls = (entry: Entry) => [entry.identify?.request, entry.revoke !== undefined && 'request' in entry.revoke ? entry.revoke.request : undefined];
const params = (entry: Entry) => operations(entry).flatMap(op => Object.values(op.params ?? {}));
const stores = (entry: Entry) => entry.categories?.includes('storage') === true;
/** A path's step into a list's elements: no key's name, so a list never reads as a record holding the same keys. */
const LIST = Symbol('list');
/** A result path: each key passed, by its whole name (`?` dropped, case kept), and `LIST` for each list entered. */
type ResultPath = readonly (string | typeof LIST)[];
/** Every key of a shape, at any depth, as its path, but a key `skip` names (its own keys still read). */
const shapePaths = (item: Shape, skip: (name: string, inner: Shape) => boolean = () => false, at: ResultPath = []): ResultPath[] =>
  (typeof item !== 'object' ? [] : Object.entries(item as Record<string, Shape>).flatMap(([name, inner]) => {
    const path: ResultPath = [...at, Array.isArray(item) ? LIST : name.replace(/\?$/u, '')];
    return [...(Array.isArray(item) || skip(name, inner) ? [] : [path]), ...shapePaths(inner, skip, path)];
  }));
/** A path's key, its last step, lowercased: what the link rule reads, whatever characters the name holds. */
const lastKey = (path: ResultPath) => String(path.at(-1)).toLowerCase();
const samePath = (a: ResultPath, b: ResultPath) => a.length === b.length && a.every((step, i) => step === b[i]);
const holdsUnknown = (item: Shape): boolean => item === 'unknown'
  || (typeof item === 'object' && Object.values(item as Record<string, Shape>).some(holdsUnknown));
/** Every operation's `result` an object or a list with no `'unknown'` in it: no part of an answer passes unread. */
const structured = (entry: Entry) => operations(entry).every(op => typeof op.result === 'object' && !holdsUnknown(op.result));
/** Whether every literal in a shape is reached through keys a caller cannot leave out (a list's elements pass through). */
const guarded = (item: Shape): boolean => typeof item !== 'object' || Object.entries(item as Record<string, Shape>)
  .every(([name, inner]) => (name.endsWith('?') ? !literalIn(inner) : guarded(inner)));
/** A key that names a link to content, or a token that opens it. A content type, a hash and a size are no links. */
const LINK_KEY = /(?:url|uri|href|link)$|download|preview|thumbnail|playback|signed|share|embed/u;
const isRecord = (item: Shape) => typeof item === 'object' && !Array.isArray(item);
/** `_embedded` exactly, holding a record or a list of records: HAL's container of an item's children, no link. */
const embedded = (name: string, inner: Shape) => name.replace(/\?$/u, '') === '_embedded'
  && (isRecord(inner) || (Array.isArray(inner) && inner.every(isRecord)));
/** The one result key a storage write may declare though it names a link: an upload ticket's answer (an upload URL or token
 * for an empty slot that can only become a new asset, a write credential), with its entry, its `kind: 'write'` operation,
 * the key's exact result path as `shapePaths` gives it and the reason: each row a finding, as the sweep's exception table's are. */
const UPLOAD_TICKETS: readonly { entry: string; operation: string; path: ResultPath; reason: string }[] = [
  { entry: 'mux', operation: 'uploads.create', path: ['data', 'url'],
    reason: 'a direct upload: the URL takes the bytes of one new asset, for 3600 seconds by default (the entry sends no timeout)' },
];
/** A storage entry's result keys that name a link, as `<operation> <key>`, but each listed ticket's path on its write. */
const contentLinks = (entry: Entry, tickets = UPLOAD_TICKETS) => Object.entries(entry.operations ?? {}).flatMap(([id, op]) =>
  shapePaths(op.result ?? {}, embedded).filter(path => LINK_KEY.test(lastKey(path)) && !(op.kind === 'write'
    && tickets.some(ticket => ticket.entry === entry.id && ticket.operation === id && samePath(ticket.path, path)))).map(path => `${id} ${lastKey(path)}`));
const ACT_AS = ['dropbox-api-select-user', 'dropbox-api-select-admin', 'as-user'];
/** The `ecommerce` rules bind an entry whose first category is `ecommerce`. */
const sells = (entry: Entry) => entry.categories?.[0] === 'ecommerce';
/** A key's words: split on `_`, `-`, any other mark, a change of case and one between letters and digits, lowercased
 * (`NextPageToken`, `next_page_token` and `next-page-token` are `next page token`; `last4` is `last 4`). */
const keyWords = (name: string) => (name.match(/\p{Lu}+(?!\p{Ll})|\p{Lu}?\p{Ll}+|\p{N}+/gu) ?? []).map(word => word.toLowerCase());
/** Whether words hold a term of a list (one word, or two side by side), a plural (`s`, `es`) read as its singular. */
const holds = (terms: readonly string[], words: readonly string[]) => words.some((word, at) => [word, `${word} ${words[at + 1] ?? ''}`]
  .some(term => [term, term.replace(/s$/u, ''), term.replace(/es$/u, '')].some(form => terms.includes(form))));
/** A buyer's contact: in an `ecommerce` result only on the customers reads. */
const CONTACT_WORDS = ['email', 'e mail', 'phone', 'mobile', 'telephone', 'fax', 'address', 'street', 'postal', 'zip', 'zipcode', 'postcode', 'birth',
  'birthday', 'birthdate', 'dob', 'identification', 'tax number', 'vat number', 'first name', 'last name', 'full name', 'given name', 'family name',
  'middle name', 'firstname', 'lastname', 'fullname', 'givenname', 'familyname', 'middlename', 'surname'];
/** A name or a place, a contact only in or below a key naming a person: a product's `name`, an order's `state` and a
 * shop's `country` stay. */
const PERSON_PARTS = ['name', 'nickname', 'username', 'city', 'region', 'province', 'state', 'country'];
const PERSON_WORDS = ['customer', 'buyer', 'billing', 'shipping', 'recipient', 'receiver', 'destination', 'contact', 'consumer', 'guest', 'reviewer',
  'author', 'user', 'ship to', 'payer'];
/** A card or its parts, a PIN, the place of a sale, an access link or token: never in an `ecommerce` result. */
const NEVER_WORDS = ['card', 'pan', 'first 6', 'first six', 'last 4', 'last four', 'cvv', 'cvc', 'iban', 'account number', 'routing number', 'pin',
  'latitude', 'longitude', 'lat', 'lng', 'gps', 'coordinate', 'geolocation', 'ip', 'user agent', 'useragent', 'token', 'secret', 'password', 'passwd',
  'session', 'magic', 'portal', 'checkout', 'qr', 'secure key', 'order key', 'status page'];
/** A page's token is a key of these words and `token` alone, with one of these in it or in the key above (`nextPageToken`,
 * `pagination.token`): it opens the next page of what the credential already reads. */
const PAGING_WORDS = ['next', 'prev', 'previous', 'page', 'continuation', 'cursor', 'pagination', 'paging'];
/** A link's last word. A product's own public page is the one link declared: in a products read, a link whose other words
 * are `PAGE_WORDS` (`url`, `onlineStoreUrl`), below keys of `CONTAINER_WORDS` alone. */
const LINK_WORDS = ['url', 'uri', 'href', 'link', 'permalink'];
const PAGE_WORDS = ['online', 'store', 'storefront', 'shop', 'web', 'canonical', 'product', 'listing', 'page'];
const CONTAINER_WORDS = ['data', 'result', 'item', 'node', 'edge', 'product', 'listing', 'offer', 'catalog', 'shop', 'store'];
const PRODUCT_NOUNS = ['products', 'items', 'listings', 'offers', 'catalogItems'];
const CUSTOMERS_READS = ['customers.list', 'customers.get'];
/** A result path's keys, list steps skipped, each as its words. */
const keysOf = (path: ResultPath) => path.filter(step => step !== LIST).map(step => keyWords(step));
/** An email or a phone number in the words joined: `buyeremail`, `emailaddress`, `phonenumber`. */
const contactJoined = (own: readonly string[]) => /email|phonenumber/u.test(own.join(''));
const namesContact = (path: ResultPath, persons: readonly string[] = PERSON_WORDS) => { const keys = keysOf(path); const own = keys.at(-1) ?? [];
  return holds(CONTACT_WORDS, own) || contactJoined(own) || (holds(PERSON_PARTS, own) && keys.some(words => holds(persons, words))); };
/** A page's token: a key of `PAGING_WORDS` and `token` alone, a paging word in it or in the key above. */
const pageToken = (path: ResultPath) => { const keys = keysOf(path); const own = keys.at(-1) ?? [];
  return own.every(word => word === 'token' || PAGING_WORDS.includes(word)) && [...own, ...(keys.at(-2) ?? [])].some(word => PAGING_WORDS.includes(word)); };
/** A credential in the words joined: `accesstoken`, `refreshtoken`, `authtoken`, `apitoken`, `sessiontoken`. */
const credentialJoined = (own: readonly string[]) => /(?:access|refresh|auth|api|session)token/u.test(own.join(''));
/** A link: its last word is one of `LINK_WORDS`, or the words joined end `url` or `uri`. */
const namesLink = (own: readonly string[]) => holds(LINK_WORDS, own.slice(-1)) || /(?:url|uri)$/u.test(own.join(''));
const neverKey = (id: string, path: ResultPath, records?: string) => {
  const keys = keysOf(path); const own = keys.at(-1) ?? []; const above = keys.slice(0, -1);
  const productPage = PRODUCT_NOUNS.includes(id.slice(0, id.lastIndexOf('.'))) && holds(LINK_WORDS, own.slice(-1)) && own.slice(0, -1).every(word => PAGE_WORDS.includes(word))
    && above.every(words => words.every(word => holds(CONTAINER_WORDS, [word]))) && (/\.get$/u.test(id) || above.at(-1)?.join(' ') === 'shop' || (path.includes(LIST)
      && path.map(step => (step === LIST ? '0' : step)).join('.').startsWith(records === undefined ? '' : `${records.replace(/\?/gu, '').replace(/(?<=^|\.)\d+(?=\.|$)/gu, '0')}.0.`)));
  const joined = own.join('');
  return (!pageToken(path) && (holds(NEVER_WORDS, own) || /cardnumber|ccnumber/u.test(joined) || credentialJoined(own))) || lastKey(path) === 'hash'
    || (namesLink(own) && !productPage);
};
/** An entry's result keys `refused` names, as `<operation> <key>`. */
const resultKeys = (entry: Entry, refused: (id: string, path: ResultPath) => boolean) => Object.entries(entry.operations ?? {}).flatMap(([id, op]) =>
  shapePaths(op.result ?? {}).filter(path => refused(id, path)).map(path => `${id} ${lastKey(path)}`));
const contactKeys = (entry: Entry) => resultKeys(entry, (id, path) => !CUSTOMERS_READS.includes(id) && namesContact(path));
/** Allegro's own noun for an order is a "checkout form", and its orders list holds its records under
 * `checkoutForms`: that exact key passes where it holds an operation's records, and nowhere else. */
const RECORDS_HOLDERS = ['checkoutForms'];
const neverKeys = (entry: Entry) => resultKeys(entry, (id, path) => neverKey(id, path, entry.operations?.[id]?.records)
  && !(RECORDS_HOLDERS.includes(String(path.at(-1))) && path.map(String).join('.') === entry.operations?.[id]?.records?.replace(/\?/gu, '')));
/** A GraphQL text that begins with a query (`query` or `{`, after spaces, commas and `#` comments): never a mutation, a
 * subscription, or a fragment first. A second operation in the text is refused by the server: the engine names none. */
const QUERY_FIRST = /^[\s,]*(?:#[^\n\r]*[\s,]*)*(?:query\b|\{)/u;
/** A read as `ecommerce` decides one: `isRead`, its verb (the id after the last dot) `list`, `get` or `search`, and a GET,
 * a HEAD, a POST declared `kind: 'read'`, or a GraphQL text that begins with a query. */
const readOnly = (id: string, op: NonNullable<Entry['operations']>[string]) => isRead(op) && ['list', 'get', 'search'].includes(id.slice(id.lastIndexOf('.') + 1))
  && ('graphql' in op ? QUERY_FIRST.test(op.graphql) : ['GET', 'HEAD', 'POST'].includes(op.method ?? 'GET'));
/** A read sent by GET or HEAD: every operation of an entry in a `marketing` half, but the links half's one create. */
const getRead = (id: string, op: NonNullable<Entry['operations']>[string]) => readOnly(id, op) && !('graphql' in op) && ['GET', 'HEAD'].includes(op.method ?? 'GET');
/** The `marketing` row's links and referral halves, their nouns and the words their rules read, in one place. An entry
 * whose first category is `marketing` is in a half when an operation names one of its own nouns; only then are its shared
 * nouns (a link tool's domains; a program's campaigns, groups and customers) read as the half's, so an audience entry's
 * campaigns and customers keep their meaning. */
const MARKETING = {
  links: ['links', 'bitlinks', 'shortLinks'],
  linksShared: ['domains', 'bsds', 'workspaces', 'groups'],
  partners: ['partners', 'affiliates', 'promoters', 'partnerships'],
  referral: ['programs', 'partners', 'affiliates', 'promoters', 'partnerships', 'referrals', 'conversions', 'commissions', 'rewards', 'payouts'],
  referralShared: ['campaigns', 'groups', 'customers'],
  /** A referral, a conversion or a program's customer is the referred person: the record's own `name` or `username` is theirs. */
  referred: ['referrals', 'conversions', 'customers'],
  /** A partner is a person: a name or a place below one of these is a contact too. */
  persons: [...PERSON_WORDS, 'partner', 'affiliate', 'promoter'],
  /** A contact word on a referral noun, beside `CONTACT_WORDS`. */
  contact: ['contact'],
  /** A referred person: a name, a place or a contact below one of these is refused on every referral read, a partners read
   * included (its ids, states, amounts and times are the key's own words, never below it). */
  referredKeys: ['customer', 'lead', 'visitor', 'referral', 'conversion', 'partnership'],
  /** Tax ids and W-8 or W-9 forms (`w8` is the words `w 8`), bank details, a payout's address or method, a credential, a
   * sign-in address, a link's creator, a click's IP and user agent, an endpoint's webhook address and a QR code's address,
   * with their named one-word aliases; a pair is read across a key and the key above it too (`payout.email`). */
  never: ['tax id', 'taxid', 'tax number', 'taxnumber', 'vat number', 'vat id', 'vatid', 'ssn', 'ein', 'social security', 'national id', 'w 8', 'w 9', 'bank',
    'bankaccount', 'iban', 'routing number', 'routingnumber', 'account number', 'accountnumber', 'sort code', 'sortcode', 'paypal', 'paypalemail',
    'payout email', 'payoutemail', 'wise email', 'wiseemail', 'payout method', 'payoutmethod', 'token', 'secret', 'password', 'api key', 'apikey',
    'magic link', 'login url', 'login link', 'sso', 'created by', 'createdby', 'ip', 'user agent', 'useragent', 'webhook url', 'webhookurl', 'qr code',
    'qrcode', 'qr url', 'qr image'],
  /** On a referral noun, a person's picture or a signed address: an address whose words say one of these. */
  personAddress: ['signed', 'signedurl', 'avatar', 'photo', 'profile image'],
  /** On a links noun a person's phone is no key (an email is none by `contactJoined`), and a name or contact word in or below a
   * key naming a person (these and `PERSON_WORDS`) is none: a link's creator, a workspace's owner. A domain's own `fullName` stays. */
  linkContact: ['phone'],
  linkPersons: ['creator', 'owner'],
  /** An address no link result names: storage's signed and download words, an upload's, and a private or internal one. */
  hiddenAddress: ['signed', 'signedurl', 'presigned', 'private', 'internal', 'download', 'upload'],
};
/** A link create's whole path, a collection's address: plain words and whole path parameters, a plain word last, then at
 * most one `/` and a query of the characters a declared query holds. Anything else is refused, however the client reads it. */
const LINK_CREATE_PATH = /^(?:\/(?:[\w-][\w.-]*|\{\w+\}))*\/[\w-][\w.-]*\/?(?:\?[\w.=&{}%-]*)?$/u;
const nounOf = (id: string) => id.slice(0, id.lastIndexOf('.'));
/** Whether an entry is in a half: its first category `marketing` and an operation naming one of the half's own nouns. */
const halfEntry = (entry: Entry, own: readonly string[]) => entry.categories?.[0] === 'marketing' && Object.keys(entry.operations ?? {}).some(id => own.includes(nounOf(id)));
/** Whether an operation id is in a half of an entry: its own nouns and, beside them, its shared ones. */
const inHalf = (entry: Entry, own: readonly string[], shared: readonly string[]) => {
  const half = halfEntry(entry, own);
  return (id: string) => half && [...own, ...shared].includes(nounOf(id));
};
const inLinks = (entry: Entry) => inHalf(entry, MARKETING.links, MARKETING.linksShared);
const inReferral = (entry: Entry) => inHalf(entry, MARKETING.referral, MARKETING.referralShared);
/** On a partners read a partner's name and email stay: every other contact word (a phone, an address, a birth date) is
 * refused there too, but the tax and VAT numbers the never-list reads. */
const PARTNER_REFUSED = [...CONTACT_WORDS, ...MARKETING.contact].filter(word => !/name|mail/u.test(word) && !MARKETING.never.includes(word));
/** A partners noun's operation, a read by `MARKETING_REFERRAL_READS`: the one place a partner's name and email are declared. */
const partnerContactKeys = (entry: Entry) => { const referral = inReferral(entry);
  return resultKeys(entry, (id, path) => { const keys = keysOf(path); const own = keys.at(-1) ?? [];
    const ownName = ['name', 'username'].includes(own.join('')) && keys.slice(0, -1).every(words => words.every(word => holds(CONTAINER_WORDS, [word])));
    const contact = holds(MARKETING.contact, own) || namesContact(path, MARKETING.persons);
    const referred = (contact || holds(PERSON_PARTS, own)) && keys.slice(0, -1).some(words => holds(MARKETING.referredKeys, words));
    const partner = MARKETING.partners.includes(nounOf(id)) ? holds(PARTNER_REFUSED, own) || own.some(word => word.endsWith('phonenumber'))
      : contact || (MARKETING.referred.includes(nounOf(id)) && ownName);
    return referral(id) && (referred || partner); }); };
const marketingNeverKeys = (entry: Entry) => { const links = inLinks(entry); const referral = inReferral(entry);
  return resultKeys(entry, (id, path) => { const keys = keysOf(path); const own = keys.at(-1) ?? []; const withParent = [...(keys.at(-2) ?? []).slice(-1), ...own];
    const personAddress = (namesLink(own) || holds(MARKETING.personAddress, own.slice(-1))) && keys.some(words => holds(MARKETING.personAddress, words));
    return ((links(id) || referral(id)) && !pageToken(path) && (holds(MARKETING.never, withParent) || credentialJoined(own))) || (referral(id) && personAddress); }); };
const linkContactKeys = (entry: Entry) => { const links = inLinks(entry);
  return resultKeys(entry, (id, path) => { const keys = keysOf(path); const own = keys.at(-1) ?? [];
    return links(id) && (holds(MARKETING.linkContact, own) || contactJoined(own) || ((holds(CONTACT_WORDS, own) || holds(PERSON_PARTS, own))
      && keys.some(words => holds([...PERSON_WORDS, ...MARKETING.linkPersons], words)))); }); };
const hiddenAddressKeys = (entry: Entry) => { const links = inLinks(entry);
  return resultKeys(entry, (id, path) => links(id) && namesLink(keysOf(path).at(-1) ?? []) && keysOf(path).some(words => holds(MARKETING.hiddenAddress, words))); };
/** The templates a send fills: Basic's pair, the query's values or a header's `value`. */
const sentTemplates = (entry: Entry) => {
  const auth = entry.auth[0];
  if (!('send' in auth)) return [];
  if ('header' in auth.send) return auth.send.value === undefined ? [] : [auth.send.value];
  if ('sigv4' in auth.send) return []; // the secret signs; no template carries it
  return 'basic' in auth.send ? auth.send.basic : Object.values(auth.send.query);
};
/** A key sign-in's signature, when it signs each request. */
const sigv4Of = (entry: Entry) => { const { send } = entry.auth[0]; return send !== undefined && 'sigv4' in send ? send.sigv4 : undefined; };
/** Whether a template is exactly one plain field's placeholder. */
const onePlain = (entry: Entry, template: string) => /^\{[^{}]+\}$/u.test(template) && plainFields(entry).includes(template.slice(1, -1));
const SIGV4_ACCESS_KEY = "a `sigv4` `accessKey` that is exactly one plain field's placeholder (`{accessKeyId}`): the access key id travels in clear";
const SIGV4_REGION = "a `sigv4` `region` that is a literal of 1 to 64 of `a–z`, `0–9` and `-`, or exactly one plain field's placeholder (never a secret field or a `save` key)";
const SIGV4_XML = 'a `sigv4` entry reads its answers as XML: `http.xml: true`';
const SIGV4_BYTES = "no file's bytes sent on a `sigv4` entry: no parameter of type `'bytes'` and no `multipart`: a signed upload waits";
/** Every type name a shape holds. */
const typeNames = (item: Shape): string[] => (typeof item === 'object' ? Object.values(item as Record<string, Shape>).flatMap(typeNames) : typeof item === 'string' ? [item] : []);
const XML_TEXT = "no `number` in an `xml` entry's `result`, which is an object of one key (the document element) unless it is a `HEAD`'s: XML is read as text, an `integer` or a `boolean` only in its canonical form";
const HEAD_PLACED = "a `HEAD` operation's `result` is its answer's headers, a flat object of lowercase header names (never a credential or a link: `set-cookie`, `set-cookie2`, `authorization`, `proxy-authorization`, `www-authenticate`, `proxy-authenticate`, `location`), each `'string'`, `'integer'` or `'boolean'`, and it has no `paging`, `records`, `json`, `multipart`, `noContent`, or `body` or `form` parameter";
const XML_PAGING = 'an `xml` entry pages by `cursor`, `nextUrl` or `linkHeader`, with no `more`: text is never falsy, and a page of one record is no list';
const OPTIONAL_RECORDS = "a `page` or `offset` operation whose `records` list is a `key?` in its `result` declares a `total`, and a `last` one, which has none, never has a `key?` records list";
const XML_LEAVES = "on an `xml` entry, every `equals` a string, and no path through a list index (`Contents.0.Key`) in identify, `save`, `errors`, a `When`, a wait, `paging` or `records`: every leaf is text, and a list of one is one element";
const SIGV4_SIGNED = "on a `sigv4` entry, no `http.headers` named `authorization`, `host` or `x-amz-*`, and no operation `header` or `query` parameter, call `query` or literal query named `x-amz-*` in any case: the engine signs and sets those, and a signed query is a pre-signed URL";
/** An `hmac` webhook, the one kind with a digest's `prefix` and `part`. */
const hmac = (entry: Entry) => (entry.webhook?.kind === 'hmac' ? entry.webhook : undefined);
/** A webhook whose entry declares what is signed: `hmac`, `ed25519` or `publicKey`. */
const signing = (entry: Entry) => (entry.webhook?.kind === 'hmac' || entry.webhook?.kind === 'ed25519' || entry.webhook?.kind === 'publicKey' ? entry.webhook : undefined);
/** The names an entry's `http.headers` values read. */
const headerReads = (entry: Entry) => Object.values(entry.http.headers ?? {}).flatMap(placeholders);
/** The plain fields an entry reads: in its base or its headers, or as `connection.*` in identify and `save`. */
const plainReads = (entry: Entry) => [...placeholders(entry.http.baseUrl), ...headerReads(entry), ...reads(entry, 'connection.')
  .map(name => name.slice('connection.'.length))].filter(name => plainFields(entry).includes(name));
const secretField = (entry: Entry) => (entry.fields ?? []).find(field => field.secret === true)?.name;
/** An OAuth 2 sign-in's URLs, as the engine reads them. */
const oauthUrlList = (entry: Entry) => Object.values(oauthUrls(entry) ?? {});
const RETRY_DEFAULT = '`http.retry.defaultWaitMs` at most its `maxWaitMs` (1 000 and 60 000 when left out): the cap would cut a longer default';
const RETRY_ONLY_STATED = "no `http.retry.defaultWaitMs` beside `onlyStated`: an answer that states no wait is not retried, so the default is never read";
const HOST_PATTERN = "an `http.host` pattern (a domain name, never an address; `*.` and a domain; a non-empty list of those; or `*` alone) exactly when a host (the base's, an OAuth 2 URL's, a token request's) has a placeholder";
const ANY_HOST = "`http.host: '*'` only on a base whose whole host is one placeholder a person types: a host the token answer names, or one chosen from `choices`, needs a domain";
const OAUTH_READS = 'every plain field read by an `oauth2` sign-in (in its URLs, the base, a header, or `connection.*`): its connect asks the person for each';
const OAUTH_PLAIN_URLS = 'an `oauth2` URL that names only plain fields (no secret, and no saved value: none exists before the exchange); a refresh URL may name the host the token answer names, and an authorize URL `{clientId}`';
const HOST_SPLIT = 'the base, `http.bases`, the OAuth 2 URLs and a token request\'s URL on one host when any of them is typed (`hostSplit`), unless one plain field fills every typed host under the domain `http.host` names (never `*`) and no token a host that is not typed issues reaches a typed one: on a typed host a credential goes only to that host';
const BASE_SLASHES = 'no base ends in `//`: a call with no path keeps one trailing `/` at most';
const BASE_SLASH_GRAPHQL = 'a base ending in `/` only where every call with no path is GraphQL: a REST call there would move to the `/`';
const WELL_FORMED_URLS = 'every URL a well-formed template (`hostPart`): `https://`, then letters, digits, `.`, `-` and `{name}`s with an optional literal port, then `/` or the end, and a path no dot segment changes (`keepsPath`: a `..` would climb out of a typed host\'s prefix)';
const LITERAL_PORT = "no literal port in a declared URL (`https://api.k.test:8443`), and a whole host's `default` a bare name (`gitlab.com`, no port and no path prefix): a provider's own cloud is reached on 443, and a server's own port and prefix are the person's to type in its host";
const HEADER_NAMES = "`http.headers` placeholders that name a plain field, a `save` key, `{clientId}` or `{appKey}` (never a secret field or `{token}`: a header's value is no credential, and an error may echo it; the app's own key is kept from every error)";
const CLIENT_ID = "`{clientId}` on an `oauth2` sign-in only as whole path segments of its authorize URL, on a fixed host, or of a `client` revoke's URL (never a host, a query or part of a segment, and no `.` or `..` segment, raw or encoded, removes one), and no field or `save` key named `clientId` there: the app's client id fills it, never a value";
const HEADER_PLACE = 'no templated `http.headers` value named, in any letter case, `authorization` (but `{appKey}` alone or after `Bearer`, as its own rule says), `proxy-authorization`, `cookie`, `host`, `content-type`, a header that frames or routes the request (`content-length`, `transfer-encoding`, `connection`, `upgrade`, `expect`, `keep-alive`, `te`, `trailer`, `proxy-connection`) or a sign-in\'s credential header';
const APP_KEY = "`{appKey}`, the app's own key, only in an `http.headers` value or a `token` request's body value (nowhere else in the entry: a URL, a base, a query, a path, a `send` or Basic, a GraphQL text, a field's default or choices, a `save` value, a fixed OAuth 2 value, a scope, an error rule's detail, a webhook's signed text), no field or `save` key named `appKey`, and in `authorization` only as `{appKey}` or `Bearer {appKey}` on an entry whose every sign-in sends its credential in another header (never OAuth 2, Basic or a signature)";
const HEADER_SAVED_REVOKE = 'no `http.headers` value naming a `save` key beside a request revoke (the revoke after a failed identify has no saved value yet)';
const NEAR_TYPE_NAME = 'no string literal that differs from a type name by its case or one edit (`strng`, `Integer`): write the type name, or another literal';
const NULLABLE_LITERAL = 'no `nullable` on a parameter whose type is a literal (it would send `null` beside the one value): leave `nullable` out';
const ONE_QUERY_TEXT = 'each GraphQL operation its own query text: two with the same text are one operation, so declare one';
const RESULT_LITERAL = "no literal type in an operation's `result` (a record holding another value would be skipped, silently): give the key its type name";
const CALLBACK_VALUE = "a `callback.*` value kept by `save` under its own parameter's name (never `code`, `state`, `error`, `error_description`, `error_uri` or `iss`), on an entry whose one sign-in is OAuth 2 with an identify request on its own base, its placeholder once in the base, one whole segment of its path (never a host, a query, a `#` part or part of a segment) that no `.` or `..` segment of the base or identify's path removes, and in no other URL or header, every other placeholder of the base a plain field";
const CALLBACK_HEADER = 'no `http.headers` value names a callback value or a saved value derived from it: one fills exactly one path segment of the base and nothing else';
const CLIENT_REVOKE = "a `client` revoke on an OAuth 2 entry, its body naming `{token}`, its templates only `{token}`, `{clientId}`, `{clientSecret}` and plain fields, its URL no `{token}` or `{clientSecret}` and no `{clientId}` in its host, and the client's secret sent once (in `basic`, the body or by `clientAuth: 'basic'`, never `basic` beside it), never beside `clientAuth: 'none'`";
const TOKEN_LIST = "a `revoke`'s `token` list (RFC 7009 or `client`) naming each kind once, `refresh` before `access`";
const ONE_CHOSEN_HOST = 'at most one plain field with `choices` fills a host on each sign-in, its paired hosts counted as its own (two would let a live sign-in pair with a sandbox base): an environment that moves two hosts declares its live hosts';
const PAIRED_HOSTS = "`fields[].hosts` only on a plain, required field with `choices`, beside an `http.host` that is no `*`: each record keyed by exactly the choices, each value a bare host name (lowercase, no port or path, a letter in its last label), under a name that is no field, `save` key, `clientId`, `clientSecret`, `appKey` or `token` and stands only as a declared URL's whole host: one choice fills a region's every host";
const PLACED = "a `params[].in` the operation's request has (a path parameter in its `path`, no body or form on a GET, never a body beside a form, only variables on GraphQL, a header a scalar, never `nullable`, never named `content-type`, `host` or a sign-in's credential header, `segments` on a path parameter alone, no `'bytes'` in a parameter's type, nor on a `kind: 'read'` operation, nor `nullable`)";
const MULTIPART_PLACED = '`multipart` only on a write with a path and a `method` other than GET, never paged, with no `json` or `body` parameter, its part names HTTP tokens (`form` parameters are its parts)';
const BYTES_PLACED = "`'bytes'` only as a read's whole `result` (a download: a GET, or a POST declared `kind: 'read'`), never paged, beside `records` or on GraphQL, and inside no other shape; an upload (a parameter of type `'bytes'`) never paged";
const LINK_PLACED = "`link` only beside `result: 'bytes'` (a download whose answer names its file's link), on an entry with no `http.xml`, beside no `notFound`, at a path through no list index (`true`: the whole answer is the link)";
const NO_CONTENT_READ = "`noContent` only on a read (a GET, or `kind: 'read'`)";
const NO_CONTENT_RESULT = "`noContent` only beside a `result` that is no `'bytes'` (an operation without one already answers an empty 2xx with null, and a download hands its 2xx over unread)";
const APP_FIELD = "`app` only on a plain, required field an OAuth 2 sign-in alone reads (the entry's own `fields`, which a later key or token sign-in reads too unless it declares its own): its value is the app's client registration, which the app must set, and a key or token sign-in has no client, so there it is the person's";
const OPTIONAL_PLAIN = '`optional` only on a plain field: a secret is the credential, never left blank';
const OPTIONAL_ALONE = '`optional` never beside `default` or `choices`: a blank optional field sends nothing, which a default or a choice would fill';
const OPTIONAL_HEADER = 'an `optional` field named only as a whole `http.headers` value (`\'{orgId}\'`): never in a URL, `send`, a body, a query or `connection.*`, so a host, a path or a credential never depends on whether it was typed';
const OPTIONAL_WHOLE = 'an `http.headers` value that names an `optional` field is exactly its placeholder (`\'{orgId}\'`), with no other text';
/** The names of an entry's optional fields. */
const optionals = (entry: Entry) => (entry.fields ?? []).filter(field => field.optional).map(field => field.name);
const JSON_PLACED = '`json: true` only on a request with a path and a `method` other than GET, with no `body` or `form` parameter (a GraphQL call and a body parameter send JSON already; a form is no JSON)';
const STORAGE_RESULT = "a `result` on every `storage` operation: without one the provider's whole answer reaches the caller, and a link to content could ride in it";
const STORAGE_UNKNOWN = "no `'unknown'` in a `storage` operation's `result`, which would pass its whole subtree unread: type the key from a read's sample, or leave it out";
const STORAGE_LINK = "no `storage` result key, at any depth (lowercased, `?` dropped), that is or ends in `url`, `uri`, `href` or `link`, or holds `download`, `preview`, `thumbnail`, `playback`, `signed`, `share` or `embed`, but `_embedded` holding a record or a list of records (a container, its keys read as any record's) and an upload ticket's key at the exact result path `UPLOAD_TICKETS` lists for its `kind: 'write'`: leave the link out";
const STORAGE_GUARD = "in a `storage` entry a literal is a guard: its parameter is `required` and no key above it ends in `?`, so every call sends it";
const STORAGE_DOWNLOAD = "a `storage` operation id ending in `.download` exactly when its `result` is `'bytes'`: a download hands the caller a file's bytes, and nothing else does";
const STORAGE_DELETE = "no `storage` operation that deletes (`kind: 'delete'` or `method: 'DELETE'`): a delete destroys someone's data";
const STORAGE_ACT_AS = "no `dropbox-api-select-user`, `dropbox-api-select-admin` or `as-user` header in a `storage` entry, in `http.headers` or as a `header` parameter: no request acts as another user or as an admin";
const ECOMMERCE_READS = "an `ecommerce` entry declares reads only: each operation's verb, its id after the last dot, a read's (`list`, `get` or `search`), no `kind: 'write'` or `'delete'`, a path operation's method `GET`, `HEAD`, or `POST` declared `kind: 'read'`, and a GraphQL operation declared `kind: 'read'` whose text begins with a query (`query` or `{`: never a mutation, a subscription or a fragment first)";
const ECOMMERCE_RESULT = "a `result` on every `ecommerce` operation, an object or a list with no `'unknown'` in it: without one, or with a part left unread, a buyer's data could reach the caller whole, and a file (a label, an invoice) carries an address";
const ECOMMERCE_CONTACT = "no `ecommerce` result key outside `customers.list` and `customers.get`, at any depth, whose words (`keyWords`: split on `_`, `-`, any other mark and a change of case or between letters and digits, lowercased, `?` dropped, a plural read as its singular) name a buyer's contact (`CONTACT_WORDS`, or `email` or `phonenumber` in the words joined: `buyeremail`), or a name or a place (`PERSON_PARTS`) in or below a key naming a person (`PERSON_WORDS`): a buyer's contact is declared on the customers reads alone";
const ECOMMERCE_NEVER = "no `ecommerce` result key, at any depth, whose words name a card, a PIN, a place or an access link or token (`NEVER_WORDS`, or in the words joined `cardnumber`, `ccnumber`, `accesstoken`, `refreshtoken`, `authtoken`, `apitoken` or `sessiontoken`, but a page's token: a key of `PAGING_WORDS` and `token` alone, a paging word in it or in the key above), that is exactly `hash`, or whose last word is a link (`LINK_WORDS`, or the words joined end `url` or `uri`), but a product's own page: in a products read (its id a products noun and its verb alone), a link whose other words are `PAGE_WORDS`, below keys of `CONTAINER_WORDS` alone, in a list's declared records (any list without them), a get's record or directly under `shop`";
const MARKETING_REFERRAL_READS = "on a `marketing` entry in the referral half (an operation naming one of `MARKETING.referral`), every operation a read as `ecommerce` decides one (`readOnly`), sent by GET or HEAD: a commission or a payout moves money, and a referral or conversion create can pay one";
const MARKETING_RESULT = "a `result` on every operation of a `marketing` entry in the links or referral half, as on every `ecommerce` operation: an object or a list with no `'unknown'` in it, so no partner's, customer's or link creator's data reaches the caller unread";
const MARKETING_PARTNER_CONTACT = "no result key on a `marketing` entry's referral nouns whose words name a contact as `ECOMMERCE_CONTACT` reads them, `MARKETING.contact` among them and a partner (`MARKETING.persons`) counting as a person, but on a partners noun's operations (each a GET or HEAD read by `MARKETING_REFERRAL_READS`) a partner's name and email; on a referred person's read (`MARKETING.referred`) the record's own `name` or `username` (below keys of `CONTAINER_WORDS` alone); and on every referral read, a partners read included, no name, place or contact word below a key naming a referred person (`MARKETING.referredKeys`): a partner's name and email sit on the partners reads alone, a partner's phone, address and date of birth nowhere, and a referred person's nothing";
const MARKETING_NEVER = "no result key on a `marketing` entry's links or referral nouns whose words (`keyWords`), or the last word of the key above with them, name a tax or VAT id or a W-8 or W-9 form, bank details, a payout's PayPal, Wise or payout email or its method, a token, a secret, a password or an API key, a sign-in address, a link's creator, a click's IP or user agent, a webhook address or a QR code's address (`MARKETING.never`, or a credential's joined form), but a page's token; and none on a referral noun naming an address or a picture (`namesLink`, or a last word of `MARKETING.personAddress`) whose key or a key above it says `MARKETING.personAddress`: a signed address, an avatar, a photo or a profile image, a partners read included";
const MARKETING_LINKS = "on a `marketing` entry in the links half (an operation naming one of `MARKETING.links`), every operation a read (`readOnly`) sent by GET or HEAD but at most one link create (a links noun's `create`, `kind: 'write'`, by POST, its whole path a collection's address by `LINK_CREATE_PATH`: plain words and whole path parameters, a plain word last, then at most one `/` and a query): a link's update or delete acts on everyone who holds it; and on its links nouns (`MARKETING.links`, and `linksShared` beside them) no result key naming an address (`namesLink`) whose key or a key above it says `MARKETING.hiddenAddress`, none whose words hold `MARKETING.linkContact` or an email (or a phone number joined), and no name or contact word (`CONTACT_WORDS`, `PERSON_PARTS`) in or below a key naming a person (`PERSON_WORDS`, `MARKETING.linkPersons`): a link's creator and a workspace's owner are people";
const runnable = {
  // The host the URL parser reads is then the host part every other rule reads.
  [WELL_FORMED_URLS]: (entry: Entry) => declaredUrls(entry).every(url => hostPart(url) !== undefined && keepsPath(url)),
  [BASE_SLASHES]: (entry: Entry) => ![entry.http.baseUrl, ...Object.values(entry.http.bases ?? {})].some(url => url.endsWith('//')),
  [BASE_SLASH_GRAPHQL]: (entry: Entry) => !entry.http.baseUrl.endsWith('/') || [...operations(entry), entry.identify?.request,
    entry.revoke !== undefined && 'request' in entry.revoke ? entry.revoke.request : undefined]
    .every(call => { const { graphql, path } = (call ?? { graphql: 'none' }) as { graphql?: string; path?: string }; return Boolean(graphql) || Boolean(path); }),
  [LITERAL_PORT]: (entry: Entry) => declaredUrls(entry).every(url => !/:\d+$/u.test(hostPart(url) ?? '') && (entry.fields ?? [])
    .every(field => field.default === undefined || hostPart(url) !== `https://{${field.name}}` || /^[A-Za-z0-9.-]+$/u.test(field.default))),
  [TODO_RULE]: (entry: Entry) => !stringsIn(entry).some(text => text.includes('TODO')),
  // A Basic or query send that names no secret would send a credential anyone could make.
  '`auth.send` basic, query or header `value`: name the secret ({token}, or a key entry\'s secret field)': (entry: Entry) => sentTemplates(entry).length === 0
    || sentTemplates(entry).flatMap(placeholders).some(name => name === 'token' || (entry.auth[0].kind === 'key' && name === secretField(entry))),
  "`auth.send` templates: name only the entry's fields and {token}": (entry: Entry) => sentTemplates(entry).flatMap(placeholders)
    .every(name => name === 'token' || (entry.fields ?? []).some(field => field.name === name)),
  // `{token}` is the secret in a token request and the obtained token in `send`: a field of that name would mean both,
  // and a plain one could never be sent.
  "no field named `token` (name it for what it is, such as `apiToken`): `{token}` is the credential": (entry: Entry) =>
    !(entry.fields ?? []).some(field => field.name === 'token'),
  // The secret field goes only to the token request: a call carries the token it gave. An OAuth 2 call carries its grant's.
  "a `token` or `oauth2` sign-in's `send`: name no secret field": (entry: Entry) => entry.auth[0].kind === 'key'
    || !sentTemplates(entry).flatMap(placeholders).some(name => name === secretField(entry)),
  // Every claim an entry makes is checked against the provider's own page.
  'a `docs` link to the provider\'s page, https': (entry: Entry) => entry.docs?.startsWith('https://') === true,
  // A connect screen and the providers page group entries by their first category.
  '`categories`: one or two unique values of the `Category` type in src/catalogue.ts, the first the main one': (entry: Entry) => entry.categories !== undefined
    && entry.categories.length >= 1 && entry.categories.length <= 2 && new Set(entry.categories).size === entry.categories.length,
  'a `docs` page on every operation, https': (entry: Entry) => operations(entry).every(op => op.docs?.startsWith('https://') === true),
  [RETRY_DEFAULT]: ({ http: { retry } }: Entry) => { const { defaultWaitMs, maxWaitMs } = retryPolicy(retry); return defaultWaitMs <= maxWaitMs; },
  [RETRY_ONLY_STATED]: ({ http: { retry } }: Entry) => retry?.onlyStated !== true || retry.defaultWaitMs === undefined,
  // A typed host is checked against a pattern before the token is read; a fixed one, or a value in the path, needs none.
  // `*` stays alone, and a name's last label holds a letter: a list or a name takes the plain fetch, never the address guard.
  [HOST_PATTERN]: (entry: Entry) => {
    const patterns = [entry.http.host ?? []].flat();
    return declaredUrls(entry).some(url => placeholders(hostPart(url) ?? '').length > 0)
      ? entry.http.host === '*' || (patterns.length > 0 && patterns.every(host => /^(\*\.)?([a-z0-9-]+\.)+[a-z0-9-]*[a-z][a-z0-9-]*$/u.test(host)))
      : entry.http.host === undefined;
  },
  // Any host is allowed only where the person types the whole host, which is then address-guarded.
  [ANY_HOST]: (entry: Entry) => entry.http.host !== '*'
    || (/^https:\/\/\{[^{}]+\}$/u.test(hostPart(entry.http.baseUrl) ?? '') && Object.keys(namedHosts(entry)).length === 0
      && !(entry.fields ?? []).some(field => field.choices !== undefined && placeholders(hostPart(entry.http.baseUrl) ?? '').includes(field.name))),
  // A URL is filled from plain values, never a secret; the body and Basic from either.
  // What the engine cannot fill is `template_missing` at the first sign-in.
  "a token request names only the entry's fields (and `{appKey}` in its body), a plain one in its `url`": (entry: Entry) => {
    const request = tokenRequest(entry);
    return request === undefined || (placeholders(request.url).every(name => [...plainFields(entry), ...pairedNames(entry)].includes(name))
      && tokenSent(request).every(name => (entry.fields ?? []).some(field => field.name === name)
        || (name === 'appKey' && Object.values(request.body).some(template => placeholders(template).includes(name)))));
  },
  // A request that sends no secret proves nothing.
  "a token request sends the secret field in its body or Basic": (entry: Entry) => {
    const request = tokenRequest(entry);
    return request === undefined || tokenSent(request).some(name => name === secretField(entry));
  },
  'a plain field (not secret) or a `save` key for every `http.baseUrl` placeholder': (entry: Entry) => placeholders(entry.http.baseUrl)
    .every(name => (entry.fields ?? []).some(field => field.name === name && field.secret !== true) || Object.hasOwn(entry.save ?? {}, name)),
  // A named base is used as written: a `{name}` in it would send the token to a host spelt with braces.
  '`http.bases` written out in full, with no placeholder (none is ever filled)': (entry: Entry) =>
    Object.values(entry.http.bases ?? {}).every(base => placeholders(base).length === 0),
  // A header is filled from what the connection keeps in plain view; a secret travels only through `send`.
  [HEADER_NAMES]: (entry: Entry) => headerReads(entry).every(name => ['clientId', 'appKey'].includes(name) || plainFields(entry).includes(name) || Object.hasOwn(entry.save ?? {}, name)),
  // The whole entry but its two places, as written: the table reads no getter.
  [APP_KEY]: (entry: Entry) => appKeyPlaced(entry) && !JSON.stringify({ ...entry, http: { ...entry.http, headers: {} },
    auth: entry.auth.map(auth => (auth.kind === 'token' ? { ...auth, request: { ...auth.request, body: {} } } : auth)) }).includes('{appKey}'),
  [CLIENT_ID]: (entry: Entry) => {
    if (entry.auth[0].kind !== 'oauth2') return true;
    const authorize = oauthUrls(entry)?.authorize;
    const signs = [authorize, entry.revoke !== undefined && 'client' in entry.revoke ? entry.revoke.client.url : undefined];
    const named = (template: string) => placeholders(template).filter(name => name === 'clientId').length;
    const whole = (url: string) => { const head = hostPart(url) ?? ''; const [path = '', ...after] = url.slice(head.length).split(/[?#]/u);
      return named(head) + named(after.join('')) === 0 && path.split('/').filter(segment => segment === '{clientId}').length === named(path)
        && (url !== authorize || placeholders(head).length === 0) && keepsPath(url); };
    return declaredUrls(entry).every(url => named(url) === 0 || (signs.includes(url) && whole(url)))
      && !(entry.fields ?? []).some(field => field.name === 'clientId') && !Object.hasOwn(entry.save ?? {}, 'clientId');
  },
  // The credential's place stays the credential's, and the request's own headers stay the engine's.
  [HEADER_PLACE]: (entry: Entry, whole: Entry = entry) => Object.entries(entry.http.headers ?? {}).every(([name, value]) => placeholders(value).length === 0
    || (name.toLowerCase() === 'authorization' && ['{appKey}', 'Bearer {appKey}'].includes(value))
    || !['authorization', 'proxy-authorization', 'cookie', 'host', 'content-type', 'content-length', 'transfer-encoding', 'connection', 'upgrade', 'expect',
      'keep-alive', 'te', 'trailer', 'proxy-connection', ...whole.auth.flatMap(auth => ('send' in auth && 'header' in auth.send ? [auth.send.header] : []))]
      .includes(name.toLowerCase())),
  [HEADER_SAVED_REVOKE]: (entry: Entry) => entry.revoke === undefined || 'url' in entry.revoke
    || !headerReads(entry).some(name => Object.hasOwn(entry.save ?? {}, name)),
  // Otherwise the call is refused, `base_unknown`, when it is made.
  "a call's or an operation's `base` one of `http.bases`": (entry: Entry) => [...calls(entry), ...operations(entry)].every(call => call?.base === undefined
    || Object.hasOwn(entry.http.bases ?? {}, call.base)),
  // A choice the engine would refuse fails here, not when a person picks it.
  "`fields[].choices` and `default` that fill every declared URL to a host `http.host` takes": (entry: Entry) => {
    const urls = declaredUrls(entry);
    const named = (entry.fields ?? []).filter(field => urls.some(url => fills(field, url)));
    // A saved value has no choices: a stand-in fills it.
    const saved = Object.keys(entry.save ?? {}).map((name): [string, string] => [name, 'x']);
    const first = (field: Field) => field.default ?? field.choices?.[0] ?? 'x';
    return named.every(field => [...field.choices ?? [], ...field.default === undefined ? [] : [field.default]].every(value => {
      const values = { ...Object.fromEntries([...saved, ...named.map((other): [string, string] => [other.name, first(other)])]), [field.name]: value };
      try {
        return urls.filter(url => fills(field, url)).every(url => filledBase(entry, values, url) !== '');
      } catch { return false; }
    }));
  },
  // The engine reads a path after the base: one without its `/` would run into the base's last segment (`url_path_relative`).
  "every request path (an operation's, identify's, a request revoke's) empty or starting with `/` or `?`": (entry: Entry) =>
    [...operations(entry), ...calls(entry)].every(call => !call || !('path' in call) || /^(?:$|[/?])/u.test(call.path ?? '')),
  // The engine reads the first field of a name: a second one's `choices` would be drawn and never checked.
  '`fields[].name` unique on each sign-in': (entry: Entry) => new Set((entry.fields ?? []).map(field => field.name)).size === (entry.fields ?? []).length,
  // A connect screen draws the choices; the default is what it shows first.
  '`fields[].choices` a non-empty list of unique values that holds the `default`': (entry: Entry) => (entry.fields ?? []).every(field =>
    field.choices === undefined || (field.choices.length > 0 && new Set(field.choices).size === field.choices.length
      && (field.default === undefined || field.choices.includes(field.default)))),
  // A header with no `value` already sends the bare token, and no `send` sends `authorization: Bearer {token}`: one way to say each.
  "`auth.send` header `value` other than a default: not '{token}' (leave `value` out), not `authorization: Bearer {token}` (leave `send` out)": (entry: Entry) => {
    const auth = entry.auth[0];
    return !('send' in auth) || !('header' in auth.send) || !(auth.send.value === '{token}'
      || (auth.send.header === 'authorization' && auth.send.value === 'Bearer {token}'));
  },
  // A secret is never shown or guessed.
  'no `default` or `choices` on a secret field': (entry: Entry) => (entry.fields ?? [])
    .every(field => field.secret !== true || (field.default === undefined && field.choices === undefined)),
  // The engine sends only that field as `{token}`.
  'at most one secret field in `fields`, exactly one on a key or token entry': (entry: Entry) => {
    const secrets = (entry.fields ?? []).filter(field => field.secret === true).length;
    return entry.auth[0].kind === 'oauth2' ? secrets <= 1 : secrets === 1;
  },
  // No silent GET to the base URL.
  "an `identify.request` whenever a value reads identify's answer": (entry: Entry) => entry.identify?.request !== undefined
    || lookupNames(entry).every(name => ['tokenAnswer.', 'connection.', 'callback.'].some(root => name.startsWith(root))),
  // The engine withholds these keys; an entry naming one would read nothing where it meant the token.
  'no `identify` or `save` value that reads a token from `tokenAnswer.*`, its own or one nested (never returned: read another key)': (entry: Entry) => {
    const auth = entry.auth[0];
    const own = auth.kind === 'token' ? [(auth.request.token ?? 'access_token').split('.')[0]] : ['access_token', 'refresh_token'];
    const nested = ['access_token', 'refresh_token', 'id_token'];
    return reads(entry, 'tokenAnswer.').every(name => !own.includes(name.split('.')[1]) && !nested.includes(name.split('.').at(-1) ?? ''));
  },
  // A key has no token answer: the engine skips such a path in a list and reads the next (HubSpot's `hub_id`, then
  // `portalId`), which is worth writing only when another sign-in of the whole entry has a token answer.
  'no `tokenAnswer.*` on a key entry, except in an `id` or `name` list ending on a path of identify\'s requested answer, beside an OAuth 2 or token sign-in':
  (entry: Entry, whole: Entry = entry) => {
    // A literal path: inside a list, `{id}` is read as a path, never filled.
    const answered = (path = '') => /^[^{]+$/.test(path) && !path.startsWith('tokenAnswer.') && !path.startsWith('connection.');
    const answering = whole.auth.some(auth => auth.kind !== 'key') && entry.identify?.request !== undefined;
    const strict = (value: Value | undefined) => (answering && value !== undefined && typeof value !== 'string'
      && answered(value.at(-1)) ? [] : [value]);
    const values = [...strict(entry.identify?.id), ...strict(entry.identify?.name), ...Object.values(entry.save ?? {})];
    return entry.auth[0].kind !== 'key' || values.every(value => value === undefined
      || lookupNames({ identify: { id: value } }).every(name => !name.startsWith('tokenAnswer.')));
  },
  // A token entry asks no scopes and gives no OAuth grant to revoke.
  'no `scopes` or RFC 7009 `revoke` on a key or token entry': (entry: Entry) => entry.auth[0].kind === 'oauth2'
    || (entry.scopes === undefined && !(entry.revoke !== undefined && 'url' in entry.revoke)),
  // RFC 7009 §2.1: revoking a refresh token SHOULD end the grant's access tokens, an access token only MAY end its
  // refresh token. One kind alone stands where the provider's page names it, quoted in the entry's comment. A `client`
  // revoke's list is read as an RFC 7009 revoke's is, so it is held to the same order.
  [TOKEN_LIST]: (entry: Entry) => {
    const token = entry.revoke === undefined ? undefined : 'url' in entry.revoke ? entry.revoke.token : 'client' in entry.revoke ? entry.revoke.client.token : undefined;
    return token === undefined || typeof token === 'string' || ['refresh,access', 'refresh', 'access'].includes(token.join());
  },
  // A grant that asks `offline_access` (`offline` on Pydio's kind of server) holds a refresh token: RFC 7009 §2.1 revokes it first.
  "an RFC 7009 `revoke`'s `token` naming `refresh` where the entry asks `offline_access` or `offline`": (entry: Entry) =>
    entry.revoke === undefined || !('url' in entry.revoke) || entry.revoke.token.includes('refresh')
    || !(entry.scopes?.default ?? []).some(scope => scope === 'offline_access' || scope === 'offline'),
  '`scopes` on an oauth2 entry': (entry: Entry) => entry.auth[0].kind !== 'oauth2' || entry.scopes !== undefined,
  'an `operations[].paging` name declared in `paging`': (entry: Entry) =>
    operations(entry).every(op => op.paging === undefined || Object.hasOwn(entry.paging ?? {}, op.paging)),
  "a required `in: 'path'` parameter for every {name} in an operation's `path`": (entry: Entry) => operations(entry).every(op =>
    !('path' in op) || placeholders(op.path).every(name => op.params?.[name]?.in === 'path' && op.params[name].required === true)),
  // The rule `client()` applies: `pages` and `pages.markdown` would be one property of the client, `a..b` none, and
  // `json` or `then` would hide one of the client's own.
  '`operations` ids a client can hold (no empty segment, no dotted prefix of another, not json, request, paginate or then)': (entry: Entry) => clashing(Object.keys(entry.operations ?? {})) === undefined,
  // A parameter with no place in the request would be left off it silently.
  [PLACED]: (entry: Entry, whole: Entry = entry) => operations(entry).every(op =>
    Object.entries(op.params ?? {}).every(([name, param]) => placed(whole, op, name, param))),
  // The rule `client()` applies to an operation (`json_unplaced`): a GET carries no body, and one body at most.
  [JSON_PLACED]: (entry: Entry) => [...operations(entry), ...calls(entry)].every(call => !call || jsonPlaced(call)),
  // The rule `client()` applies (`bytes_unplaced`): a download is a Response, never parsed, paged or nested.
  [BYTES_PLACED]: (entry: Entry) => operations(entry).every(bytesPlaced),
  // The rule `client()` applies (`link_unplaced`): a link is read only from a download's JSON answer, then fetched bare.
  [LINK_PLACED]: (entry: Entry) => operations(entry).every(op => linkPlaced(op, entry.http.xml)),
  // The rule `client()` applies (`multipart_unplaced`); a part's name is written into its header as it is.
  [MULTIPART_PLACED]: (entry: Entry) => operations(entry).every(op => multipartPlaced(op) && (op.multipart === undefined
    || Object.entries(op.params ?? {}).every(([name, param]) => param.in !== 'form' || headerName.safeParse(name.toLowerCase()).success))),
  // The client checks an argument against its enum as a string.
  '`params[].enum` only on a `type: \'string\'` parameter': (entry: Entry) => params(entry).every(param => param.enum === undefined || param.type === 'string'),
  // A path segment, a query value and a form value are one string each: never null, a list or an object.
  'only a scalar, non-`nullable` parameter `in` a path, a query or a form (a multipart part may also be an object or a list)': (entry: Entry) => operations(entry).every(op => Object.values(op.params ?? {})
    .every(param => !['path', 'query', 'form'].includes(param.in) || (param.nullable === undefined && (typeof param.type !== 'object' || (param.in === 'form' && op.multipart === true))))),
  // The rule `client()` applies to each path, and a group worth the name: a required parameter is given anyway.
  '`anyOf`: two or more sets of one or more paths, each to a declared argument (a parameter, or a key of its object `type`), none a `required` parameter': (entry: Entry) =>
    operations(entry).every(op => op.anyOf === undefined || (op.anyOf.length > 1 && op.anyOf.every(set => set.length > 0
      && set.every(path => argumentShape(op, path) !== undefined && op.params?.[path]?.required !== true)))),
  // A misspelt type name would be a literal the caller must repeat: `'strng'` fits only `'strng'`.
  [NEAR_TYPE_NAME]: (entry: Entry) => params(entry).flatMap(param => stringLiterals(param.type)).every(literal => ['string', 'integer', 'number',
    'boolean', 'unknown', 'bytes'].every(name => literal.toLowerCase() !== name && !oneEdit(literal.toLowerCase(), name))),
  // A literal fixes one value; `nullable` would let a call send `null` as a second.
  [NULLABLE_LITERAL]: (entry: Entry) => params(entry).every(param => param.nullable === undefined || !isLiteral(param.type)),
  // The derived fake tells GraphQL operations apart by their query alone: a second one of the same text never answers.
  [ONE_QUERY_TEXT]: (entry: Entry) => { const texts = operations(entry).flatMap(op => ('graphql' in op ? [op.graphql] : []));
    return new Set(texts).size === texts.length; },
  [RESULT_LITERAL]: (entry: Entry) => operations(entry).every(op => op.result === undefined || !literalIn(op.result)),
  // A paged operation yields its records: a 404 is no record to answer null for.
  '`notFound` only on an operation with no `paging`': (entry: Entry) => operations(entry).every(op => op.paging === undefined || op.notFound === undefined),
  [APP_FIELD]: (entry: Entry) => appPlaced(entry),
  [OPTIONAL_PLAIN]: (entry: Entry) => (entry.fields ?? []).every(field => !field.optional || !field.secret),
  [OPTIONAL_ALONE]: (entry: Entry) => (entry.fields ?? []).every(field => !field.optional || (field.default === undefined && field.choices === undefined)),
  [OPTIONAL_HEADER]: (entry: Entry) => {
    const elsewhere = [...stringsIn({ ...entry, http: { ...entry.http, headers: {} } }).flatMap(placeholders),
      ...reads(entry, 'connection.').map(name => name.slice('connection.'.length))];
    return optionals(entry).every(name => !elsewhere.includes(name));
  },
  [OPTIONAL_WHOLE]: (entry: Entry) => Object.values(entry.http.headers ?? {})
    .every(template => optionalIn(entry, template) !== undefined || !placeholders(template).some(name => optionals(entry).includes(name))),
  // An empty 204 is read as nothing only where the engine would retry the call and a result says what something is.
  [NO_CONTENT_READ]: (entry: Entry) => operations(entry).every(op => op.noContent === undefined || isRead(op)),
  [NO_CONTENT_RESULT]: (entry: Entry) => operations(entry).every(op => op.noContent === undefined || (op.result !== undefined && op.result !== 'bytes')),
  // A saved value would replace the field the person entered, which `Connected` types as a string.
  "`save` keys apart from the fields' names": (entry: Entry) =>
    Object.keys(entry.save ?? {}).every(name => !(entry.fields ?? []).some(field => field.name === name)),
  // A part's value is the signature alone (Stripe's `v1=<hex>`): a prefix would never be compared.
  "no `webhook.prefix` beside `webhook.part`": (entry: Entry) => {
    const webhook = hmac(entry);
    return webhook?.part === undefined || webhook.prefix === undefined;
  },
  // The pieces are split on `between`, so a name holding it would never be one piece.
  "no `webhook.between` character in a `webhook.part` or `webhook.timestamp.part` name": (entry: Entry) => {
    const webhook = hmac(entry);
    const stamp = webhook?.timestamp;
    return [webhook?.part, stamp !== undefined && 'part' in stamp ? stamp.part : undefined].every(name => !name?.includes(webhook?.between ?? ','));
  },
  // The timestamp is read from the same header's pieces, which only `part` splits.
  "a `webhook.timestamp.part` only beside `webhook.part`": (entry: Entry) => {
    const webhook = hmac(entry);
    return webhook?.timestamp === undefined || !('part' in webhook.timestamp) || webhook.part !== undefined;
  },
  // Without a timestamp, `{timestamp}` signs an empty string and no tolerance is checked; a tolerance on a timestamp
  // that is not signed lets a replay pass with a fresh one.
  '`{timestamp}` in `webhook.signed` exactly when a `webhook.timestamp` is read from a header or a part': (entry: Entry) => {
    const webhook = signing(entry);
    return (webhook?.timestamp !== undefined && !('path' in webhook.timestamp)) === placeholders(webhook?.signed ?? '').includes('timestamp');
  },
  // A part of the request with only digits between it and an unchecked timestamp could trade digits with it (the body
  // directly after the timestamp is held to a first byte that is no digit instead, but an empty body puts what follows
  // it there too).
  [BODY_THEN_UNCHECKED]: (entry: Entry) => {
    const webhook = hmac(entry);
    return !(webhook?.timestamp !== undefined && 'unchecked' in webhook.timestamp
      && /\{(?:body|url|method)\}\d*\{timestamp\}|\{timestamp\}(?:\d*\{(?:url|method)\}|\d+\{body\}|\{body\}\d*\{(?:url|method)\})/u.test(webhook.signed ?? ''));
  },
  // Parts of the request on both sides of a timestamp, checked or not, could hold the literals between.
  [ONE_SIDE]: (entry: Entry) => !/\{(?:body|url|method)\}.*\{timestamp\}.*\{(?:body|url|method)\}/su.test(signing(entry)?.signed ?? ''),
  // A signature that does not cover the body lets a forged body through.
  '`{body}` in `webhook.signed` (left out, `signed` is the body)': (entry: Entry) => placeholders(signing(entry)?.signed ?? '{body}').includes('body'),
  // A timestamp read from the signature's own header or piece is the signature, not a time.
  "a `webhook.timestamp` read apart from the signature (another `part`, another header)": (entry: Entry) => {
    const webhook = signing(entry);
    const stamp = webhook?.timestamp;
    if (webhook === undefined || stamp === undefined) return true;
    return 'part' in stamp ? webhook.kind !== 'hmac' || stamp.part !== webhook.part : stamp.header !== webhook.header;
  },
  // A challenge has no answer status and no provider code; a body value counts only where the body says it is one.
  "a `webhook.challenge.when` with no `status` or `detail`, reading a body `path` when `echo` is one (a query or a header may leave `when` out)": (entry: Entry) => {
    const challenge = entry.webhook?.challenge;
    if (challenge === undefined) return true;
    const { when, echo } = challenge;
    return when === undefined ? typeof echo !== 'string'
      : when.status === undefined && when.detail === undefined && (typeof echo !== 'string' || when.path !== undefined);
  },
  // The echoed value is the body's top-level key of that name.
  'a `webhook.challenge.echo` with no `.` (a top-level key of the body)': (entry: Entry) => {
    const echo = entry.webhook?.challenge?.echo;
    return typeof echo !== 'string' || !echo.includes('.');
  },
  // `standard` signs its id header, and `basic` and `token` sign nothing, so there a header is no weaker than the body.
  [DELIVERY_SIGNED]: (entry: Entry) => {
    const webhook = entry.webhook;
    return webhook === undefined || !['hmac', 'ed25519', 'publicKey'].includes(webhook.kind) || webhook.deliveryId === undefined || 'body' in webhook.deliveryId;
  },
  // The key id only chooses among the provider's keys: read from the signature's or the timestamp's header, it would be one.
  [KEY_ID_APART]: (entry: Entry) => {
    const webhook = entry.webhook;
    if (webhook?.kind !== 'publicKey' || webhook.keyId === undefined) return true;
    return webhook.keyId !== webhook.header && (webhook.timestamp === undefined || !('header' in webhook.timestamp) || webhook.keyId !== webhook.timestamp.header);
  },
  // A value read from the signature's or the timestamp's own header would echo the signature, or a time.
  "a `webhook.challenge.echo` header apart from the webhook's signature and timestamp headers": (entry: Entry) => {
    const webhook = entry.webhook;
    const echo = webhook?.challenge?.echo;
    if (webhook === undefined || echo === undefined || typeof echo === 'string' || !('header' in echo)) return true;
    const stamp = 'timestamp' in webhook ? webhook.timestamp : undefined;
    const own = webhook.kind === 'standard' ? ['webhook-signature', 'webhook-timestamp', 'svix-signature', 'svix-timestamp']
      : [webhook.kind === 'basic' ? 'authorization' : webhook.header, stamp !== undefined && 'header' in stamp ? stamp.header : undefined];
    return !own.includes(echo.header);
  },
  // Otherwise the records are typed `unknown`.
  "an `operations[].records` path to a list in the operation's `result`": (entry: Entry) => operations(entry).every(op =>
    op.records === undefined || op.result === undefined || Array.isArray(shapeAt(op.result, op.records))),
  // OAuth 2's connect reads every plain field: one only the key reads would be asked for and never used.
  [OAUTH_READS]: (entry: Entry) => entry.auth[0].kind !== 'oauth2'
    || plainFields(entry).every(name => [...oauthUrlList(entry).flatMap(placeholders), ...plainReads(entry)].includes(name)),
  // What the engine cannot fill is `template_missing` at the start.
  [OAUTH_PLAIN_URLS]: (entry: Entry) => Object.entries(oauthUrls(entry) ?? {}).every(([which, url]) => placeholders(url)
    .every(name => [...plainFields(entry), ...pairedNames(entry)].includes(name) || (which === 'refresh' && Object.hasOwn(namedHosts(entry), name)) || (which === 'authorize' && name === 'clientId'))),
  // The rule the engine runs before every OAuth 2 request and every call on a named base.
  [HOST_SPLIT]: (entry: Entry) => !hostSplit(entry),
  [REPEAT_SCOPE]: (entry: Entry) => entry.auth[0].kind !== 'oauth2' || !entry.auth[0].repeat?.includes('scope')
    || ((entry.scopes?.default.length ?? 0) > 0 && entry.scopes?.requireGranted === true),
  // The client's secret and the grant's token travel only where the page puts them: never in a URL, never twice.
  [CLIENT_REVOKE]: (entry: Entry) => {
    const signed = entry.revoke !== undefined && 'client' in entry.revoke ? entry.revoke.client : undefined;
    if (signed === undefined) return true;
    const [auth] = entry.auth;
    const inBody = Object.values(signed.body).flatMap(placeholders);
    const named = [...inBody, ...(signed.basic ?? []).flatMap(placeholders), ...placeholders(signed.url)];
    const secrets = [...inBody, ...(signed.basic ?? []).flatMap(placeholders), ...signed.clientAuth === 'basic' ? ['clientSecret'] : []]
      .filter(name => name === 'clientSecret').length;
    return auth.kind === 'oauth2' && inBody.includes('token') && named.every(name => ['token', 'clientId', 'clientSecret', ...plainFields(entry)].includes(name))
      && !placeholders(signed.url).some(name => name === 'token' || name === 'clientSecret') && !placeholders(hostPart(signed.url) ?? '').includes('clientId')
      && secrets <= 1 && !(auth.clientAuth === 'none' && secrets > 0) && !(signed.basic !== undefined && signed.clientAuth !== undefined);
  },
  [SIGV4_ACCESS_KEY]: (entry: Entry) => { const signed = sigv4Of(entry); return signed === undefined || onePlain(entry, signed.accessKey); },
  [SIGV4_REGION]: (entry: Entry) => { const signed = sigv4Of(entry); return signed === undefined || /^[a-z0-9-]{1,64}$/u.test(signed.region) || onePlain(entry, signed.region); },
  [SIGV4_SIGNED]: (entry: Entry) => {
    if (sigv4Of(entry) === undefined) return true;
    const amz = (name: string) => name.toLowerCase().startsWith('x-amz-');
    const queried = [...operations(entry), ...calls(entry)].flatMap(call => (call === undefined ? [] : [...Object.keys(('query' in call ? call.query : undefined) ?? {}),
      ...'path' in call ? new URL(`https://a.test${call.path}`).searchParams.keys() : []]))
      .concat(Object.values(entry.paging ?? {}).flatMap(shape => ('send' in shape && 'query' in shape.send ? [shape.send.query] : [])));
    return Object.keys(entry.http.headers ?? {}).every(name => !['authorization', 'host'].includes(name) && !amz(name)) && !queried.some(amz)
      && operations(entry).every(op => Object.entries(op.params ?? {}).every(([name, param]) => !['header', 'query'].includes(param.in) || !amz(name)));
  },
  [SIGV4_XML]: (entry: Entry) => sigv4Of(entry) === undefined || entry.http.xml === true,
  [SIGV4_BYTES]: (entry: Entry) => sigv4Of(entry) === undefined || operations(entry).every(op => op.multipart !== true
    && Object.values(op.params ?? {}).every(param => !typeNames(param.type).includes('bytes'))),
  [XML_TEXT]: (entry: Entry) => entry.http.xml !== true || operations(entry).every(op => op.result === undefined || op.result === 'bytes' || ('method' in op && op.method === 'HEAD')
    || (typeof op.result === 'object' && !Array.isArray(op.result) && Object.keys(op.result).length === 1 && !typeNames(op.result).includes('number'))),
  [HEAD_PLACED]: (entry: Entry) => operations(entry).every(headPlaced),
  [XML_LEAVES]: (entry: Entry) => {
    if (entry.http.xml !== true) return true;
    // An OAuth 2 sign-in's `failed` reads its token answer, which is JSON; a webhook's delivery is no answer.
    const parts = [entry, ...entry.auth.slice(1)];
    const whens = [...parts.flatMap(part => part.identify?.rejectWhen ?? []), ...entry.errors?.failed ? [entry.errors.failed] : [],
      ...(entry.errors?.rules ?? []).map(rule => rule.when), ...entry.http.retry?.unless ?? [], ...entry.http.rateLimit?.when ?? []];
    const waits = [entry.http.retry?.wait, ...(entry.http.rateLimit?.when ?? []).map(rule => rule.wait)];
    const paths = [...whens.map(when => when.path), ...waits.map(wait => (wait !== undefined && 'path' in wait ? wait.path : undefined)), entry.errors?.detail,
      ...parts.flatMap(part => [part.identify?.id, part.identify?.name, ...Object.values(part.save ?? {})]),
      ...Object.values(entry.paging ?? {}).map(shape => ('next' in shape ? shape.next : undefined)), ...operations(entry).map(op => op.records)].flat();
    return whens.every(when => when.equals === undefined || typeof when.equals === 'string')
      && !paths.some(path => path !== undefined && /(?:^|[.{])\d+(?:[.}]|$)/u.test(path));
  },
  [XML_PAGING]: (entry: Entry) => entry.http.xml !== true || Object.values(entry.paging ?? {}).every(shape => ['cursor', 'nextUrl', 'linkHeader'].includes(shape.kind)
    && !Object.hasOwn(shape, 'more')),
  [ONE_CHOSEN_HOST]: (entry: Entry) => new Set(declaredUrls(entry).map(url => hostPart(url) ?? '')
    .flatMap(host => (entry.fields ?? []).filter(field => field.choices !== undefined && fills(field, host)))).size <= 1,
  [PAIRED_HOSTS]: (entry: Entry) => (entry.fields ?? []).every(field => field.hosts === undefined || (field.choices !== undefined && field.secret !== true
    && field.optional !== true && entry.http.host !== '*' && Object.entries(field.hosts).every(([name, record]) =>
      JSON.stringify(Object.keys(record).sort()) === JSON.stringify([...field.choices ?? []].sort())
      && Object.values(record).every(host => /^([a-z0-9-]+\.)+[a-z0-9-]*[a-z][a-z0-9-]*$/u.test(host))
      && ![...(entry.fields ?? []).map(other => other.name), ...Object.keys(entry.save ?? {}), 'clientId', 'clientSecret', 'appKey', 'token'].includes(name)
      // Every `{name}` is a URL's whole host: right after a string's `https://`, and then its end or a `/`.
      && /^\w+$/u.test(name) && !new RegExp(`(?<!"https://)\\{${name}\\}|\\{${name}\\}(?![/"])`, 'u').test(JSON.stringify(entry))))),
  // The callback is the person's browser: what it carries is plain data, proven by identify before it is kept.
  // The base is filled to check the value before the exchange, so it names nothing the token answer or identify gives.
  [CALLBACK_VALUE]: (entry: Entry, whole: Entry = entry) => callbackRefused(whole) === undefined && callbackRefused(entry) === undefined
    && reads(entry, 'callback.').every(name => callbackNames(entry).includes(name.slice('callback.'.length)))
    && (callbackNames(entry).length === 0 || placeholders(entry.http.baseUrl).every(name => plainFields(entry).includes(name) || callbackNames(entry).includes(name))),
  // A header is no path segment: a value the person can edit there would reach every request as they wrote it.
  [CALLBACK_HEADER]: (entry: Entry) => Object.values(entry.http.headers ?? {}).every(template => !placeholders(template).some(name => callbackDerived(entry).has(name))),
  // The walk stops on the shape's list; records read elsewhere would end the list after its first page, silently.
  "an operation on a `page`, `offset` or `last` shape whose `records` is the shape's `list` (both left out for a list at the answer's top level)": (entry: Entry) =>
    operations(entry).every(op => { const shape = op.paging === undefined ? undefined : entry.paging?.[op.paging];
      return shape === undefined || pagedRecords(op, shape); }),
  // Where an empty list ends the walk, a page that leaves the optional list out is malformed without a count: the walk
  // would fail at its last page.
  [OPTIONAL_RECORDS]: (entry: Entry) =>
    operations(entry).every(op => { const shape = op.paging === undefined ? undefined : entry.paging?.[op.paging];
      return !(shape?.kind === 'page' || shape?.kind === 'offset' || shape?.kind === 'last') || (shape.kind !== 'last' && shape.total !== undefined)
        || optionalRecords(op) === undefined; }),
  [LINK_CURSOR_PLACED]: (entry: Entry) => Object.values(entry.paging ?? {}).every(linkCursorPlaced),
  // A GraphQL request has room only in its variables, and a path request has none there.
  [SINCE_PLACED]: (entry: Entry) => operations(entry).every(op => !sinceRefused(op, op.paging === undefined ? undefined : entry.paging?.[op.paging])),
  [PAGING_PLACED]: (entry: Entry) => operations(entry).every(op => {
    const shape = op.paging === undefined ? undefined : entry.paging?.[op.paging];
    return shape === undefined || pagingPlaced(op, shape);
  }),
  // A later page leaves a first-page parameter out: it needs a later page, a place it can be left out of, and a next value
  // the walk writes (a next link carries its own query).
  [FIRST_PAGE_PAGED]: (entry: Entry) => operations(entry).every(op => op.paging !== undefined || !firstPaged(op)),
  [FIRST_PAGE_PLACE]: (entry: Entry) => operations(entry).every(op => Object.entries(op.params ?? {}).every(([name, param]) => !param.firstPage || (['query', 'body'].includes(param.in) && !('path' in op && new URL(`https://a.test${op.path}`).searchParams.has(name))))),
  [FIRST_PAGE_SEND]: (entry: Entry) => operations(entry).every(op => !firstPaged(op) || op.paging === undefined || firstPagePlaced(entry, op, { in: 'query', type: 'string', firstPage: true })),
  // The walk sets that parameter itself on every page after the first.
  "no `operations[].params` entry in the place its paging shape's `send` writes (the walk sends it), and no `form` one beside a `send.body`": (entry: Entry) => operations(entry).every(op => {
    const shape = op.paging === undefined ? undefined : entry.paging?.[op.paging];
    return shape === undefined || pagedParam(op, shape) === undefined;
  }),
  // A storage answer holds names, ids, paths, sizes, times, hashes and content types, never a file's content or a link to
  // it. The walker keeps only what a result declares, so every answer is declared and no part of one passes unread.
  [STORAGE_RESULT]: (entry: Entry) => !stores(entry) || operations(entry).every(op => op.result !== undefined),
  [STORAGE_UNKNOWN]: (entry: Entry) => !stores(entry) || !operations(entry).some(op => op.result !== undefined && holdsUnknown(op.result)),
  [STORAGE_LINK]: (entry: Entry) => !stores(entry) || contentLinks(entry).length === 0,
  // A write that never overwrites and stays private says so on every call: a guard the caller could leave out is none.
  [STORAGE_GUARD]: (entry: Entry) => !stores(entry) || params(entry).every(param => !literalIn(param.type) || (param.required === true && guarded(param.type))),
  [STORAGE_DOWNLOAD]: (entry: Entry) => !stores(entry) || Object.entries(entry.operations ?? {}).every(([id, op]) => id.endsWith('.download') === (op.result === 'bytes')),
  [STORAGE_DELETE]: (entry: Entry) => !stores(entry) || !operations(entry).some(op => op.kind === 'delete' || ('method' in op && op.method === 'DELETE')),
  [STORAGE_ACT_AS]: (entry: Entry) => !stores(entry) || ![...Object.keys(entry.http.headers ?? {}), ...operations(entry)
    .flatMap(op => Object.entries(op.params ?? {}).filter(([, param]) => param.in === 'header').map(([name]) => name))]
    .some(name => ACT_AS.includes(name.toLowerCase())),
  // A shop's reads alone: nearly every write here moves money or goods, tells a buyer something, or needs a scope that can
  // also publish, reprice or delete. Each answer is declared whole, a buyer's contact on the customers reads alone.
  [ECOMMERCE_READS]: (entry: Entry) => !sells(entry) || Object.entries(entry.operations ?? {}).every(([id, op]) => readOnly(id, op)),
  [ECOMMERCE_RESULT]: (entry: Entry) => !sells(entry) || structured(entry),
  [ECOMMERCE_CONTACT]: (entry: Entry) => !sells(entry) || contactKeys(entry).length === 0,
  [ECOMMERCE_NEVER]: (entry: Entry) => !sells(entry) || neverKeys(entry).length === 0,
  // A link shortener reads and creates links; a referral program is read. Neither half answers a payout's details or a token.
  [MARKETING_REFERRAL_READS]: (entry: Entry) => !halfEntry(entry, MARKETING.referral) || Object.entries(entry.operations ?? {}).every(([id, op]) => getRead(id, op)),
  [MARKETING_RESULT]: (entry: Entry) => !(halfEntry(entry, MARKETING.links) || halfEntry(entry, MARKETING.referral)) || structured(entry),
  [MARKETING_PARTNER_CONTACT]: (entry: Entry) => partnerContactKeys(entry).length === 0,
  [MARKETING_NEVER]: (entry: Entry) => marketingNeverKeys(entry).length === 0,
  [MARKETING_LINKS]: (entry: Entry) => { const writes = Object.entries(entry.operations ?? {}).filter(([id, op]) => !getRead(id, op));
    return (!halfEntry(entry, MARKETING.links) || (writes.length <= 1 && writes.every(([id, op]) => MARKETING.links.includes(nounOf(id)) && id.endsWith('.create')
      && op.kind === 'write' && 'method' in op && op.method === 'POST' && LINK_CREATE_PATH.test(op.path)))) && hiddenAddressKeys(entry).length === 0 && linkContactKeys(entry).length === 0; },
};
type Rule = keyof typeof runnable;

/** An entry as each of its sign-ins: an entry with one sign-in as it is, one with several narrowed to each. */
const signIns = (entry: Entry): [kind: string, one: Entry][] => entry.auth.map(({ kind }) =>
  [kind, entry.auth.length > 1 ? signInWith(entry, kind) : entry]);
/** The rules an entry breaks, each with the sign-in it breaks them in. */
const broken = (entry: Entry) => signIns(entry).flatMap(([kind, one]) =>
  (Object.keys(runnable) as Rule[]).filter(rule => !runnable[rule](one, entry)).map(rule => `${rule} (${kind})`));

describe.each(entries)('%s', (id, entry) => {
  test('matches the entry types', () => { expect(entrySchema.safeParse(entry).error).toBeUndefined(); });
  test('holds no function', () => { expect(functionsIn(entry)).toEqual([]); });
  test('prints to JSON as it is', () => { expect(JSON.parse(JSON.stringify(entry))).toEqual(entry); });
  // Each sign-in is an entry of its own once an app picks it: every rule and the derived fake run on each, named by its
  // kind when there are several.
  for (const [kind, one] of signIns(entry)) {
    const named = entry.auth.length > 1 ? ` (${kind})` : '';
    test.each(Object.keys(runnable) as Rule[])(`declares %s${named}`, rule => { expect(runnable[rule](one, entry)).toBe(true); });
    // Every sign-in that sends identify, and every token sign-in, signs in on the fake derived from it: no recording needed.
    if (one.identify?.request !== undefined || one.auth[0].kind === 'token') {
      test.each(['good', 'bad'] as const)(`signs in on its derived fake with a %s key${named}`, async key => {
        const { fetch } = fakeFetch(fakeProvider(one, { key: GOOD_KEY, values: kitValues(one) }));
        const signedIn = signIn(one, key === 'good' ? GOOD_KEY : BAD_KEY, fetch);
        if (key === 'bad') await expect(signedIn).rejects.toMatchObject({ code: 'rejected' });
        else expect((await signedIn).account === null).toBe(one.identify?.id === undefined);
      });
    }
    // Every OAuth 2 sign-in connects on its derived fake (the kit's client, the code its authorize URL gives and the
    // verifier), keeps the grant and each `save` value the fake answered, then refreshes, and revokes where the entry
    // declares a revoke.
    if (one.auth[0].kind === 'oauth2') {
      test.each(['good', 'bad'] as const)(`connects on its derived fake with a %s code${named}`, async code => {
        const { fetch, calls } = fakeFetch(fakeProvider(one, { key: GOOD_KEY, values: kitValues(one) }));
        const client = { clientId: 'kit-client', clientSecret: 'kit-secret' };
        const redirectUri = 'https://app.example.test/callback';
        const start = await startConnect(one, { clientId: 'kit-client', redirectUri, state: 'kit-state', values: kitValues(one) });
        if (start.kind !== 'redirect') throw new Error('an OAuth 2 sign-in starts with a redirect');
        // The person's consent: the authorize URL sends the browser back with the code it binds to the verifier.
        const back = new URL((await fetch(start.url, { redirect: 'manual' })).headers.get('location') ?? '');
        expect([`${back.origin}${back.pathname}`, back.searchParams.get('state')]).toEqual([redirectUri, 'kit-state']);
        const connected = finishConnect(one, { client, code: code === 'good' ? back.searchParams.get('code') ?? '' : 'kit-bad-code',
          redirectUri, codeVerifier: start.codeVerifier, values: start.values, callback: back.searchParams, fetch, onRevokeFailed: error => { throw error; } });
        // A refused code connects nothing: no grant existed, so it is `rejected`, never a revoked grant.
        if (code === 'bad') return expect(connected).rejects.toEqual(new ProviderHttpError('rejected', 400, 'invalid_grant'));
        const { secret, values, account } = await connected;
        expect(account === null).toBe(one.identify?.id === undefined);
        const grant = { accessToken: GOOD_KEY, refreshToken: 'kit-refresh' };
        expect(secret).toMatchObject(grant);
        // A token answer's value is the kit's for a named host, else `kit-<path>`; a value read from identify's answer is the kit's.
        expect(values).toMatchObject(Object.fromEntries(Object.entries(one.save ?? {}).map(([name, read]) => [name,
          typeof read === 'string' && read.startsWith('tokenAnswer.') ? kitValues(one)[name] ?? `kit-${read.slice('tokenAnswer.'.length)}` : expect.anything()])));
        await expect(refreshGrant(one, client, 'kit-refresh', { fetch, values, redirectUri })).resolves.toMatchObject(grant);
        const { revoke } = one;
        if (revoke === undefined) return;
        const before = calls.length;
        await expect(revokeGrant(one, { ...grant, client, values, fetch })).resolves.toBeUndefined();
        // One request reached the revoke, with the token `revoke.token` selects, or a request revoke's credential.
        const sent = calls.slice(before);
        if ('url' in revoke) {
          expect(sent.map(call => call.url)).toEqual([new URL(filledBase(one, values, revoke.url)).href]);
          const body = sent[0]?.body ?? '';
          const json = one.auth[0].kind === 'oauth2' && one.auth[0].json === true;
          expect(new URLSearchParams(json ? JSON.parse(body) as Record<string, string> : body).get('token'))
            .toBe(revoke.token[0] === 'refresh' ? grant.refreshToken : grant.accessToken);
        } else if ('client' in revoke) {
          // A client revoke carries the grant's token its `token` names (of a list, the first: the grant holds both), and
          // the client's credentials as declared.
          expect(sent.map(call => [call.method, call.url])).toEqual([[revoke.client.method ?? 'POST',
            new URL(filledBase(one, { ...values, clientId: client.clientId }, revoke.client.url)).href]]);
          expect(sent[0]?.body).toContain([revoke.client.token].flat()[0] === 'refresh' ? grant.refreshToken : grant.accessToken);
        } else {
          const base = filledBase(one, values, callBase(one, revoke.request).baseUrl).replace(/\/+$/u, '');
          expect(sent.map(call => call.url)).toEqual([`${base}${revoke.request.path ?? ''}`]);
          const [name = '', value] = credentialOf(one, GOOD_KEY, values).header ?? [];
          expect(sent[0]?.headers[name]).toBe(value);
        }
      });
    }
    // A token answer naming a host outside `http.host` connects nothing: the token request alone, then a fixed revoke.
    const hosts = Object.values(namedHosts(one));
    if (hosts.length > 0) {
      test(`refuses a token answer that names a host outside \`http.host\`${named}`, async () => {
        const values = kitValues(one);
        const token = new URL(filledBase(one, values, oauthUrls(one)?.token)).href;
        const answer = { access_token: GOOD_KEY, refresh_token: 'kit-refresh', token_type: 'bearer',
          ...Object.fromEntries(hosts.map(path => [path.slice('tokenAnswer.'.length), 'evil.test'])) };
        const { fetch, calls } = fakeFetch([{ url: token, respond: () => Response.json(answer) }, { url: /./u, respond: () => new Response(null) }]);
        const start = await startConnect(one, { clientId: 'kit-client', redirectUri: 'https://app.example.test/callback', state: 'kit-state', values });
        if (start.kind !== 'redirect') throw new Error('an OAuth 2 sign-in starts with a redirect');
        await expect(finishConnect(one, { client: { clientId: 'kit-client', clientSecret: 'kit-secret' }, code: 'kit-code', redirectUri: 'https://app.example.test/callback',
          codeVerifier: start.codeVerifier, values: start.values, fetch, onRevokeFailed: () => undefined })).rejects.toThrow(new TypeError(`base_host_refused: ${one.id}`));
        const revoke = one.revoke !== undefined && 'url' in one.revoke ? [new URL(filledBase(one, values, one.revoke.url)).href] : [];
        expect(calls.map(call => call.url)).toEqual([token, ...revoke]);
      });
    }
  }
  // A delivery the kit signs from the declaration, as the provider's page says it is signed: the engine accepts it, and
  // refuses it with one body byte changed (or, where the body is not signed, its credential header).
  const { webhook } = entry;
  if (webhook !== undefined) {
    test('accepts a delivery signed as its webhook declares, and refuses it tampered', async () => {
      const { secret, request } = fakeDelivery(webhook, { url: 'https://app.example.test/webhooks', body: { kit: true } });
      const rawBody = new Uint8Array(await request.arrayBuffer());
      expect(verifyWebhook(webhook, { method: request.method, url: request.url, headers: request.headers, rawBody }, secret)).toBe(true);
      const headers = new Headers(request.headers);
      const credential = webhook.kind === 'token' ? webhook.header : webhook.kind === 'basic' ? 'authorization' : undefined;
      if (credential !== undefined) headers.set(credential, `${headers.get(credential) ?? ''}x`);
      const changed = credential === undefined ? rawBody.map((byte, at) => (at === 1 ? byte ^ 1 : byte)) : rawBody;
      expect(verifyWebhook(webhook, { method: request.method, url: request.url, headers, rawBody: changed }, secret)).toBe(false);
    });
    if (webhook.challenge !== undefined) {
      test('answers the handshake fakeDelivery makes for its challenge', async () => {
        const { secret, request } = fakeDelivery(webhook, { url: 'https://app.example.test/webhooks', challenge: true });
        const answer = challengeAnswer(webhook, { method: request.method, url: request.url, headers: request.headers,
          rawBody: new Uint8Array(await request.arrayBuffer()) }, secret);
        expect(answer?.status).toBe(200);
      });
    }
  }
  test('names only what each place allows in its templates', () => {
    // identify and save read one lookup: the id found, the token answer, a connection value (a plain field the user
    // entered, or a value `save` keeps), or a path into the identify answer. A value without braces is itself a path.
    const connection = [...(entry.fields ?? []).filter(field => field.secret !== true).map(field => field.name),
      ...Object.keys(entry.save ?? {})].map(name => `connection.${name}`);
    for (const name of lookupNames(entry)) {
      if (name.startsWith('connection.')) expect(connection).toContain(name);
      else expect(name).toMatch(/^[\w@$-]+(\.[\w@$-]+)*$/u);
    }
    // identify's request path holds none until a provider needs one.
    expect(placeholders(entry.identify?.request?.path ?? '')).toEqual([]);
    for (const name of placeholders(signing(entry)?.signed ?? '')) expect(['body', 'timestamp', 'method', 'url']).toContain(name);
  });

  // With a recording beside it, the sign-in the recorder records (`recordedSignIn`: the key or token one, else the
  // first) replays a good and a bad key on its recordings' exchanges merged, through the check the recorder runs before it writes one: a file the recorder accepts,
  // the table accepts.
  const [first, ...rest] = recordings.filter(({ file }) => file.startsWith(`${id}.`));
  if ((entry.identify?.request === undefined && recordedSignIn(entry).auth[0].kind !== 'token') || first === undefined) return;
  const recording = { ...first, provider: id, exchanges: [first, ...rest].flatMap(item => item.exchanges) };
  test('replays its sign-ins: the key to an account where the entry names an id, the bad key rejected', async () => {
    expect(await replayProblem(entry, recording)).toBeNull();
  });
});

test("ids are unique and the folder's entries are found", () => {
  expect(entries.length).toBeGreaterThan(0);
  expect(new Set(entries.map(([id]) => id)).size).toBe(entries.length);
});

test("catalogue.json's tier: a real recording makes its own entry recorded, no other", () => {
  const real = [{ file: 'acme.mail.recording.json', synthetic: false }];
  expect([tierOf('acme', real), tierOf('acme-two', real), tierOf('acm', real)]).toEqual(['recorded', 'declared', 'declared']);
});

test("Discord's User-Agent names the package's own version, which Discord asks of every client", () => {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
  expect(entries.find(([id]) => id === 'discord')?.[1].http.headers?.['user-agent'])
    .toBe(`DiscordBot (https://www.npmjs.com/package/0-integrations, ${version})`);
});

test('every recording sits beside an entry', () => {
  const ids = entries.map(([id]) => id);
  expect(recordings.map(({ file }) => file).filter(file => !besideAnEntry(file, ids))).toEqual([]);
});

test.each([['acme.mail.recording.json', true], ['acme-two.recording.json', false], ['acm.recording.json', false]])(
  'a recording named %s sits beside the entry acme: %s', (file, beside) => { expect(besideAnEntry(file, ['acme'])).toBe(beside); });

test.each([
  ['states both header and path', { header: 'x-error', path: 'error' }],
  ['compares with neither header nor path', { equals: 'denied' }],
  ['wants a header to equal a non-string', { header: 'x-ratelimit-remaining', equals: 0 }],
])('a condition that %s fails the schema', (_, bad) => { expect(when.safeParse(bad).success).toBe(false); });

test.each([
  ['compares a header to a string', { header: 'x-ratelimit-remaining', equals: '0' }],
  ['compares a path to a boolean', { path: 'active', equals: false }],
])('a condition that %s matches the schema', (_, good) => { expect(when.safeParse(good).success).toBe(true); });

const key = { id: 'k', name: 'K', docs: 'https://k.test/docs', categories: ['tasks'], http: { baseUrl: 'https://api.k.test' } } as const;
const oauth2 = { ...key, auth: [{ kind: 'oauth2', authorizeUrl: 'https://k.test/authorize', tokenUrl: 'https://k.test/token' }] } as const;
const secret = { name: 'apiKey', title: 'API key', secret: true } as const;
/** A key entry in `storage`, whose rules bind it. */
const stored = { ...key, categories: ['storage'], auth: [{ kind: 'key' }], fields: [secret] } as const;
/** A key entry whose first category is `ecommerce`, whose rules bind it. */
const sold = { ...key, categories: ['ecommerce'], auth: [{ kind: 'key' }], fields: [secret] } as const;
const idParam = { id: { in: 'path', type: 'string', required: true } } as const;
/** A key entry whose first category is `marketing`: the links and referral rules bind it once it names a half's own noun. */
const marketed = { ...key, categories: ['marketing'], auth: [{ kind: 'key' }], fields: [secret] } as const;
/** `ecommerce` reads holding the result key `name`: at a record's top, two objects down, and in a list's records. */
const soldAtDepths = (name: string, noun = 'orders') => [
  { [`${noun}.get`]: { docs: 'https://k.test/docs/o', path: '/o/{id}', params: idParam, result: { id: 'string', [name]: 'string' } } },
  { [`${noun}.get`]: { docs: 'https://k.test/docs/o', path: '/o/{id}', params: idParam, result: { id: 'string', detail: { totals: { [name]: 'string' } } } } },
  { [`${noun}.list`]: { docs: 'https://k.test/docs/o', path: '/o', result: { data: [{ id: 'string', [name]: 'string' }] } } },
] as const;
/** A token entry with Zoom's shape: a plain client id, one secret, Basic client authentication. */
const tokened = { ...key, fields: [{ name: 'clientId', title: 'Client ID' }, { name: 'clientSecret', title: 'Client secret', secret: true }],
  auth: [{ kind: 'token', request: { url: 'https://k.test/token', body: { grant_type: 'client_credentials' },
    basic: ['{clientId}', '{clientSecret}'] } }] } as const;
/** A region's sign-in and API hosts chosen together: Clover's shape on OAuth 2, commercetools' on a token request. */
const REGION_HOSTS = { 'api.k.test': 'www.k.test', 'api.eu.k.test': 'www.eu.k.test' } as const;
const region = { name: 'apiHost', title: 'Region', choices: ['api.k.test', 'api.eu.k.test'], default: 'api.k.test', hosts: { webHost: REGION_HOSTS } } as const;
const paired = { ...oauth2, scopes: { default: [] }, fields: [region],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{webHost}/authorize', tokenUrl: 'https://{apiHost}/token' }],
  http: { baseUrl: 'https://{apiHost}/v3', host: ['api.k.test', 'api.eu.k.test', 'www.k.test', 'www.eu.k.test'] } } as const;
const pairedToken = { ...tokened, fields: [{ ...region, hosts: { authHost: REGION_HOSTS } }, ...tokened.fields],
  auth: [{ kind: 'token', request: { ...tokened.auth[0].request, url: 'https://{authHost}/oauth/token' } }],
  http: { baseUrl: 'https://{apiHost}', host: ['api.k.test', 'api.eu.k.test', 'www.k.test', 'www.eu.k.test'] } } as const;
test("a field's choice filling a region's sign-in host beside its API host passes the schema and every rule, on OAuth 2 and on a token request", () => {
  for (const good of [defineProvider(paired), defineProvider(pairedToken)]) {
    expect(Object.keys(runnable).filter(rule => !runnable[rule as Rule](good))).toEqual([]);
    expect(entrySchema.safeParse(good).error).toBeUndefined();
  }
});

/** Thinkific's shape: the sign-in on the site the person types under the provider's domain, the calls on its fixed API host. */
const site = { ...oauth2, scopes: { default: [] }, fields: [{ name: 'v', title: 'Site' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{v}.k.test/authorize', tokenUrl: 'https://{v}.k.test/token' }],
  http: { baseUrl: 'https://api.k.test/v1', host: '*.k.test' } } as const;
test("a typed site under the provider's domain beside its fixed API host passes the schema and every rule", () => {
  const good = defineProvider(site);
  expect(Object.keys(runnable).filter(rule => !runnable[rule as Rule](good))).toEqual([]);
  expect(entrySchema.safeParse(good).error).toBeUndefined();
});

test('a challenge from a query or the body, answered as text and unsigned beside any kind, passes the schema and every rule', () => {
  for (const webhook of [{ kind: 'standard', challenge: { echo: { query: 'challenge' }, text: true } },
    { kind: 'basic', challenge: { echo: { query: 'challenge' }, text: true, unsigned: true } },
    { kind: 'standard', challenge: { when: { path: 'type', equals: 'url_verification' }, echo: 'challenge', text: true, unsigned: true } },
    { kind: 'token', header: 'x-token', challenge: { when: { header: 'x-kind', equals: 'check' }, echo: { query: 'check' }, text: true } },
    { kind: 'hmac', header: 'x-signature', challenge: { echo: { header: 'x-challenge' }, text: true } }] as const) {
    const good = defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], webhook });
    expect(Object.keys(runnable).filter(rule => !runnable[rule as Rule](good))).toEqual([]);
    expect(entrySchema.safeParse(good).error).toBeUndefined();
  }
});

/** Wrike's shape: fixed sign-in URLs, the base and the refresh on the host the token answer names, under one domain. */
const named = { ...key, scopes: { default: [] }, save: { host: 'tokenAnswer.host' }, identify: { request: { path: '/me' }, id: 'id' },
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.k.test/authorize', tokenUrl: 'https://login.k.test/token', refreshUrl: 'https://{host}/token' }],
  http: { baseUrl: 'https://{host}/api', host: '*.k.test' } } as const;
/** An S3 entry: each request signed, its access key id and its region plain fields. */
const s3 = { ...key, fields: [{ name: 'region', title: 'Region' }, { name: 'accessKeyId', title: 'Access key' }, { name: 'secretAccessKey', title: 'Secret key', secret: true }],
  auth: [{ kind: 'key', send: { sigv4: { accessKey: '{accessKeyId}', region: '{region}', service: 's3' } } }], http: { ...key.http, xml: true },
  identify: { request: { path: '/' } } } as const;
test('an S3 entry passes the schema and every rule, its region a field or a literal', () => {
  for (const region of ['{region}', 'fr-par']) {
    const good = defineProvider({ ...s3, auth: [{ kind: 'key', send: { sigv4: { ...s3.auth[0].send.sigv4, region } } }] });
    expect([entrySchema.safeParse(good).error, Object.keys(runnable).filter(rule => !runnable[rule as Rule](good))]).toEqual([undefined, []]);
  }
});
test('an S3 entry reading a HEAD and integer and boolean leaves passes the schema and every rule', () => {
  const good = defineProvider({ ...s3, operations: {
    'objects.list': { docs: 'https://k.test/docs/o', path: '/', result: { R: { Contents: [{ Key: 'string', 'Size?': 'integer' }], 'IsTruncated?': 'boolean' } } },
    'objects.get': { docs: 'https://k.test/docs/o', method: 'HEAD', path: '/{key}', notFound: 'null', params: { key: { in: 'path', type: 'string', required: true, segments: true } },
      result: { 'content-length': 'integer', 'content-type?': 'string', 'x-amz-delete-marker?': 'boolean' } } } });
  expect([entrySchema.safeParse(good).error, Object.keys(runnable).filter(rule => !runnable[rule as Rule](good))]).toEqual([undefined, []]);
});

test("identify's or a revoke's request as a HEAD fails the schema: only an operation reads its headers", () => {
  const parsed = (method: string) => [{ identify: { request: { method, path: '/me' } } }, { scopes: { default: [] }, revoke: { request: { method, path: '/revoke' } } }]
    .map(part => entrySchema.safeParse({ ...oauth2, ...part }).error === undefined);
  expect([parsed('GET'), parsed('HEAD')]).toEqual([[true, true], [false, false]]);
});

test('an S3 entry comparing text and reading paths without an index passes every rule', () => {
  const good = defineProvider({ ...s3, errors: { detail: 'Error.Code', rules: [{ when: { path: 'Error.Code', equals: 'SlowDown' }, code: 'unavailable' }] },
    paging: { list: { kind: 'cursor', next: 'ListBucketResult.NextContinuationToken', send: { query: 'continuation-token' } } },
    operations: { 'objects.list': { docs: 'https://k.test/docs/list', path: '/?list-type=2', paging: 'list', records: 'ListBucketResult.Contents', result: { ListBucketResult: { Contents: [{ Key: 'string' }] } } } } });
  expect([entrySchema.safeParse(good).error, Object.keys(runnable).filter(rule => !runnable[rule as Rule](good))]).toEqual([undefined, []]);
});
test('a signed download passes every rule: its payload is empty, so no file is hashed', () => {
  const good = defineProvider({ ...s3, operations: { 'objects.download': { docs: 'https://k.test/docs/get', path: '/{key}', result: 'bytes',
    params: { key: { in: 'path', type: 'string', required: true, segments: true } } } } });
  expect([entrySchema.safeParse(good).error, Object.keys(runnable).filter(rule => !runnable[rule as Rule](good))]).toEqual([undefined, []]);
});
test('a `sigv4` send fails the schema on an OAuth 2 or a token sign-in, and with a service other than s3', () => {
  const sigv4 = { sigv4: { accessKey: '{clientId}', region: 'eu', service: 's3' } };
  expect(entrySchema.safeParse({ ...oauth2, scopes: { default: [] }, auth: [{ ...oauth2.auth[0], send: sigv4 }] }).success).toBe(false);
  expect(entrySchema.safeParse({ ...tokened, auth: [{ ...tokened.auth[0], send: sigv4 }] }).success).toBe(false);
  expect(entrySchema.safeParse({ ...s3, auth: [{ kind: 'key', send: { sigv4: { ...s3.auth[0].send.sigv4, service: 'ec2' } } }] }).success).toBe(false);
});
test.each<[Rule, Entry]>([
  ['a `docs` link to the provider\'s page, https', defineProvider({ id: 'k', name: 'K', http: key.http, auth: [{ kind: 'key' }], fields: [secret] })],
  ['a `docs` link to the provider\'s page, https', defineProvider({ ...key, docs: 'http://k.test/docs', auth: [{ kind: 'key' }], fields: [secret] })],
  [TODO_RULE, defineProvider({ ...key, docs: 'https://TODO', auth: [{ kind: 'key' }], fields: [secret] })],
  ['`categories`: one or two unique values of the `Category` type in src/catalogue.ts, the first the main one', defineProvider({ id: 'k', name: 'K', docs: key.docs, http: key.http,
    auth: [{ kind: 'key' }], fields: [secret] })],
  ...([[], ['tasks', 'docs', 'chat'], ['tasks', 'tasks']] as const).map((categories): [Rule, Entry] => [
    '`categories`: one or two unique values of the `Category` type in src/catalogue.ts, the first the main one', defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], categories })]),
  ...([{ path: '/tasks' }, { path: '/tasks', docs: 'http://k.test/tasks' }] as const).map((op): [Rule, Entry] => [
    'a `docs` page on every operation, https', defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], operations: { 'tasks.list': op } })]),
  ['`auth.send` basic, query or header `value`: name the secret ({token}, or a key entry\'s secret field)', defineProvider({ ...key, fields: [secret, { name: 'apiId', title: 'API ID' }],
    auth: [{ kind: 'key', send: { query: { id: '{apiId}' } } }] })],
  ['`auth.send` basic, query or header `value`: name the secret ({token}, or a key entry\'s secret field)', defineProvider({ ...key, fields: [secret, { name: 'apiId', title: 'API ID' }],
    auth: [{ kind: 'key', send: { basic: ['{apiId}', ''] } }] })],
  ["`auth.send` templates: name only the entry's fields and {token}", defineProvider({ ...key, fields: [secret],
    auth: [{ kind: 'key', send: { query: { key: '{apiKey}', account: '{acount}' } } }] })],
  ["`auth.send` templates: name only the entry's fields and {token}", defineProvider({ ...key, fields: [secret],
    auth: [{ kind: 'key', send: { header: 'authorization', value: 'Bot {tokn}' } }] })],
  ['`auth.send` basic, query or header `value`: name the secret ({token}, or a key entry\'s secret field)', defineProvider({ ...key,
    fields: [secret, { name: 'apiId', title: 'API ID' }], auth: [{ kind: 'key', send: { header: 'authorization', value: 'Id {apiId}' } }] })],
  ["a `token` or `oauth2` sign-in's `send`: name no secret field", defineProvider({ ...tokened,
    auth: [{ ...tokened.auth[0], send: { header: 'authorization', value: 'Bearer {token} {clientSecret}' } }] })],
  ...([{ header: 'x-api-key', value: '{token}' }, { header: 'authorization', value: 'Bearer {token}' }] as const).map((sent): [Rule, Entry] => [
    "`auth.send` header `value` other than a default: not '{token}' (leave `value` out), not `authorization: Bearer {token}` (leave `send` out)",
    defineProvider({ ...key, fields: [secret], auth: [{ kind: 'key', send: sent }] })]),
  // An OAuth 2 call carries the grant's token: a secret field, a saved value or a bare `{token}` value is none of that.
  ["a `token` or `oauth2` sign-in's `send`: name no secret field", defineProvider({ ...oauth2, scopes: { default: [] }, fields: [secret],
    auth: [{ ...oauth2.auth[0], send: { header: 'x-token', value: 'T {token} {apiKey}' } }] })],
  ["`auth.send` templates: name only the entry's fields and {token}", defineProvider({ ...named,
    auth: [{ ...named.auth[0], send: { header: 'authorization', value: 'T {token} {host}' } }] })],
  ["`auth.send` header `value` other than a default: not '{token}' (leave `value` out), not `authorization: Bearer {token}` (leave `send` out)",
    defineProvider({ ...oauth2, scopes: { default: [] }, auth: [{ ...oauth2.auth[0], send: { header: 'x-token', value: '{token}' } }] })],
  // The app's client id, never a value: one segment of the authorize path on a fixed host, never anywhere else.
  ...(['https://{clientId}.k.test/authorize', 'https://k.test/authorize?app={clientId}', 'https://k.test/authorize/app-{clientId}',
    'https://{region}/authorize/{clientId}', 'https://k.test/authorize/{clientId}/%2e%2e/consent', 'https://k.test/authorize/{clientId}/../consent',
    'https://k.test/authorize/{clientId}/%2E./consent'] as const).map((authorizeUrl): [Rule, Entry] => [CLIENT_ID, defineProvider({ ...oauth2, scopes: { default: [] },
    fields: [{ name: 'region', title: 'Region', choices: ['k.test'] }], auth: [{ ...oauth2.auth[0], authorizeUrl }], http: { ...key.http, host: '*.k.test' } })]),
  ...(['tokenUrl', 'refreshUrl'] as const).map((part): [Rule, Entry] => [CLIENT_ID, defineProvider({ ...oauth2, scopes: { default: [] },
    auth: [{ ...oauth2.auth[0], [part]: 'https://k.test/{clientId}/token' }] })]),
  [CLIENT_ID, defineProvider({ ...oauth2, scopes: { default: [] }, revoke: { url: 'https://k.test/{clientId}/revoke', token: ['refresh'] } })],
  [CLIENT_ID, defineProvider({ ...oauth2, scopes: { default: [] }, revoke: { client: { url: 'https://k.test/apps/{clientId}/%2e%2e/revoke', token: 'access', body: { token: '{token}' } } } })],
  [CLIENT_ID, defineProvider({ ...oauth2, scopes: { default: [] }, fields: [{ name: 'clientId', title: 'Client ID' }],
    http: { ...key.http, headers: { 'x-client-id': '{clientId}' } } })],
  // A saved value of that name would make identify leave the header out: the app's id fills it, never a saved value.
  [CLIENT_ID, defineProvider({ ...oauth2, scopes: { default: [] }, save: { clientId: 'id' }, identify: { request: { path: '/me' }, id: 'id' },
    http: { ...key.http, headers: { 'x-client-id': '{clientId}' } } })],
  ["`auth.send` templates: name only the entry's fields and {token}", defineProvider({ ...oauth2, scopes: { default: [] },
    auth: [{ ...oauth2.auth[0], send: { header: 'authorization', value: 'T {token} {clientId}' } }] })],
  // A repeated scope is the consent's own, and a grant that lacks one is refused at connect.
  [REPEAT_SCOPE, defineProvider({ ...oauth2, scopes: { default: [], requireGranted: true }, auth: [{ ...oauth2.auth[0], repeat: ['scope'] }] })],
  [REPEAT_SCOPE, defineProvider({ ...oauth2, scopes: { default: ['a'] }, auth: [{ ...oauth2.auth[0], repeat: ['scope', 'redirect_uri'] }] })],
  // A named host's placeholder that is also a field with choices would be a chosen host read from the token answer.
  ...([[OPTIONAL_PLAIN, [{ name: 'orgId', title: 'Org', secret: true, optional: true }], { 'x-org-id': '{orgId}' }],
    [OPTIONAL_ALONE, [{ name: 'orgId', title: 'Org', default: 'main', optional: true }], { 'x-org-id': '{orgId}' }],
    [OPTIONAL_ALONE, [{ name: 'orgId', title: 'Org', choices: ['a', 'b'], optional: true }], { 'x-org-id': '{orgId}' }],
    [OPTIONAL_WHOLE, [{ name: 'orgId', title: 'Org', optional: true }], { 'x-org-id': 'org {orgId}' }],
    [OPTIONAL_WHOLE, [{ name: 'orgId', title: 'Org', optional: true }, { name: 'team', title: 'Team' }], { 'x-org-id': '{orgId}{team}' }],
  ] as const).map(([rule, fields, headers]): [Rule, Entry] => [rule, defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret, ...fields], http: { ...key.http, headers } })]),
  ...([{ baseUrl: 'https://{orgId}.example.test' }, { baseUrl: 'https://api.example.test/orgs/{orgId}' }] as const).map((http): [Rule, Entry] => [OPTIONAL_HEADER,
    defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret, { name: 'orgId', title: 'Org', optional: true }], http: { ...key.http, ...http, host: '*.example.test' } })]),
  [OPTIONAL_HEADER, defineProvider({ ...key, auth: [{ kind: 'key', send: { header: 'x-api-key', value: '{orgId}:{apiKey}' } }],
    fields: [secret, { name: 'orgId', title: 'Org', optional: true }], http: { ...key.http, headers: { 'x-org-id': '{orgId}' } } })],
  [OPTIONAL_HEADER, defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret, { name: 'orgId', title: 'Org', optional: true }],
    identify: { request: { path: '/me' }, id: 'id', name: 'connection.orgId' } })],
  ...([[NO_CONTENT_READ, { add: { method: 'POST', path: '/items', noContent: 'null', result: { id: 'string' } } }],
    [NO_CONTENT_READ, { get: { kind: 'write', path: '/items', noContent: 'null', result: { id: 'string' } } }],
    [NO_CONTENT_READ, { me: { graphql: 'query { me { id } }', noContent: 'null', result: { me: { id: 'string' } } } }],
    [NO_CONTENT_RESULT, { list: { path: '/items', noContent: 'null' } }],
    [NO_CONTENT_RESULT, { download: { path: '/items', noContent: 'null', result: 'bytes' } }],
  ] as const).map(([rule, operations]): [Rule, Entry] => [rule, defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], operations })]),
  ["`save` keys apart from the fields' names", defineProvider({ ...named, fields: [{ name: 'host', title: 'Host', choices: ['a.k.test'] }] })],
  ['at most one secret field in `fields`, exactly one on a key or token entry', defineProvider({ ...key, auth: [{ kind: 'key' }] })],
  ...([[{ name: 'token', title: 'Token', secret: true }], [secret, { name: 'token', title: 'Token' }]] as const).map((fields): [Rule, Entry] => [
    "no field named `token` (name it for what it is, such as `apiToken`): `{token}` is the credential",
    defineProvider({ ...key, auth: [{ kind: 'key' }], fields })]),
  ['at most one secret field in `fields`, exactly one on a key or token entry', defineProvider({ ...key, auth: [{ kind: 'key' }],
    fields: [secret, { name: 'other', title: 'Other', secret: true }] })],
  ['at most one secret field in `fields`, exactly one on a key or token entry', defineProvider({ ...oauth2, scopes: { default: [] },
    fields: [secret, { name: 'other', title: 'Other', secret: true }] })],
  ["an `identify.request` whenever a value reads identify's answer", defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret],
    identify: { id: 'workspace_id' } })],
  ["an `identify.request` whenever a value reads identify's answer", defineProvider({ ...oauth2, scopes: { default: [] },
    identify: { id: 'tokenAnswer.team.id' }, save: { region: 'Region {region}' } })],
  ['no `tokenAnswer.*` on a key entry, except in an `id` or `name` list ending on a path of identify\'s requested answer, beside an OAuth 2 or token sign-in', defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret],
    identify: { id: 'tokenAnswer.team.id' } })],
  ['no `tokenAnswer.*` on a key entry, except in an `id` or `name` list ending on a path of identify\'s requested answer, beside an OAuth 2 or token sign-in', defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret],
    identify: { request: { path: '/me' }, id: ['id', 'tokenAnswer.team.id'] } })],
  ['no `tokenAnswer.*` on a key entry, except in an `id` or `name` list ending on a path of identify\'s requested answer, beside an OAuth 2 or token sign-in', defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret],
    identify: { request: { path: '/me' }, id: ['tokenAnswer.hub_id', 'portalId'] } })],
  ['no `scopes` or RFC 7009 `revoke` on a key or token entry', defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret],
    scopes: { default: ['read'] } })],
  ['no `scopes` or RFC 7009 `revoke` on a key or token entry', defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret],
    revoke: { url: 'https://k.test/revoke', token: ['access'] } })],
  ...([['access', 'refresh'], [], ['refresh', 'refresh']] as const).map((token): [Rule, Entry] => [
    TOKEN_LIST, defineProvider({ ...oauth2, scopes: { default: [] }, revoke: { url: 'https://k.test/revoke', token } })]),
  ...([['access', 'refresh'], [], ['access', 'access']] as const).map((token): [Rule, Entry] => [TOKEN_LIST,
    defineProvider({ ...oauth2, scopes: { default: [] }, revoke: { client: { url: 'https://k.test/revoke', token, body: { token: '{token}' } } } })]),
  ...(['offline_access', 'offline'] as const).map((scope): [Rule, Entry] => [
    "an RFC 7009 `revoke`'s `token` naming `refresh` where the entry asks `offline_access` or `offline`",
    defineProvider({ ...oauth2, scopes: { default: [scope] }, revoke: { url: 'https://k.test/revoke', token: ['access'] } })]),
  ['no `scopes` or RFC 7009 `revoke` on a key or token entry', defineProvider({ ...tokened, scopes: { default: ['read'] } })],
  ['no `scopes` or RFC 7009 `revoke` on a key or token entry', defineProvider({ ...tokened,
    revoke: { url: 'https://k.test/revoke', token: ['access'] } })],
  ['at most one secret field in `fields`, exactly one on a key or token entry', defineProvider({ ...tokened,
    fields: [...tokened.fields, { name: 'other', title: 'Other', secret: true }] })],
  ['at most one secret field in `fields`, exactly one on a key or token entry', defineProvider({ ...tokened, fields: [{ name: 'clientId', title: 'Client ID' }] })],
  // A token entry's call carries the token it gave: naming its secret field is no secret sent.
  ["`auth.send` basic, query or header `value`: name the secret ({token}, or a key entry's secret field)", defineProvider({ ...tokened,
    auth: [{ ...tokened.auth[0], send: { query: { s: '{clientSecret}' } } }] })],
  ["a `token` or `oauth2` sign-in's `send`: name no secret field", defineProvider({ ...tokened,
    auth: [{ ...tokened.auth[0], send: { basic: ['{clientId}', '{clientSecret}'] } }] })],
  [HOST_PATTERN, defineProvider({ ...tokened,
    fields: [...tokened.fields, { name: 'apiHost', title: 'Host' }], auth: [{ ...tokened.auth[0], request: { ...tokened.auth[0].request,
      url: 'https://{apiHost}/token' } }] })],
  ...([[{ url: 'https://k.test/{tenant}/token' }, "a token request names only the entry's fields (and `{appKey}` in its body), a plain one in its `url`"], [{ url: 'https://k.test/{clientSecret}/token' }, "a token request names only the entry's fields (and `{appKey}` in its body), a plain one in its `url`"],
    [{ body: { scope: '{scop}' } }, "a token request names only the entry's fields (and `{appKey}` in its body), a plain one in its `url`"], [{ body: { a: '{nope}' } }, "a token request names only the entry's fields (and `{appKey}` in its body), a plain one in its `url`"],
    [{ basic: ['{clientld}', '{clientSecret}'] }, "a token request names only the entry's fields (and `{appKey}` in its body), a plain one in its `url`"], [{ basic: ['{clientId}', '{secret}'] }, "a token request names only the entry's fields (and `{appKey}` in its body), a plain one in its `url`"],
    [{ basic: ['{clientId}', 'fixed'] }, "a token request sends the secret field in its body or Basic"]] as const).map(([part, rule]): [Rule, Entry] => [rule,
    defineProvider({ ...tokened, auth: [{ ...tokened.auth[0], request: { ...tokened.auth[0].request, ...part } }] })]),
  ...[defineProvider({ ...tokened, save: { t: 'tokenAnswer.access_token' } }),
    defineProvider({ ...tokened, auth: [{ ...tokened.auth[0], request: { ...tokened.auth[0].request, token: 'id' } }], identify: { id: 'tokenAnswer.id' } }),
    defineProvider({ ...oauth2, scopes: { default: [] }, identify: { id: 'tokenAnswer.refresh_token' } }),
    defineProvider({ ...oauth2, scopes: { default: [] }, save: { a: 'tokenAnswer.access_token.x' } }),
    // A second credential nested in the answer (a user token under another key).
    defineProvider({ ...oauth2, scopes: { default: [] }, save: { u: 'tokenAnswer.authed_user.access_token' } }),
    defineProvider({ ...oauth2, scopes: { default: [] }, identify: { id: 'tokenAnswer.openid.id_token' } })]
    .map((entry): [Rule, Entry] => ["no `identify` or `save` value that reads a token from `tokenAnswer.*`, its own or one nested (never returned: read another key)", entry]),
  ['`scopes` on an oauth2 entry', defineProvider(oauth2)],
  ...([
    [HOST_PATTERN, { baseUrl: 'https://{region}.k.test' }],
    [HOST_PATTERN, { baseUrl: 'https://api.k.test', host: 'api.k.test' }],
    [HOST_PATTERN, { baseUrl: 'https://{region}', host: 'example.com/x' }],
    [HOST_PATTERN, { baseUrl: 'https://{region}', host: '*.com' }],
    [HOST_PATTERN, { baseUrl: 'https://api.k.test/{region}', host: 'api.k.test' }],
    [HOST_PATTERN, { baseUrl: 'https://{region}', host: ['*', 'api.k.test'] }],
    [HOST_PATTERN, { baseUrl: 'https://{region}', host: ['*'] }],
    [HOST_PATTERN, { baseUrl: 'https://{region}', host: [] }],
    [HOST_PATTERN, { baseUrl: 'https://{region}', host: ['api.k.test', '*.com'] }],
    [HOST_PATTERN, { baseUrl: 'https://{region}', host: ['api.k.test', 'API.K.EU'] }],
    [HOST_PATTERN, { baseUrl: 'https://api.k.test', host: ['api.k.test'] }],
    // An address is no name: a list keeps the plain fetch, so the address guard would never see it.
    [HOST_PATTERN, { baseUrl: 'https://{region}', host: '127.0.0.1' }],
    [HOST_PATTERN, { baseUrl: 'https://{region}', host: ['127.0.0.1'] }],
    [HOST_PATTERN, { baseUrl: 'https://{region}', host: ['*.0.1'] }],
    [ANY_HOST, { baseUrl: 'https://{region}.example.com', host: '*' }],
    ['a plain field (not secret) or a `save` key for every `http.baseUrl` placeholder', { baseUrl: 'https://{zone}.k.test', host: '*.k.test' }],
    ['a plain field (not secret) or a `save` key for every `http.baseUrl` placeholder', { baseUrl: 'https://api.k.test/{zone}' }],
    ['a plain field (not secret) or a `save` key for every `http.baseUrl` placeholder', { baseUrl: 'https://{apiKey}.k.test', host: '*.k.test' }],
  ] as const).map(([rule, http]): [Rule, Entry] => [rule, { ...key, http, auth: [{ kind: 'key' }],
    fields: [secret, { name: 'region', title: 'Region' }] }]),
  ...([
    ['`fields[].choices` a non-empty list of unique values that holds the `default`', { choices: ['us', 'eu'], default: 'au' }],
    ['`fields[].choices` a non-empty list of unique values that holds the `default`', { choices: [] }],
    ['`fields[].choices` a non-empty list of unique values that holds the `default`', { choices: ['us', 'us'] }],
  ] as const).map(([rule, field]): [Rule, Entry] => [rule, defineProvider({ ...key, auth: [{ kind: 'key' }],
    fields: [secret, { name: 'region', title: 'Region', ...field }] })]),
  ...([
    [{ choices: ['api.mailgun.net'] }, 'mailgun.net'],
    [{ choices: ['api.mailgun.net', 'api.eu.mailgun.com'] }, '*.mailgun.net'],
    [{ default: 'api.mailgun.net' }, '*.mailgun.com'],
    [{ choices: ['api.mailgun.net', 'api.eu.mailgun.net'] }, ['api.mailgun.net', 'api.eu.mailgun.com']],
  ] as const).map(([field, host]): [Rule, Entry] => ["`fields[].choices` and `default` that fill every declared URL to a host `http.host` takes",
    defineProvider({ ...key, http: { baseUrl: 'https://{region}', host }, auth: [{ kind: 'key' }],
      fields: [secret, { name: 'region', title: 'Region', ...field }] })]),
  ...([{ operations: { 'items.list': { docs: 'https://k.test/docs/items', path: 'items' } } }, { identify: { request: { path: 'me' }, id: 'id' } },
    { revoke: { request: { method: 'POST', path: 'revoke' } } }] as const).map((part): [Rule, Entry] => [
    "every request path (an operation's, identify's, a request revoke's) empty or starting with `/` or `?`",
    defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], ...part })]),
  ['`fields[].name` unique on each sign-in', defineProvider({ ...key, auth: [{ kind: 'key' }],
    fields: [secret, { name: 'region', title: 'Region' }, { name: 'region', title: 'Region', choices: ['api.k.test'] }] })],
  ['no `default` or `choices` on a secret field', defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [{ ...secret, default: 'k' }] })],
  ['no `default` or `choices` on a secret field', defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [{ ...secret, choices: ['k'] }] })],
  ["a call's or an operation's `base` one of `http.bases`", defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret],
    http: { ...key.http, bases: { api: 'https://other.k.test' } }, identify: { request: { base: 'nope', path: '/me' } } })],
  ...([{ identify: { request: { path: '/me', json: true } } }, { identify: { request: { graphql: 'query { me { id } }', json: true } } },
    { revoke: { request: { method: 'GET', path: '/logout', json: true } } }] as const).map((part): [Rule, Entry] => [JSON_PLACED,
    defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], ...part })]),
  ["a call's or an operation's `base` one of `http.bases`", defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret],
    revoke: { request: { base: 'api', method: 'POST', path: '/revoke' } } })],
  ...(['nope', '__proto__'] as const).map((base): [Rule, Entry] => ["a call's or an operation's `base` one of `http.bases`", defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret],
    http: { ...key.http, bases: { api: 'https://other.k.test' } }, operations: { 'items.list': { docs: 'https://k.test/docs/items', base, path: '/items' } } })]),
  ['`http.bases` written out in full, with no placeholder (none is ever filled)', defineProvider({ ...key, auth: [{ kind: 'key' }],
    fields: [secret, { name: 'region', title: 'Region' }], http: { ...key.http, bases: { api: 'https://{region}.k.test' } } })],
  ...(['Key {apiKey}', '{token}', '{regoin}'] as const).map((value): [Rule, Entry] => [HEADER_NAMES, defineProvider({ ...key, auth: [{ kind: 'key' }],
    fields: [secret, { name: 'region', title: 'Region' }], http: { ...key.http, headers: { 'x-region': value } } })]),
  // The app's own key: in a header or a token request's body alone, and in `authorization` only alone or after Bearer,
  // beside a credential sent in another header.
  ...([[{ http: { ...key.http, baseUrl: 'https://api.k.test/{appKey}' } }], [{ http: { ...key.http, bases: { up: 'https://up.k.test/{appKey}' } } }],
    [{ auth: [{ kind: 'key', send: { query: { key: '{apiKey}', app: '{appKey}' } } }] }], [{ auth: [{ kind: 'key', send: { header: 'x-api-key', value: '{apiKey} {appKey}' } }] }],
    [{ identify: { request: { path: '/me/{appKey}' } } }], [{ operations: { 'items.list': { docs: 'https://k.test/docs/items', path: '/items/{appKey}' } } }],
    [{ fields: [secret, { name: 'appKey', title: 'App key' }] }], [{ save: { appKey: 'id' }, identify: { request: { path: '/me' }, id: 'id' } }],
    [{ http: { ...key.http, headers: { authorization: 'Token {appKey}' } } }], [{ http: { ...key.http, headers: { authorization: 'Bearer {appKey} {apiKey}' } } }],
    [{ auth: [{ kind: 'key', send: { header: 'authorization', value: 'Token {apiKey}' } }], http: { ...key.http, headers: { authorization: '{appKey}' } } }],
    [{ auth: [{ kind: 'key', send: { basic: ['{apiKey}', ''] } }], http: { ...key.http, headers: { authorization: '{appKey}' } } }],
    [{ auth: [{ kind: 'key' }], http: { ...key.http, headers: { authorization: 'Bearer {appKey}' } } }],
    [{ ...oauth2, scopes: { default: [] }, fields: [], http: { ...key.http, headers: { authorization: 'Bearer {appKey}' } } }],
    [{ auth: [{ kind: 'key', send: { header: 'x-api-key' } }, { kind: 'oauth2', authorizeUrl: 'https://k.test/authorize', tokenUrl: 'https://k.test/token' }],
      scopes: { default: [] }, http: { ...key.http, headers: { authorization: 'Bearer {appKey}' } } }],
    [{ ...tokened, auth: [{ ...tokened.auth[0], request: { ...tokened.auth[0].request, basic: ['{clientId}', '{appKey}'] } }], fields: [...tokened.fields] }],
    // Anywhere else in the entry, filled or not: a GraphQL text, a field's default or choices, a `save` value, a fixed
    // OAuth 2 value, a scope, an error rule's detail, a webhook's signed text.
    [{ operations: { 'items.list': { docs: 'https://k.test/docs/items', graphql: 'query { items(app: "{appKey}") { id } }' } } }],
    [{ fields: [secret, { name: 'region', title: 'Region', default: '{appKey}' }] }], [{ fields: [secret, { name: 'region', title: 'Region', choices: ['{appKey}'] }] }],
    [{ save: { app: '{appKey}' }, identify: { request: { path: '/me' }, id: 'id' } }],
    [{ ...oauth2, auth: [{ ...oauth2.auth[0], authorizeParams: { app: '{appKey}' } }], scopes: { default: [] } }],
    [{ ...oauth2, auth: [{ ...oauth2.auth[0], exchangeParams: { app: '{appKey}' } }], scopes: { default: [] } }],
    [{ ...oauth2, scopes: { default: ['{appKey}'] } }],
    [{ errors: { rules: [{ when: { status: 400 }, code: 'request_failed', detail: '{appKey}' }] } }],
    [{ webhook: { kind: 'hmac', header: 'x-signature', signed: '{appKey}.{body}' } }],
  ] as const).map(([part]): [Rule, Entry] => [APP_KEY, { ...key, auth: [{ kind: 'key', send: { header: 'x-api-key' } }], fields: [secret], ...part }]),
  ...(['authorization', 'proxy-authorization', 'cookie', 'host', 'content-type', 'x-api-key', 'content-length', 'transfer-encoding', 'connection',
    'upgrade', 'expect', 'keep-alive', 'te', 'trailer', 'proxy-connection', 'Content-Length', 'TE', 'X-Api-Key'] as const).map((name): [Rule, Entry] => [HEADER_PLACE,
    defineProvider({ ...key, auth: [{ kind: 'key', send: { header: 'x-api-key' } }], fields: [secret, { name: 'region', title: 'Region' }],
      http: { ...key.http, headers: { [name]: '{region}' } } })]),
  [HEADER_PLACE, defineProvider({ ...oauth2, scopes: { default: [] }, fields: [secret, { name: 'region', title: 'Region' }],
    auth: [oauth2.auth[0], { kind: 'key', send: { header: 'x-api-key' } }], http: { ...key.http, headers: { 'x-api-key': '{region}' } } })],
  [HEADER_SAVED_REVOKE, defineProvider({ ...oauth2, scopes: { default: [] }, save: { tenant: 'id' }, identify: { request: { path: '/me' } },
    revoke: { request: { method: 'POST', path: '/logout' } }, http: { ...key.http, headers: { 'x-tenant': '{tenant}' } } })],
  ...(['strng', 'Integer', 'numbers', 'boolen', 'UNKNOWN', 'sting'] as const).map((name): [Rule, Entry] => [NEAR_TYPE_NAME, defineProvider({ ...key,
    auth: [{ kind: 'key' }], fields: [secret], operations: { add: { method: 'POST', path: '/items', params: { item: { in: 'body', type: [{ kind: name }] } } } } })]),
  ["`save` keys apart from the fields' names", defineProvider({ ...key, auth: [{ kind: 'key' }],
    fields: [secret, { name: 'region', title: 'Region' }], identify: { request: { path: '/me' } }, save: { region: 'region' } })],
  ...([
    ['`operations` ids a client can hold (no empty segment, no dotted prefix of another, not json, request, paginate or then)', { pages: { path: '/pages' }, 'pages.markdown': { path: '/md' } }],
    ['`operations` ids a client can hold (no empty segment, no dotted prefix of another, not json, request, paginate or then)', { '': { path: '/a' } }],
    ['`operations` ids a client can hold (no empty segment, no dotted prefix of another, not json, request, paginate or then)', { 'a..b': { path: '/a' } }],
    [PLACED, { get: { path: '/items', params: { id: { in: 'path', type: 'string', required: true } } } }],
    [PLACED, { get: { path: '/items', params: { first: { in: 'variables', type: 'integer' } } } }],
    [PLACED, { get: { path: '/items', params: { q: { in: 'body', type: 'string' } } } }],
    [PLACED, { me: { graphql: 'query { me { id } }', params: { id: { in: 'query', type: 'string' } } } }],
    [PLACED, { get: { path: '/items', params: { q: { in: 'form', type: 'string' } } } }],
    [PLACED, { add: { method: 'POST', path: '/items', params: { q: { in: 'form', type: 'string' }, r: { in: 'body', type: 'string' } } } }],
    [PLACED, { me: { graphql: 'query { me { id } }', params: { q: { in: 'form', type: 'string' } } } }],
    [PLACED, { add: { method: 'POST', path: '/items', params: { authorization: { in: 'header', type: 'string' } } } }],
    [PLACED, { add: { method: 'POST', path: '/items', params: { 'content-type': { in: 'header', type: 'string' } } } }],
    [PLACED, { add: { method: 'POST', path: '/items', params: { host: { in: 'header', type: 'string' } } } }],
    [PLACED, { add: { method: 'POST', path: '/items', params: { from: { in: 'header', type: 'string', nullable: true } } } }],
    [PLACED, { add: { method: 'POST', path: '/items', params: { from: { in: 'header', type: { a: 'string' } } } } }],
    [PLACED, { add: { method: 'POST', path: '/items', params: { from: { in: 'header', type: ['string'] } } } }],
    [PLACED, { me: { graphql: 'query { me { id } }', params: { from: { in: 'header', type: 'string' } } } }],
    [JSON_PLACED, { get: { path: '/items', json: true } }],
    [JSON_PLACED, { get: { method: 'GET', path: '/items', json: true } }],
    [JSON_PLACED, { me: { graphql: 'query { me { id } }', json: true } }],
    [JSON_PLACED, { add: { method: 'POST', path: '/items', json: true, params: { q: { in: 'form', type: 'string' } } } }],
    [JSON_PLACED, { add: { method: 'POST', path: '/items', json: true, params: { q: { in: 'body', type: 'string' } } } }],
    ['only a scalar, non-`nullable` parameter `in` a path, a query or a form (a multipart part may also be an object or a list)', { add: { method: 'POST', path: '/items', params: { q: { in: 'form', type: { a: 'string' } } } } }],
    ['only a scalar, non-`nullable` parameter `in` a path, a query or a form (a multipart part may also be an object or a list)', { add: { method: 'POST', path: '/items', params: { q: { in: 'form', type: 'string', nullable: true } } } }],
    ['`notFound` only on an operation with no `paging`', { list: { path: '/items', paging: 'cursor', notFound: 'null' } }],
    ["an `operations[].records` path to a list in the operation's `result`", { list: { path: '/items', records: 'data.itemz', result: { data: { items: ['string'] } } } }],
    ["an `operations[].records` path to a list in the operation's `result`", { list: { path: '/items', records: 'data', result: { data: { items: ['string'] } } } }],
    ["an `operations[].records` path to a list in the operation's `result`", { list: { path: '/items', records: 'members?', result: { 'members?': ['string'] } } }],
    ...(['boards.01.items', 'boards.x.items'] as const).map(records => ["an `operations[].records` path to a list in the operation's `result`",
      { list: { path: '/items', records, result: { boards: [{ items: ['string'] }] } } }] as const),
    ["an `operations[].records` path to a list in the operation's `result`", { list: { path: '/items', records: 'boards.0.items', result: { boards: { items: ['string'] } } } }],
    ['`params[].enum` only on a `type: \'string\'` parameter', { list: { path: '/items', params: { n: { in: 'query', type: 'integer', enum: ['1', '2'] } } } }],
    [NULLABLE_LITERAL, { add: { method: 'POST', path: '/items', params: { flag: { in: 'body', type: true, required: true, nullable: true } } } }],
    [NULLABLE_LITERAL, { add: { method: 'POST', path: '/items', params: { kind: { in: 'body', type: 'reply', nullable: true } } } }],
    [ONE_QUERY_TEXT, { 'issues.list': { graphql: 'query { issues { id } }' }, 'issues.mine': { graphql: 'query { issues { id } }' } }],
    [RESULT_LITERAL, { list: { path: '/items', result: { kind: 'x' } } }],
    [RESULT_LITERAL, { list: { path: '/items', result: { items: [{ 'draft?': true }] } } }],
    ['only a scalar, non-`nullable` parameter `in` a path, a query or a form (a multipart part may also be an object or a list)', { list: { path: '/items', params: { q: { in: 'query', type: 'string', nullable: true } } } }],
    ['only a scalar, non-`nullable` parameter `in` a path, a query or a form (a multipart part may also be an object or a list)', { list: { path: '/items', params: { q: { in: 'query', type: ['string'] } } } }],
    ['only a scalar, non-`nullable` parameter `in` a path, a query or a form (a multipart part may also be an object or a list)', { get: { path: '/items/{id}', params: { id: { in: 'path', type: { a: 'string' }, required: true } } } }],
    ['`anyOf`: two or more sets of one or more paths, each to a declared argument (a parameter, or a key of its object `type`), none a `required` parameter', { get: { method: 'POST', path: '/p', anyOf: [['email']], params: { email: { in: 'body', type: 'string' } } } }],
    ['`anyOf`: two or more sets of one or more paths, each to a declared argument (a parameter, or a key of its object `type`), none a `required` parameter', { get: { method: 'POST', path: '/p', anyOf: [['email'], []], params: { email: { in: 'body', type: 'string' } } } }],
    ['`anyOf`: two or more sets of one or more paths, each to a declared argument (a parameter, or a key of its object `type`), none a `required` parameter', { get: { method: 'POST', path: '/p', anyOf: [['email'], ['emial']], params: { email: { in: 'body', type: 'string' } } } }],
    ['`anyOf`: two or more sets of one or more paths, each to a declared argument (a parameter, or a key of its object `type`), none a `required` parameter', { get: { method: 'POST', path: '/p', anyOf: [['email'], ['phone']], params: { email: { in: 'body', type: 'string' }, phone: { in: 'body', type: 'string', required: true } } } }],
  ] as const).map(([rule, operations]): [Rule, Entry] => [rule, defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], operations })]),
  ...([
    [PLACED, { get: { path: '/items', params: { q: { in: 'query', type: 'string', segments: true } } } }],
    [PLACED, { add: { method: 'POST', path: '/items', params: { file: { in: 'body', type: { content: 'bytes' } } } } }],
    [BYTES_PLACED, { get: { path: '/items', result: { content: 'bytes' } } }],
    [BYTES_PLACED, { get: { path: '/items', result: ['bytes'] } }],
    [BYTES_PLACED, { list: { path: '/items', paging: 'cursor', result: 'bytes' } }],
    [BYTES_PLACED, { get: { path: '/items', records: 'items', result: 'bytes' } }],
    [BYTES_PLACED, { me: { graphql: 'query { me { id } }', result: 'bytes' } }],
    [LINK_PLACED, { get: { path: '/items', result: { url: 'string' }, link: 'url' } }],
    [LINK_PLACED, { get: { path: '/items', link: true } }],
    [LINK_PLACED, { get: { path: '/items', result: 'bytes', link: 'files.0.url' } }],
    [LINK_PLACED, { get: { path: '/items', result: 'bytes', link: 'url', notFound: 'null' } }],
    [NO_CONTENT_RESULT, { get: { path: '/items', result: 'bytes', link: 'url', noContent: 'null' } }],
    [HEAD_PLACED, { head: { method: 'HEAD', path: '/items', result: 'bytes', link: 'url' } }],
    [BYTES_PLACED, { add: { method: 'POST', kind: 'write', path: '/items', result: 'bytes' } }],
    [BYTES_PLACED, { remove: { method: 'DELETE', path: '/items', result: 'bytes' } }],
    [BYTES_PLACED, { add: { method: 'POST', path: '/items', paging: 'cursor', params: { file: { in: 'body', type: 'bytes', required: true } } } }],
    [MULTIPART_PLACED, { add: { method: 'POST', path: '/items', paging: 'cursor', multipart: true, params: { file: { in: 'form', type: 'bytes', required: true } } } }],
    [MULTIPART_PLACED, { get: { path: '/items', multipart: true } }],
    [MULTIPART_PLACED, { me: { graphql: 'mutation { me { id } }', multipart: true } }],
    [MULTIPART_PLACED, { add: { method: 'POST', path: '/items', multipart: true, json: true } }],
    [MULTIPART_PLACED, { add: { method: 'POST', path: '/items', multipart: true, params: { q: { in: 'body', type: 'string' } } } }],
    [MULTIPART_PLACED, { add: { method: 'POST', kind: 'read', path: '/items', multipart: true } }],
    [MULTIPART_PLACED, { add: { method: 'POST', path: '/items', multipart: true, params: { 'a name': { in: 'form', type: 'string' } } } }],
    [PLACED, { add: { method: 'POST', path: '/items', params: { file: { in: 'form', type: 'bytes' } } } }],
    [PLACED, { add: { method: 'POST', path: '/items', params: { file: { in: 'body', type: 'bytes' }, name: { in: 'body', type: 'string' } } } }],
    [PLACED, { add: { method: 'POST', kind: 'read', path: '/items', params: { file: { in: 'body', type: 'bytes' } } } }],
    [PLACED, { add: { method: 'POST', path: '/items', params: { file: { in: 'body', type: 'bytes', nullable: true } } } }],
    [PLACED, { add: { method: 'POST', path: '/items', multipart: true, params: { file: { in: 'form', type: 'bytes', nullable: true } } } }],
    [MULTIPART_PLACED, { add: { method: 'POST', path: '/items', multipart: true, params: { file: { in: 'body', type: 'bytes' } } } }],
    [JSON_PLACED, { add: { method: 'POST', path: '/items', json: true, params: { file: { in: 'body', type: 'bytes' } } } }],
    [PLACED, { add: { method: 'POST', path: '/items', multipart: true, params: { file: { in: 'form', type: { inner: 'bytes' } } } } }],
  ] as const).map(([rule, operations]): [Rule, Entry] => [rule, { ...key, auth: [{ kind: 'key' }], fields: [secret], operations }]),
  [LINK_PLACED, { ...key, auth: [{ kind: 'key' }], fields: [secret], http: { ...key.http, xml: true }, operations: { get: { path: '/items', result: 'bytes', link: 'url' } } }],
  ...([
    ["no `webhook.prefix` beside `webhook.part`", { kind: 'hmac', header: 'stripe-signature', part: 'v1', prefix: 'v1=' }],
    ["no `webhook.between` character in a `webhook.part` or `webhook.timestamp.part` name", { kind: 'hmac', header: 'paddle-signature', part: 'h;1', between: ';' }],
    ["no `webhook.between` character in a `webhook.part` or `webhook.timestamp.part` name", { kind: 'hmac', header: 'paddle-signature', part: 'h1', between: ';',
      signed: '{timestamp}:{body}', timestamp: { part: 't;s' } }],
    ["a `webhook.timestamp.part` only beside `webhook.part`", { kind: 'hmac', header: 'stripe-signature', signed: '{timestamp}.{body}',
      timestamp: { part: 't' } }],
    ['`{timestamp}` in `webhook.signed` exactly when a `webhook.timestamp` is read from a header or a part', { kind: 'hmac', header: 'x-signature', signed: '{timestamp}.{body}' }],
    ['`{body}` in `webhook.signed` (left out, `signed` is the body)', { kind: 'hmac', header: 'x-signature', signed: '{timestamp}', timestamp: { header: 'x-t' } }],
    ['`{body}` in `webhook.signed` (left out, `signed` is the body)', { kind: 'ed25519', header: 'x-signature-ed25519', signed: '{timestamp}{url}',
      timestamp: { header: 'x-t' } }],
    ["a `webhook.timestamp` read apart from the signature (another `part`, another header)", { kind: 'hmac', header: 'stripe-signature',
      signed: '{timestamp}.{body}', part: 'v1', timestamp: { part: 'v1' } }],
    ["a `webhook.timestamp` read apart from the signature (another `part`, another header)", { kind: 'ed25519', header: 'x-signature-ed25519',
      signed: '{timestamp}{body}', timestamp: { header: 'x-signature-ed25519' } }],
    ['`{timestamp}` in `webhook.signed` exactly when a `webhook.timestamp` is read from a header or a part', { kind: 'hmac', header: 'x-signature', timestamp: { header: 'x-t' } }],
    ['`{timestamp}` in `webhook.signed` exactly when a `webhook.timestamp` is read from a header or a part', { kind: 'hmac', header: 'x-signature',
      signed: '{timestamp}.{body}', timestamp: { path: 'sent_at' } }],
    ['`{timestamp}` in `webhook.signed` exactly when a `webhook.timestamp` is read from a header or a part', { kind: 'ed25519', header: 'x-signature-ed25519',
      signed: '{timestamp}{body}', timestamp: { path: 'sent_at', unit: 'iso8601' } }],
    ['`{timestamp}` in `webhook.signed` exactly when a `webhook.timestamp` is read from a header or a part', { kind: 'ed25519', header: 'x-signature-ed25519',
      signed: '{body}', timestamp: { header: 'x-t' } }],
    ['a `webhook.challenge.echo` with no `.` (a top-level key of the body)', { kind: 'ed25519', header: 'x-signature-ed25519',
      challenge: { when: { path: 'type', equals: 1 }, echo: 'a.b' } }],
    [BODY_THEN_UNCHECKED, { kind: 'hmac', header: 'x-bamboohr-signature', signed: '{body}{timestamp}', timestamp: { header: 'x-bamboohr-timestamp', unchecked: true } }],
    [BODY_THEN_UNCHECKED, { kind: 'hmac', header: 'x-signature', part: 'v1', signed: 'v1:{body}{timestamp}', timestamp: { part: 't', unchecked: true } }],
    ...(['{body}0{timestamp}', '{timestamp}0{body}', '{url}{timestamp}.{body}', '{timestamp}{method}{body}', '{timestamp}{body}{url}', '{timestamp}{body}0{method}'] as const).map(signed =>
      [BODY_THEN_UNCHECKED, { kind: 'hmac', header: 'x-signature', signed, timestamp: { header: 'x-t', unchecked: true } }] as const),
    ...(['{url}.{timestamp}.{body}', '{body}:{timestamp}:{method}'] as const).map(signed =>
      [ONE_SIDE, { kind: 'hmac', header: 'x-signature', signed, timestamp: { header: 'x-t', unchecked: true } }] as const),
    ...([{ header: 'x-t' }, { header: 'x-t', unit: 'epochMs' }, { part: 't', unit: 'iso8601' }] as const).map(timestamp =>
      [ONE_SIDE, { kind: 'hmac', header: 'x-signature', part: 'v1', signed: '{url}.{timestamp}.{body}', timestamp }] as const),
    [ONE_SIDE, { kind: 'hmac', header: 'x-signature', signed: '{url}{timestamp}{body}', timestamp: { header: 'x-t' } }],
    [ONE_SIDE, { kind: 'ed25519', header: 'x-signature-ed25519', signed: '{url}{timestamp}{body}', timestamp: { header: 'x-t' } }],
    [DELIVERY_SIGNED, { kind: 'hmac', header: 'x', deliveryId: { header: 'x-id' } }],
    [DELIVERY_SIGNED, { kind: 'ed25519', header: 'x-signature-ed25519', deliveryId: { header: 'x-id' } }],
    ['`{body}` in `webhook.signed` (left out, `signed` is the body)', { kind: 'publicKey', header: 'x-sig', algorithm: 'rsa-sha256', signed: '{timestamp}.{url}', timestamp: { header: 'x-t' } }],
    ['`{timestamp}` in `webhook.signed` exactly when a `webhook.timestamp` is read from a header or a part', { kind: 'publicKey', header: 'x-sig', algorithm: 'rsa-sha256', timestamp: { header: 'x-t' } }],
    ['`{timestamp}` in `webhook.signed` exactly when a `webhook.timestamp` is read from a header or a part', { kind: 'publicKey', header: 'x-sig', algorithm: 'rsa-sha256', signed: '{timestamp}.{body}' }],
    ["a `webhook.timestamp` read apart from the signature (another `part`, another header)", { kind: 'publicKey', header: 'x-sig', algorithm: 'rsa-sha256', signed: '{timestamp}.{body}', timestamp: { header: 'x-sig' } }],
    [ONE_SIDE, { kind: 'publicKey', header: 'x-sig', algorithm: 'rsa-sha256', signed: '{url}{timestamp}{body}', timestamp: { header: 'x-t' } }],
    [DELIVERY_SIGNED, { kind: 'publicKey', header: 'x-sig', algorithm: 'rsa-sha256', deliveryId: { header: 'x-id' } }],
    [KEY_ID_APART, { kind: 'publicKey', header: 'x-sig', algorithm: 'rsa-sha256', keyId: 'x-sig' }],
    [KEY_ID_APART, { kind: 'publicKey', header: 'x-sig', algorithm: 'rsa-sha256', signed: '{timestamp}.{body}', timestamp: { header: 'x-t' }, keyId: 'x-t' }],
    ...([{ kind: 'hmac', header: 'x-front-signature', signed: '{timestamp}:{body}', timestamp: { header: 'x-front-request-timestamp', unit: 'epochMs' },
      challenge: { echo: { header: 'x-front-signature' }, text: true } },
    { kind: 'hmac', header: 'x-front-signature', signed: '{timestamp}:{body}', timestamp: { header: 'x-front-request-timestamp', unit: 'epochMs' },
      challenge: { echo: { header: 'x-front-request-timestamp' }, text: true } },
    { kind: 'ed25519', header: 'x-signature-ed25519', challenge: { echo: { header: 'x-signature-ed25519' }, text: true } },
    { kind: 'basic', challenge: { echo: { header: 'authorization' }, text: true } },
    { kind: 'standard', challenge: { echo: { header: 'svix-timestamp' }, text: true } }] as const)
      .map((webhook): [Rule, Webhook] => ["a `webhook.challenge.echo` header apart from the webhook's signature and timestamp headers", webhook]),
  ] as const).map(([rule, webhook]): [Rule, Entry] => [rule, defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], webhook })]),
  ...([{ status: 200, path: 'type', equals: 1 }, { header: 'x-type', equals: '1' }, { path: 'type', detail: 'ping' }, { equals: 1 }] as const)
    .map((when): [Rule, Entry] => ["a `webhook.challenge.when` with no `status` or `detail`, reading a body `path` when `echo` is one (a query or a header may leave `when` out)",
      defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret],
        webhook: { kind: 'ed25519', header: 'x-signature-ed25519', challenge: { when, echo: 'type' } } })]),
  // (A body `echo` without `when` does not compile.)
  ...([{ echo: { query: 'challenge' }, when: { status: 200, header: 'x-challenge' }, text: true },
    { echo: { query: 'challenge' }, when: { path: 'type', detail: 'ping' }, text: true, unsigned: true }] as const)
    .map((challenge): [Rule, Entry] => ["a `webhook.challenge.when` with no `status` or `detail`, reading a body `path` when `echo` is one (a query or a header may leave `when` out)",
      defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], webhook: { kind: 'standard', challenge } })]),
  ...([{ kind: 'page', send: { query: 'page' } }, { kind: 'offset', send: { query: 'offset' } }, { kind: 'last', next: 'id', send: { query: 'after' } }] as const)
    .map((shape): [Rule, Entry] => [OPTIONAL_RECORDS, defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], paging: { list: { ...shape, list: 'data.items' } },
      operations: { 'items.list': { docs: 'https://k.test/docs/items', path: '/items', paging: 'list', records: 'data.items', result: { data: { 'items?': [{ id: 'string' }] } } } } })]),
  ["an operation on a `page`, `offset` or `last` shape whose `records` is the shape's `list` (both left out for a list at the answer's top level)", defineProvider({ ...key,
    auth: [{ kind: 'key' }], fields: [secret], paging: { page: { kind: 'page', send: { query: 'page' }, list: 'items' } },
    operations: { 'items.list': { docs: 'https://k.test/docs/items', path: '/items', paging: 'page', records: 'result.items',
      result: { result: { items: [{ id: 'string' }] } } } } })],
  ["an operation on a `page`, `offset` or `last` shape whose `records` is the shape's `list` (both left out for a list at the answer's top level)", defineProvider({ ...key,
    auth: [{ kind: 'key' }], fields: [secret], paging: { offset: { kind: 'offset', send: { body: 'offset' }, list: 'data' } },
    operations: { 'items.list': { docs: 'https://k.test/docs/items', method: 'POST', kind: 'read', path: '/items', paging: 'offset',
      result: { data: [{ id: 'string' }] } } } })],
  ["an operation on a `page`, `offset` or `last` shape whose `records` is the shape's `list` (both left out for a list at the answer's top level)", defineProvider({ ...key,
    auth: [{ kind: 'key' }], fields: [secret], paging: { page: { kind: 'page', send: { query: 'page' } } },
    operations: { 'items.list': { docs: 'https://k.test/docs/items', path: '/items', paging: 'page', records: 'items', result: { items: [{ id: 'string' }] } } } })],
  ["an operation on a `page`, `offset` or `last` shape whose `records` is the shape's `list` (both left out for a list at the answer's top level)", defineProvider({ ...key,
    auth: [{ kind: 'key' }], fields: [secret], paging: { last: { kind: 'last', next: 'id', send: { query: 'after' }, list: 'data' } },
    operations: { 'items.list': { docs: 'https://k.test/docs/items', path: '/items', paging: 'last', records: 'items',
      result: { data: [{ id: 'string' }], items: [{ id: 'string' }] } } } })],
  ...([[{ kind: 'page', send: { query: 'page' } }, 'page', 'query'], [{ kind: 'cursor', next: 'next', send: { body: 'cursor' } }, 'cursor', 'body'],
    [{ kind: 'offset', send: { query: 'offset' } }, 'offset', 'query'], [{ kind: 'cursor', next: 'next', send: { body: 'cursor' } }, 'q', 'form'],
    [{ kind: 'last', next: 'id', send: { query: 'after' } }, 'after', 'query'], [{ kind: 'last', next: 'id', send: { body: 'after' } }, 'q', 'form'],
    [{ kind: 'cursor', next: 'next', send: { body: 'pagination.cursor' } }, 'pagination', 'body']] as const)
    .map(([shape, name, place]): [Rule, Entry] => ["no `operations[].params` entry in the place its paging shape's `send` writes (the walk sends it), and no `form` one beside a `send.body`",
      defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], paging: { list: shape },
        operations: { 'items.list': { docs: 'https://k.test/docs/items', method: 'POST', kind: 'read', path: '/items', paging: 'list',
          params: { [name]: { in: place, type: 'integer' } } } } })]),
  ["no `operations[].params` entry in the place its paging shape's `send` writes (the walk sends it), and no `form` one beside a `send.body`",
    defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], paging: { list: { kind: 'cursor', next: 'next', send: { body: 'pagination.cursor' } } },
      operations: { 'items.list': { docs: 'https://k.test/docs/items', method: 'POST', kind: 'read', path: '/items', paging: 'list',
        params: { pagination: { in: 'body', type: { 'cursor?': 'string', 'page_size?': 'integer' } } } } } })],
  [FIRST_PAGE_PAGED, defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret],
    operations: { 'items.list': { docs: 'https://k.test/docs/items', path: '/items', params: { q: { in: 'query', type: 'string', firstPage: true } } } } })],
  ...(['header', 'form'] as const).map((place): [Rule, Entry] => [FIRST_PAGE_PLACE, defineProvider({ ...key,
    auth: [{ kind: 'key' }], fields: [secret], paging: { list: { kind: 'cursor', next: 'next', send: { query: 'after' } } },
    operations: { 'items.list': { docs: 'https://k.test/docs/items', method: 'POST', kind: 'read', path: '/items', paging: 'list',
      params: { q: { in: place, type: 'string', firstPage: true } } } } })]),
  ...['/items?filter=default', '/items?sort=current?&filter=default'].map((path): [Rule, Entry] => [FIRST_PAGE_PLACE, defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret],
    paging: { list: { kind: 'cursor', next: 'next', send: { query: 'after' } } },
    operations: { 'items.list': { docs: 'https://k.test/docs/items', path, paging: 'list', params: { filter: { in: 'query', type: 'string', firstPage: true } } } } })]),
  [FIRST_PAGE_PLACE, defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], paging: { list: { kind: 'cursor', next: 'next', send: { query: 'after' } } },
    operations: { 'items.get': { docs: 'https://k.test/docs/items', path: '/items/{q}', paging: 'list', params: { q: { in: 'path', type: 'string', required: true, firstPage: true } } } } })],
  [FIRST_PAGE_PLACE, defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], paging: { list: { kind: 'cursor', next: 'next', send: { variables: 'after' } } },
    operations: { 'items.list': { docs: 'https://k.test/docs/items', graphql: 'query T($q: String) { t(q: $q) { id } }', paging: 'list',
      params: { q: { in: 'variables', type: 'string', firstPage: true } } } } })],
  ...([{ kind: 'linkHeader' }, { kind: 'nextUrl', next: 'next' }] as const).map((shape): [Rule, Entry] => [FIRST_PAGE_SEND, defineProvider({ ...key,
    auth: [{ kind: 'key' }], fields: [secret], paging: { list: shape },
    operations: { 'items.list': { docs: 'https://k.test/docs/items', path: '/items', paging: 'list', params: { q: { in: 'query', type: 'string', firstPage: true } } } } })]),
  // A bound with no place on every page: a parameter the operation lacks, one in its path, a header, another type, an
  // `enum`, a first page's only, a dotted body name; one a full pass cannot leave out; a list a change shifts, by page
  // number, by offset or behind a link; no list at all.
  ...([['cursor', 'changed_since'], ['cursor', 'id'], ['cursor', 'token'], ['cursor', 'version'], ['cursor', 'order'], ['cursor', 'first'],
    ['posted', 'a.b'], ['cursor', 'needed'], ['offset', 'updated_since'], ['page', 'updated_since'], ['next', 'updated_since'], ['link', 'updated_since']] as const)
    .map(([paging, param]): [Rule, Entry] => [SINCE_PLACED, defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret],
      paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'after' } }, posted: { kind: 'cursor', next: 'next', send: { body: 'after' } },
        offset: { kind: 'offset', send: { query: 'offset' }, list: 'items' }, page: { kind: 'page', send: { query: 'page' }, list: 'items' },
        next: { kind: 'nextUrl', next: 'next' }, link: { kind: 'linkHeader' } },
      operations: { 'items.list': { docs: 'https://k.test/docs/items', method: paging === 'posted' ? 'POST' : 'GET', kind: 'read', path: '/items/{id}', paging, records: 'items',
        since: { param }, params: { id: { in: 'path', type: 'string', required: true }, token: { in: 'header', type: 'string' }, version: { in: 'query', type: 'integer' },
          order: { in: 'query', type: 'string', enum: ['asc', 'desc'] }, first: { in: 'query', type: 'string', firstPage: true },
          needed: { in: 'query', type: 'string', required: true },
          updated_since: { in: 'query', type: 'string' }, ...paging === 'posted' && { 'a.b': { in: 'body', type: 'string' } } },
        result: { items: [{ id: 'string' }] } } } })]),
  [SINCE_PLACED, defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], operations: { 'items.list': { docs: 'https://k.test/docs/items', path: '/items',
    records: 'items', since: { param: 'updated_since' }, params: { updated_since: { in: 'query', type: 'string' } }, result: { items: [{ id: 'string' }] } } } })],
  // The mark on a list the walk pages itself: refused where it stands, and it lets no `since` through on a page number or
  // an offset.
  ...([['cursor', { kind: 'cursor', next: 'next', send: { query: 'after' } }], ['page', { kind: 'page', send: { query: 'page' }, list: 'items' }],
    ['offset', { kind: 'offset', send: { query: 'offset' }, list: 'items' }], ['last', { kind: 'last', next: 'id', send: { query: 'after' }, list: 'items' }]] as const)
    .flatMap(([kind, shape]): [Rule, Entry][] => {
      const entry = defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], paging: { marked: { ...shape, linkCursor: true } as unknown as Paging },
        operations: { 'items.list': { docs: 'https://k.test/docs/items', path: '/items', paging: 'marked', records: 'items', since: { param: 'updated_since' },
          params: { updated_since: { in: 'query', type: 'string' } }, result: { items: [{ id: 'string' }] } } } });
      return [[LINK_CURSOR_PLACED, entry], ...kind === 'page' || kind === 'offset' ? [[SINCE_PLACED, entry] as [Rule, Entry]] : []];
    }),
  ...([[{ kind: 'cursor', next: 'next', send: { query: 'after' } }, { graphql: 'query T($after: String) { t(after: $after) { id } }' }],
    [{ kind: 'nextUrl', next: 'next' }, { graphql: 'query T { t { id } }' }],
    [{ kind: 'cursor', next: 'next', send: { variables: 'after' } }, { method: 'POST', path: '/items' }]] as const)
    .map(([shape, op]): [Rule, Entry] => [PAGING_PLACED, defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], paging: { list: shape },
      operations: { 'items.list': { docs: 'https://k.test/docs/items', kind: 'read', paging: 'list', ...op } } })]),
  ...([
    [{ authorizeUrl: 'https://{host}/authorize', tokenUrl: 'https://{host}/token' }, { baseUrl: 'https://api.k.test' }],
    [{ authorizeUrl: 'https://{host}/authorize', tokenUrl: 'https://k.test/token' }, { baseUrl: 'https://{host}/api' }],
    [{ authorizeUrl: 'https://{host}/authorize', tokenUrl: 'https://{host}/token' }, { baseUrl: 'https://{host}/api', bases: { cloud: 'https://cloud.k.test' } }],
  ] as const).map(([urls, http]): [Rule, Entry] => [HOST_SPLIT, defineProvider({ ...oauth2, scopes: { default: [] },
    fields: [{ name: 'host', title: 'Host' }], auth: [{ kind: 'oauth2', ...urls }], http: { ...http, host: '*' } })]),
  // A typed host in the OAuth 2 URLs alone needs the pattern too: they are filled by the base's rule.
  [HOST_PATTERN, defineProvider({ ...oauth2, scopes: { default: [] }, fields: [{ name: 'host', title: 'Host' }],
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://{host}/authorize', tokenUrl: 'https://{host}/token' }] })],
  ...(['https:///{region}/api', 'https://{region}@k.test', 'HTTPS://api.k.test', 'https://{region}/../api', 'https://{region}/a/./api', 'https://{region}/%2e%2e/api'] as const).map((baseUrl): [Rule, Entry] => [WELL_FORMED_URLS,
    defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret, { name: 'region', title: 'Region' }], http: { baseUrl, host: '*' } })]),
  [WELL_FORMED_URLS, defineProvider({ ...oauth2, scopes: { default: [] }, auth: [{ ...oauth2.auth[0], tokenUrl: 'https:///k.test/token' }] })],
  ...([{ baseUrl: 'https://k.test/graphql//' }, { baseUrl: 'https://k.test/graphql', bases: { admin: 'https://admin.k.test//' } }] as const)
    .map((http): [Rule, Entry] => [BASE_SLASHES, defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], http })]),
  ...([{ operations: { 'items.list': { docs: 'https://k.test/docs/items', path: '' } } }, { identify: { request: {}, id: 'id' } },
    { scopes: { default: [] }, revoke: { request: { method: 'POST' } } }] as const).map((part): [Rule, Entry] => [BASE_SLASH_GRAPHQL,
    defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], http: { baseUrl: 'https://k.test/graphql/' }, ...part })]),
  ...(['https://api.k.test:8443/v1', 'https://api.k.test:443'] as const).map((baseUrl): [Rule, Entry] => [LITERAL_PORT,
    defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], http: { baseUrl } })]),
  [LITERAL_PORT, defineProvider({ ...oauth2, scopes: { default: [] }, auth: [{ ...oauth2.auth[0], tokenUrl: 'https://k.test:8443/token' }] })],
  ...(['h.k.test:8443', 'h.k.test/kit', 'h.k.test:8443/kit'] as const).map((fallback): [Rule, Entry] => [LITERAL_PORT, defineProvider({ ...key,
    auth: [{ kind: 'key' }], fields: [{ name: 'host', title: 'Host', default: fallback }, secret], http: { baseUrl: 'https://{host}/api', host: '*' } })]),
  // A fixed token URL beside a typed base: the token it gives would go to any host typed.
  [HOST_SPLIT, defineProvider({ ...tokened, fields: [...tokened.fields, { name: 'host', title: 'Host' }], http: { baseUrl: 'https://{host}/api', host: '*' } })],
  // A key on a typed host beside a fixed second base: the key would go to that other host.
  [HOST_SPLIT, defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret, { name: 'host', title: 'Host' }],
    http: { baseUrl: 'https://{host}/api', host: '*', bases: { cloud: 'https://cloud.k.test' } } })],
  [OAUTH_READS, defineProvider({ ...key, fields: [secret, { name: 'email', title: 'Email' }], scopes: { default: [] },
    auth: [oauth2.auth[0], { kind: 'key', send: { basic: ['{email}', '{apiKey}'] } }] })],
  ...(['https://k.test/{apiKey}/token', 'https://k.test/{site}/token'] as const).map((tokenUrl): [Rule, Entry] => [OAUTH_PLAIN_URLS,
    defineProvider({ ...oauth2, scopes: { default: [] }, fields: [secret], save: { site: 'site' }, identify: { request: { path: '/me' } },
      auth: [{ ...oauth2.auth[0], tokenUrl }] })]),
  // The compiler refuses these through `defineProvider`; they are entries read as data.
  ['an `operations[].paging` name declared in `paging`', { ...key, auth: [{ kind: 'key' }], fields: [secret],
    operations: { list: { path: '/items', paging: 'cursor' } } }],
  ["a required `in: 'path'` parameter for every {name} in an operation's `path`", { ...key, auth: [{ kind: 'key' }], fields: [secret],
    operations: { get: { path: '/items/{id}', params: { id: { in: 'query', type: 'string', required: true } } } } }],
  ["a required `in: 'path'` parameter for every {name} in an operation's `path`", { ...key, auth: [{ kind: 'key' }], fields: [secret],
    operations: { get: { path: '/items/{id}', params: { id: { in: 'path', type: 'string' } } } } }],
  ['`operations` ids a client can hold (no empty segment, no dotted prefix of another, not json, request, paginate or then)', { ...key, auth: [{ kind: 'key' }], fields: [secret],
    operations: { 'request.create': { method: 'POST', path: '/requests' } } }],
  ['`operations` ids a client can hold (no empty segment, no dotted prefix of another, not json, request, paginate or then)', { ...key, auth: [{ kind: 'key' }], fields: [secret],
    operations: { then: { path: '/then' } } }],
  ...[{ defaultWaitMs: 30_000, maxWaitMs: 10_000 }, { defaultWaitMs: 90_000 }, { maxWaitMs: 500 }].map((retry): [Rule, Entry] => [RETRY_DEFAULT,
    defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], http: { ...key.http, retry } })]),
  [RETRY_ONLY_STATED, defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret],
    http: { ...key.http, retry: { onlyStated: true, defaultWaitMs: 5000 } } })],
  // A host the token answer names: never any host, never beside a typed one, and in no URL sent before the answer exists.
  [ANY_HOST, defineProvider({ ...named, http: { ...named.http, host: '*' } })],
  [HOST_PATTERN, defineProvider({ ...named, http: { baseUrl: named.http.baseUrl } })],
  [HOST_SPLIT, defineProvider({ ...named, fields: [{ name: 'region', title: 'Region' }], http: { ...named.http, baseUrl: 'https://{host}.{region}/api' } })],
  ...(['authorizeUrl', 'tokenUrl'] as const).map((part): [Rule, Entry] => [OAUTH_PLAIN_URLS,
    defineProvider({ ...named, auth: [{ ...named.auth[0], [part]: 'https://{host}/oauth' }] })]),
  [OAUTH_PLAIN_URLS, defineProvider({ ...named, revoke: { url: 'https://{host}/oauth/revoke', token: ['refresh'] } })],
  // A named host is the base's whole host: composed into another, it is typed, so split from the fixed sign-in URLs.
  ...['https://api-{host}.k.test/api', 'https://{host}.k.test/api'].map((baseUrl): [Rule, Entry] => [HOST_SPLIT,
    defineProvider({ ...named, http: { ...named.http, baseUrl } })]),
  [HOST_SPLIT, defineProvider({ ...named, auth: [{ ...named.auth[0], refreshUrl: 'https://auth.{host}/token' }] })],
  // A chosen host is a URL's whole host: composed into another or beside a typed placeholder, it splits.
  [HOST_SPLIT, defineProvider({ ...oauth2, scopes: { default: [] }, fields: [{ name: 'region', title: 'Region', choices: ['eu', 'us'] }],
    http: { baseUrl: 'https://api.{region}.k.test', host: '*.k.test' } })],
  [HOST_SPLIT, defineProvider({ ...oauth2, scopes: { default: [] }, fields: [{ name: 'region', title: 'Region', choices: ['k.test'] }, { name: 'sub', title: 'Subdomain' }],
    http: { baseUrl: 'https://{sub}.{region}', host: '*.k.test' } })],
  // Beside a fixed second base: a call there could not keep the chosen base's origin.
  [HOST_SPLIT, defineProvider({ ...oauth2, scopes: { default: [] }, fields: [{ name: 'apiHost', title: 'Region', choices: ['api.k.test', 'api.eu.k.test'] }],
    http: { baseUrl: 'https://{apiHost}', host: ['api.k.test', 'api.eu.k.test'], bases: { auth: 'https://api.k.test/auth' } } })],
  // A paired host: on a field with choices that is plain and required, keyed by exactly its choices, each a bare host the
  // entry wrote, under a name no field, save key or engine name holds, only as a declared URL's whole host, never on `*`.
  ...([[{ choices: undefined, default: undefined }], [{ secret: true, default: undefined }], [{ optional: true, default: undefined }],
    [{ hosts: { webHost: { 'api.k.test': 'www.k.test' } } }], [{ hosts: { webHost: { ...REGION_HOSTS, 'api.us.k.test': 'www.us.k.test' } } }],
    [{ hosts: { webHost: { ...REGION_HOSTS, 'api.k.test': 'www.k.test:8443' } } }], [{ hosts: { webHost: { ...REGION_HOSTS, 'api.k.test': 'www.k.test/x' } } }],
    [{ hosts: { webHost: { ...REGION_HOSTS, 'api.k.test': 'WWW.K.TEST' } } }], [{ hosts: { webHost: { ...REGION_HOSTS, 'api.k.test': '127.0.0.1' } } }],
    ...['clientId', 'clientSecret', 'appKey', 'token', 'apiHost'].map(name => [{ hosts: { [name]: REGION_HOSTS } }]),
  ] as const).map(([part]): [Rule, Entry] => [PAIRED_HOSTS, { ...paired, fields: [{ ...region, ...part }] } as Entry]),
  [PAIRED_HOSTS, { ...paired, save: { webHost: 'tokenAnswer.web' } }],
  [PAIRED_HOSTS, { ...paired, http: { ...paired.http, host: '*' } }],
  ...(['https://x.{webHost}/authorize', 'https://k.test/{webHost}/authorize', 'https://{webHost}:8443/authorize'] as const).map((authorizeUrl): [Rule, Entry] =>
    [PAIRED_HOSTS, { ...paired, auth: [{ ...paired.auth[0], authorizeUrl }] }]),
  [PAIRED_HOSTS, { ...paired, http: { ...paired.http, headers: { 'x-web': '{webHost}' } } }],
  // A paired host whose value `http.host` refuses.
  ["`fields[].choices` and `default` that fill every declared URL to a host `http.host` takes", { ...paired, fields: [{ ...region,
    hosts: { webHost: { ...REGION_HOSTS, 'api.eu.k.test': 'evil.test' } } }] }],
  // A paired host counts as its field's: a second field choosing another host is a second chosen host.
  [ONE_CHOSEN_HOST, { ...paired, fields: [region, { name: 'loginHost', title: 'Login', choices: ['login.k.test'] }],
    auth: [{ ...paired.auth[0], tokenUrl: 'https://{loginHost}/token' }], http: { ...paired.http, host: [...paired.http.host, 'login.k.test'] } }],
  // A typed site beside fixed hosts: never on `*`, never a fixed token URL beside a typed base, never two typed fields.
  [HOST_SPLIT, defineProvider({ ...site, http: { ...site.http, host: '*' } })],
  [HOST_SPLIT, defineProvider({ ...site, auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.k.test/authorize', tokenUrl: 'https://login.k.test/token' }],
    http: { baseUrl: 'https://{v}.k.test/api', host: '*.k.test' } })],
  [HOST_SPLIT, defineProvider({ ...site, fields: [{ name: 'v', title: 'Site' }, { name: 'w', title: 'Org' }],
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://{w}.k.test/authorize', tokenUrl: 'https://{w}.k.test/token' }], http: { baseUrl: 'https://{v}.k.test', host: '*.k.test' } })],
  // A closed list names its hosts: the address guard's `*` is for a host a person types.
  [ANY_HOST, defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret, { name: 'region', title: 'Region', choices: ['api.k.test'] }],
    http: { baseUrl: 'https://{region}', host: '*' } })],
  ...['{secretAccessKey}', 'AK{accessKeyId}', '{accessKeyId}{region}', 'KITACCESSKEY'].map((accessKey): [Rule, Entry] => [SIGV4_ACCESS_KEY,
    defineProvider({ ...s3, auth: [{ kind: 'key', send: { sigv4: { ...s3.auth[0].send.sigv4, accessKey } } }] })]),
  ...['{secretAccessKey}', '{region}-{accessKeyId}', 'FR-PAR', 'fr par', 'fr-par/x', '{account}'].map((region): [Rule, Entry] => [SIGV4_REGION,
    defineProvider({ ...s3, save: { account: 'id' }, auth: [{ kind: 'key', send: { sigv4: { ...s3.auth[0].send.sigv4, region } } }] })]),
  ...['authorization', 'host', 'x-amz-acl'].map((name): [Rule, Entry] => [SIGV4_SIGNED, defineProvider({ ...s3, http: { ...s3.http, headers: { [name]: 'private' } } })]),
  ...([{ in: 'header', name: 'x-amz-acl' }, { in: 'query', name: 'X-Amz-Signature' }] as const).map((param): [Rule, Entry] => [SIGV4_SIGNED,
    defineProvider({ ...s3, operations: { 'objects.list': { path: '/', params: { [param.name]: { in: param.in, type: 'string' } } } } })]),
  [SIGV4_SIGNED, defineProvider({ ...s3, operations: { 'objects.list': { path: '/?x-amz-credential=x' } } })],
  [SIGV4_SIGNED, defineProvider({ ...s3, identify: { request: { path: '/', query: { 'X-Amz-Date': 'x' } } } })],
  [SIGV4_SIGNED, defineProvider({ ...s3, paging: { list: { kind: 'cursor', next: 'R.Next', send: { query: 'X-Amz-Date' } } } })],
  [SIGV4_XML, defineProvider({ ...s3, http: key.http })],
  // Its payload hash would read the file before it is sent.
  ...([{ 'objects.create': { method: 'POST', kind: 'write', path: '/a', result: { R: 'string' },
    params: { file: { in: 'body', type: 'bytes', required: true } } } },
  { 'objects.create': { method: 'POST', kind: 'write', path: '/a', multipart: true, result: { R: 'string' }, params: { name: { in: 'form', type: 'string', required: true } } } }] as const)
    .map((operations): [Rule, Entry] => [SIGV4_BYTES, defineProvider({ ...s3, operations })]),
  // Every leaf is text, and a list of one is one element: a number or a boolean never equals one, an index reads nothing.
  ...([{ errors: { rules: [{ when: { path: 'Error.Retryable', equals: true }, code: 'unavailable' }] } }, { errors: { failed: { path: 'Error.Count', equals: 0 } } },
    { http: { ...s3.http, retry: { unless: [{ path: 'Error.Retryable', equals: false }] } } }, { http: { ...s3.http, rateLimit: { when: [{ status: 503, path: 'Error.Slow', equals: 1 }] } } },
    { identify: { ...s3.identify, rejectWhen: [{ path: 'Error.Denied', equals: true }] } },
    { identify: { ...s3.identify, id: 'R.Owner.0.ID' } }, { identify: { ...s3.identify, name: ['R.Name', 'R.Owners.1.Name'] } }, { save: { owner: '{R.Owner.0.ID}' } },
    { errors: { detail: ['Error.Code', 'Errors.0.Code'] } }, { errors: { rules: [{ when: { path: 'Error.0.Code', equals: 'SlowDown' }, code: 'unavailable' }] } },
    { paging: { list: { kind: 'cursor', next: 'R.Tokens.0', send: { query: 'token' } } } }, { operations: { 'objects.list': { path: '/', records: 'R.Contents.0' } } }] as const)
    .map((part): [Rule, Entry] => [XML_LEAVES, defineProvider({ ...s3, ...part })]),
  // A HEAD reads its headers; anything a body or a walk carries has no place there.
  ...([{ paging: 'list' }, { records: 'r' }, { json: true }, { multipart: true }, { params: { a: { in: 'body', type: 'string' } } }, { params: { a: { in: 'form', type: 'string' } } },
    { result: undefined }, { result: 'bytes' }, { result: ['string'] }, { result: { 'Content-Length': 'integer' } }, { result: { 'set-cookie?': 'string' } }, { noContent: 'null' },
    { result: { 'x-a': 'unknown' } }, { result: { 'x-a': 'number' } }, { result: { 'x-a': { b: 'string' } } }, { result: { 'x-a': 'fixed' } },
    ...['set-cookie2', 'authorization', 'proxy-authorization', 'www-authenticate', 'proxy-authenticate', 'location'].map(name => ({ result: { [`${name}?`]: 'string' } }))] as const)
    .map((part): [Rule, Entry] => [HEAD_PLACED, { ...key, auth: [{ kind: 'key' }], fields: [secret], paging: { list: { kind: 'cursor', next: 'n', send: { query: 'c' } } },
      operations: { 'objects.get': { docs: 'https://k.test/docs/o', method: 'HEAD', path: '/o', result: { 'content-length': 'integer' }, ...part } } } as Entry]),
  ...(['number'] as const).map((type): [Rule, Entry] => [XML_TEXT, defineProvider({ ...s3, operations: { 'objects.list': { path: '/',
    result: { ListBucketResult: { Contents: [{ Size: type }] } } } } })]),
  ...([['string'], { a: 'string', b: 'string' }] as const).map((result): [Rule, Entry] => [XML_TEXT, defineProvider({ ...s3, operations: { 'objects.list': { path: '/', result } } })]),
  ...([{ kind: 'cursor', next: 'a.next', more: 'a.more', send: { query: 'c' } }, { kind: 'nextUrl', next: 'a.next', more: 'a.more' }, { kind: 'page', send: { query: 'page' } },
    { kind: 'offset', send: { query: 'offset' } }, { kind: 'last', next: 'id', send: { query: 'after' } }] as const).map((shape): [Rule, Entry] => [XML_PAGING,
    defineProvider({ ...s3, paging: { list: shape } })]),
  // Every declared URL is filled with each choice: an authorize host `http.host` does not take is refused too.
  ["`fields[].choices` and `default` that fill every declared URL to a host `http.host` takes", defineProvider({ ...oauth2, scopes: { default: [] },
    fields: [{ name: 'region', title: 'Region', choices: ['login.k.test', 'login.k.example'] }],
    auth: [{ ...oauth2.auth[0], authorizeUrl: 'https://{region}/authorize' }], http: { ...key.http, host: 'login.k.test' } })],
  ...([
    [STORAGE_RESULT, { 'files.list': { docs: 'https://k.test/docs/files', path: '/files' } }],
    [STORAGE_RESULT, { 'folders.create': { docs: 'https://k.test/docs/folders', method: 'POST', path: '/folders', kind: 'write',
      params: { name: { in: 'body', type: 'string', required: true } } } }],
    [STORAGE_UNKNOWN, { 'files.get': { docs: 'https://k.test/docs/files', path: '/files/{id}', result: 'unknown',
      params: { id: { in: 'path', type: 'string', required: true } } } }],
    [STORAGE_UNKNOWN, { 'files.list': { docs: 'https://k.test/docs/files', path: '/files', result: { files: [{ id: 'string', 'metadata?': 'unknown' }] } } }],
    // Each word and ending, at the top, in a list's records and two objects down, in any letter case and with or without `?`.
    ...(['url', 'webUrl?', 'Download_URI', 'href', 'permalink', 'mediaLink', '@microsoft.graph.downloadUrl', 'downloads', 'preview?', 'thumbnails',
      'playback_ids', 'is_signed', 'shared?', 'embedCode', 'embed_url', 'embed_props', 'expiring_embed_link', 'embedded_link',
      '_Embedded'] as const).flatMap(name => [
      [STORAGE_LINK, { 'files.get': { docs: 'https://k.test/docs/files', path: '/files/{id}', result: { id: 'string', [name]: 'string' },
        params: { id: { in: 'path', type: 'string', required: true } } } }],
      [STORAGE_LINK, { 'files.list': { docs: 'https://k.test/docs/files', path: '/files', result: { data: { entries: [{ file: { [name]: 'string' } }] } } } }],
    ] as const),
    // `_embedded` holds an item's children: its records' keys are read as any record's, at every depth.
    [STORAGE_LINK, { 'files.get': { docs: 'https://k.test/docs/files', path: '/files/{id}', params: { id: { in: 'path', type: 'string', required: true } },
      result: { id: 'string', _embedded: { items: [{ preview: 'string' }] } } } }],
    [STORAGE_LINK, { 'files.list': { docs: 'https://k.test/docs/files', path: '/files', result: { '_embedded?': [{ name: 'string', files: [{ embed_url: 'string' }] }] } } }],
    // A container holds a record or a list of records: as a plain value it is a key that holds `embed`.
    [STORAGE_LINK, { 'files.get': { docs: 'https://k.test/docs/files', path: '/files/{id}', params: { id: { in: 'path', type: 'string', required: true } },
      result: { id: 'string', _embedded: 'string' } } }],
    [STORAGE_LINK, { 'files.list': { docs: 'https://k.test/docs/files', path: '/files', result: { _embedded: ['string'] } } }],
    // A write's answer names no link either, unless the upload ticket table lists that key for that write.
    [STORAGE_LINK, { 'uploads.create': { docs: 'https://k.test/docs/uploads', method: 'POST', path: '/uploads', kind: 'write', json: true,
      result: { id: 'string', url: 'string' } } }],
    [STORAGE_GUARD, { 'folders.create': { docs: 'https://k.test/docs/folders', method: 'POST', path: '/folders', kind: 'write', result: { id: 'string' },
      params: { name: { in: 'body', type: 'string', required: true }, autorename: { in: 'body', type: false } } } }],
    [STORAGE_GUARD, { 'files.create': { docs: 'https://k.test/docs/files', method: 'POST', path: '/files', kind: 'write', result: { id: 'string' },
      params: { options: { in: 'body', type: { path: 'string', 'mode?': 'add' }, required: true } } } }],
    [STORAGE_GUARD, { 'files.create': { docs: 'https://k.test/docs/files', method: 'POST', path: '/files', kind: 'write', result: { id: 'string' },
      params: { item: { in: 'body', type: { 'conflict?': { behavior: 'fail' } }, required: true } } } }],
    [STORAGE_GUARD, { 'files.create': { docs: 'https://k.test/docs/files', method: 'POST', path: '/files', kind: 'write', result: { id: 'string' },
      params: { items: { in: 'body', type: [{ name: 'string', 'replace?': false }], required: true } } } }],
    [STORAGE_GUARD, { 'files.create': { docs: 'https://k.test/docs/files', method: 'POST', path: '/files', kind: 'write', json: true, result: { id: 'string' },
      params: { 'if-none-match': { in: 'header', type: '*' } } } }],
    [STORAGE_GUARD, { 'files.create': { docs: 'https://k.test/docs/files', method: 'POST', path: '/files', kind: 'write', json: true, result: { id: 'string' },
      params: { replace: { in: 'query', type: '0' } } } }],
    [STORAGE_DOWNLOAD, { 'files.download': { docs: 'https://k.test/docs/files', path: '/files/{id}/content', result: { id: 'string' },
      params: { id: { in: 'path', type: 'string', required: true } } } }],
    [STORAGE_DOWNLOAD, { 'files.content': { docs: 'https://k.test/docs/files', path: '/files/{id}/content', result: 'bytes',
      params: { id: { in: 'path', type: 'string', required: true } } } }],
    [STORAGE_DELETE, { 'files.remove': { docs: 'https://k.test/docs/files', method: 'POST', path: '/files/delete', kind: 'delete', json: true, result: {} } }],
    [STORAGE_DELETE, { 'files.trash': { docs: 'https://k.test/docs/files', method: 'DELETE', path: '/files/{id}', kind: 'write', result: {},
      params: { id: { in: 'path', type: 'string', required: true } } } }],
    ...(['Dropbox-API-Select-User', 'dropbox-api-select-admin', 'As-User'] as const).map(name => [STORAGE_ACT_AS, { 'files.list': {
      docs: 'https://k.test/docs/files', path: '/files', result: { files: [{ id: 'string' }] }, params: { [name]: { in: 'header', type: 'string', required: true } } } }] as const),
  ] as const).map(([rule, operations]): [Rule, Entry] => [rule, defineProvider({ ...stored, operations })]),
  ...(['dropbox-api-select-user', 'dropbox-api-select-admin', 'as-user'] as const).map((name): [Rule, Entry] => [STORAGE_ACT_AS,
    defineProvider({ ...stored, http: { ...key.http, headers: { [name]: 'dbmid:fixed' } } })]),
  // A write however hidden, a method that writes declared a read, and a GraphQL text that is no query first.
  ...([
    { 'products.create': { docs: 'https://k.test/docs/p', method: 'POST', path: '/p', kind: 'write', json: true, result: { id: 'string' } } },
    { 'orders.cancel': { docs: 'https://k.test/docs/o', method: 'POST', path: '/o/{id}/cancel', kind: 'delete', params: idParam, result: { id: 'string' } } },
    { 'orders.search': { docs: 'https://k.test/docs/o', method: 'POST', path: '/o/search', result: { orders: [{ id: 'string' }] } } },
    ...(['PUT', 'PATCH', 'DELETE'] as const).map(method => ({ 'orders.get': { docs: 'https://k.test/docs/o', method, path: '/o/{id}', kind: 'read', params: idParam,
      result: { id: 'string' } } } as const)),
    { 'products.list': { docs: 'https://k.test/docs/p', graphql: 'query P { products { id } }', result: { products: [{ id: 'string' }] } } },
    { 'products.list': { docs: 'https://k.test/docs/p', graphql: 'query P { products { id } }', kind: 'write', result: { products: [{ id: 'string' }] } } },
    ...(['mutation P { productCreate { id } }', '  mutation { productCreate { id } }', '# a read\nmutation P { productCreate { id } }', ', mutation { a { id } }',
      'subscription S { orders { id } }', 'fragment F on Product { id } mutation P { productCreate { ...F } }', 'queryP { products { id } }']
      .map(graphql => ({ 'products.list': { docs: 'https://k.test/docs/p', graphql, kind: 'read', result: { products: [{ id: 'string' }] } } } as const))),
    // A write named by its verb, declared a read: the verb after the last dot is a read's.
    ...(['orders.cancel', 'orders.create', 'returns.approve'] as const).map(id => ({ [id]: { docs: 'https://k.test/docs/o', method: 'POST', path: '/o/{id}/act',
      kind: 'read', json: true, params: idParam, result: { id: 'string' } } } as const)),
    { 'orders.cancel': { docs: 'https://k.test/docs/o', path: '/o/{id}/cancel', kind: 'read', params: idParam, result: { id: 'string' } } },
  ] as const).map((operations): [Rule, Entry] => [ECOMMERCE_READS, defineProvider({ ...sold, operations })]),
  ...([
    { 'orders.list': { docs: 'https://k.test/docs/o', path: '/o' } },
    { 'orders.get': { docs: 'https://k.test/docs/o', path: '/o/{id}', params: idParam, result: 'unknown' } },
    { 'orders.list': { docs: 'https://k.test/docs/o', path: '/o', result: { orders: [{ id: 'string', 'shipping?': 'unknown' }] } } },
    { 'orders.get': { docs: 'https://k.test/docs/o', path: '/o/{id}', params: idParam, result: { id: 'string', detail: { lines: [{ meta: 'unknown' }] } } } },
    { 'shipments.get': { docs: 'https://k.test/docs/s', path: '/s/{id}/label', params: idParam, result: 'bytes' } },
    { 'orders.get': { docs: 'https://k.test/docs/o', path: '/o/{id}', params: idParam, result: 'string' } },
  ] as const).map((operations): [Rule, Entry] => [ECOMMERCE_RESULT, defineProvider({ ...sold, operations })]),
  // Each class of word, in any letter case and with or without `?`, at a record's top, two objects down and in a list.
  ...(['email', 'Email?', 'buyer_email', 'e-mail', 'emails', 'phone', 'phoneNumber?', 'mobile', 'Telephone', 'fax', 'address1', 'shippingAddress', 'addresses',
    'street', 'postal_code', 'zip', 'zipCode', 'zipcode', 'postcode', 'birth_date', 'dateOfBirth', 'birthday', 'birthdate', 'dob', 'identification',
    'tax_number', 'VATNumber', 'first_name', 'lastName', 'full-name', 'givenName?', 'family_name', 'middle_name', 'firstname', 'lastname', 'fullname',
    'givenname', 'familyname', 'middlename', 'surname', 'customer_name', 'buyerNickname', 'billing_city', 'shipping-country', 'recipientName',
    'receiver_state', 'destination_region', 'contactName', 'consumer_province', 'guest_name', 'reviewer_name', 'AuthorName', 'user_name', 'shipToCity',
    'customer_username', 'Customers_Name', 'emailaddress', 'buyeremail', 'phonenumber', 'mobile_phone'] as const)
    .flatMap(name => soldAtDepths(name).map((operations): [Rule, Entry] => [ECOMMERCE_CONTACT, defineProvider({ ...sold, operations })])),
  // A name or a place below a key naming a person, however far down, in a list or not.
  ...([{ customer: { name: 'string' } }, { 'buyer?': { profile: { nickname: 'string' } } }, { billing: { City: 'string' } }, { shipping: { 'country?': 'string' } },
    { shipTo: { state: 'string' } }, { recipients: [{ region: 'string' }] }, { reviewer: { username: 'string' } }, { user: { name: 'string' } },
    { Customers: [{ details: { province: 'string' } }] }, { address_to: { country: 'string' } }, { payer: { name: 'string' } },
    { payment: { detail: { payer: { name: 'string' } } } }] as const)
    .map((part): [Rule, Entry] => [ECOMMERCE_CONTACT, defineProvider({ ...sold, operations: { 'orders.list': { docs: 'https://k.test/docs/o', path: '/o',
      result: { orders: [{ id: 'string', ...part }] } } } })]),
  // The customers reads are `customers.list` and `customers.get` alone: no other id carries a contact.
  ...(['customers.search', 'customer.get', 'buyers.list', 'customers.listAll'] as const).map((id): [Rule, Entry] => [ECOMMERCE_CONTACT,
    defineProvider({ ...sold, operations: { [id]: { docs: 'https://k.test/docs/c', path: '/c', result: { customers: [{ id: 'string', email: 'string' }] } } } })]),
  ...(['card', 'credit_card', 'Cards?', 'cardBrand', 'pan', 'maskedPan', 'first6', 'first_6', 'firstSix', 'last4', 'last_4', 'lastFour', 'cvv', 'CVC', 'iban',
    'account_number', 'routingNumber', 'pin', 'unhashedPin', 'latitude', 'Longitude', 'lat', 'lng', 'gpsCoordinates', 'coordinates', 'geolocation', 'ip',
    'ip_address', 'browserIp', 'user_agent', 'userAgent', 'useragent', 'token', 'access_token', 'checkoutToken', 'cart_token', 'tokens', 'next_access_token',
    'secret', 'password', 'passwd', 'reset_password_token', 'session_id', 'magicLink', 'portal', 'customer_portal', 'checkout', 'checkout_id', 'qr_code',
    'secure_key', 'secureKey', 'order_key', 'status_page', 'hash', 'Hash?', 'url', 'URL', 'statusPageUrl', 'label_url', 'invoiceUrl', 'tracking_url', 'href',
    'uri', 'link', 'links', 'permalink', 'checkout_url', 'public_url', 'web_url', 'onlineStoreUrl', 'ccNumber', 'ccnumber', 'cardnumber', 'accesstoken',
    'trackingurl', 'labeluri', 'refreshtoken', 'authtoken', 'apitoken', 'sessiontoken', 'apiToken', 'tracking_link', 'invoiceLink'] as const)
    .flatMap(name => soldAtDepths(name).map((operations): [Rule, Entry] => [ECOMMERCE_NEVER, defineProvider({ ...sold, operations })])),
  // A page's token is paging words and `token` alone; a customers read is held to the same words.
  ...([{ pagination: { access_token: 'string' } }, { customer: { token: 'string' } }, { page: { session_token: 'string' } }, { cursor: { secret: 'string' } }] as const)
    .map((part): [Rule, Entry] => [ECOMMERCE_NEVER, defineProvider({ ...sold, operations: { 'orders.list': { docs: 'https://k.test/docs/o', path: '/o',
      result: { orders: [{ id: 'string' }], ...part } } } })]),
  [ECOMMERCE_NEVER, defineProvider({ ...sold, operations: { 'customers.list': { docs: 'https://k.test/docs/c', path: '/c',
    result: { customers: [{ id: 'string', email: 'string', 'card?': { last4: 'string' } }] } } } })],
  // `checkoutForms` passes only as the key holding a list's records: a checkout's link, id or token, or that key
  // anywhere else, is refused.
  ...(['checkout_url', 'checkoutId', 'checkout_token', 'checkoutForms'] as const)
    .flatMap(name => soldAtDepths(name, 'checkoutForms').map((operations): [Rule, Entry] => [ECOMMERCE_NEVER, defineProvider({ ...sold, operations })])),
  ...([{ checkoutForms: [{ id: 'string', checkoutId: 'string' }] }, { checkoutForms: [{ id: 'string' }], data: { checkoutForms: ['string'] } }] as const)
    .map((result): [Rule, Entry] => [ECOMMERCE_NEVER, defineProvider({ ...sold, operations: { 'checkoutForms.list': { docs: 'https://k.test/docs/o',
      path: '/o', records: 'checkoutForms', result } } })]),
  // A product's own page passes in a products read alone, below containers alone, and never as an access link.
  ...([{ 'onlineStorePreviewUrl?': 'string' }, { status_page_url: 'string' }, { downloads: [{ url: 'string' }] }, { label: { url: 'string' } },
    { images: [{ url: 'string' }] }, { product: { download: { web_url: 'string' } } }, { product: { tracking_url: 'string' } }, { variants: [{ checkout_url: 'string' }] },
    { public_url: 'string' }, { secure_url: 'string' }, { trackingurl: 'string' }] as const)
    .map((part): [Rule, Entry] => [ECOMMERCE_NEVER, defineProvider({ ...sold, operations: { 'products.get': { docs: 'https://k.test/docs/p', path: '/p/{id}',
      params: idParam, result: { id: 'string', ...part } } } })]),
  // In a list, a product's own page is inside its records or a shop: a link beside the records is no product's.
  ...([{ products: [{ id: 'string' }], url: 'string' }, { data: { products: [{ id: 'string' }], 'onlineStoreUrl?': 'string' } }] as const)
    .map((result): [Rule, Entry] => [ECOMMERCE_NEVER, defineProvider({ ...sold, operations: { 'products.list': { docs: 'https://k.test/docs/p', path: '/p', result } } })]),
  // Declared records deeper down, through any element of the outer list: a link under that list but beside them is no product's.
  ...(['data.0.products', 'data.1.products'] as const).map((records): [Rule, Entry] => [ECOMMERCE_NEVER, defineProvider({ ...sold, operations: {
    'products.list': { docs: 'https://k.test/docs/p', path: '/p', records, result: { data: [{ products: [{ id: 'string' }], url: 'string' }] } } } })]),
  // A products read is the noun and its verb alone: a review of a product is no product.
  [ECOMMERCE_NEVER, defineProvider({ ...sold, operations: { 'products.reviews.get': { docs: 'https://k.test/docs/p', path: '/p/{id}/reviews', params: idParam,
    result: { id: 'string', url: 'string' } } } })],
  ...(['orders.list', 'shipments.list', 'locations.list', 'productReviews.list'] as const).map((id): [Rule, Entry] => [ECOMMERCE_NEVER, defineProvider({ ...sold,
    operations: { [id]: { docs: 'https://k.test/docs/o', path: '/o', result: { data: [{ id: 'string', items: [{ url: 'string' }] }] } } } })]),
  // A value of the app's client registration: never a secret, nor optional, nor a field a key or token sign-in reads.
  [APP_FIELD, defineProvider({ ...oauth2, scopes: { default: [] }, fields: [{ ...secret, app: true }] })],
  [APP_FIELD, defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret, { name: 'region', title: 'Region', app: true }] })],
  [APP_FIELD, defineProvider({ ...key, scopes: { default: [] }, fields: [secret, { name: 'region', title: 'Region', app: true }],
    auth: [oauth2.auth[0], { kind: 'key' }] })],
  [APP_FIELD, defineProvider({ ...key, scopes: { default: [] }, auth: [oauth2.auth[0],
    { kind: 'key', fields: [secret, { name: 'region', title: 'Region', app: true }] }] })],
  [APP_FIELD, defineProvider({ ...oauth2, scopes: { default: [] }, fields: [{ name: 'region', title: 'Region', optional: true, app: true }] })],
])('an entry without %s is refused', (rule, bad) => { expect(runnable[rule](bad)).toBe(false); });

test('a storage entry whose reads answer names, ids, sizes, times, hashes and content types, and whose writes are guarded, passes every rule', () => {
  const good = defineProvider({ ...stored, http: { ...key.http, headers: { 'x-api-version': '2' } }, operations: {
    'files.list': { docs: 'https://k.test/docs/files', path: '/folders/{folder}/files', params: { folder: { in: 'path', type: 'string', required: true } },
      result: { entries: [{ id: 'string', name: 'string', 'path_display?': 'string', 'size?': 'integer', 'content_type?': 'string',
        'content_hash?': 'string', 'modified_at?': 'string' }] } },
    'folders.create': { docs: 'https://k.test/docs/folders', method: 'POST', path: '/folders', kind: 'write', result: { id: 'string', name: 'string' },
      params: { name: { in: 'body', type: 'string', required: true }, autorename: { in: 'body', type: false, required: true },
        conflict: { in: 'body', type: { behavior: 'fail', 'note?': 'string' }, required: true },
        'if-none-match': { in: 'header', type: '*', required: true }, items: { in: 'body', type: [{ mode: 'add' }], required: true } } },
    'files.create': { docs: 'https://k.test/docs/files', method: 'POST', path: '/files', kind: 'write', json: true, result: {},
      params: { replace: { in: 'query', type: '0', required: true } } },
    'files.download': { docs: 'https://k.test/docs/files', path: '/files/{id}/content', result: 'bytes', params: { id: { in: 'path', type: 'string', required: true } } },
  } });
  expect(broken(good)).toEqual([]);
  expect(entrySchema.safeParse(good).error).toBeUndefined();
});

test("`_embedded` (an item's children) is a container, no link key: the records in it pass, their links do not", () => {
  const folder = (embedded: Shape) => defineProvider({ ...stored, operations: { 'files.get': { docs: 'https://k.test/docs/files',
    path: '/files/{id}', params: { id: { in: 'path', type: 'string', required: true } }, result: { id: 'string', '_embedded?': embedded } } } });
  expect(contentLinks(folder({ items: [{ name: 'string' }] }))).toEqual([]);
  expect(contentLinks(folder([{ name: 'string', _embedded: { 'total?': 'integer' } }]))).toEqual([]);
  expect(contentLinks(folder({ 'items?': [{ name: 'string', 'preview?': 'string' }] }))).toEqual(['files.get preview']);
  expect(broken(folder({ items: [{ name: 'string' }], 'total?': 'integer' }))).toEqual([]);
});

test('the storage rules bind a storage entry only: a tasks entry may delete, leave a literal out and answer a link', () => {
  const other = defineProvider({ ...stored, categories: ['tasks'], http: { ...key.http, headers: { 'as-user': 'fixed' } }, operations: {
    'tasks.list': { docs: 'https://k.test/docs/tasks', path: '/tasks', params: { state: { in: 'query', type: 'open' } },
      result: { tasks: [{ id: 'string', 'url?': 'string', 'custom?': 'unknown' }] } },
    'tasks.get': { docs: 'https://k.test/docs/tasks', path: '/tasks/{id}', params: { id: { in: 'path', type: 'string', required: true } } },
    'tasks.remove': { docs: 'https://k.test/docs/tasks', method: 'DELETE', path: '/tasks/{id}', params: { id: { in: 'path', type: 'string', required: true } } },
  } });
  expect(([STORAGE_RESULT, STORAGE_UNKNOWN, STORAGE_LINK, STORAGE_GUARD, STORAGE_DELETE, STORAGE_ACT_AS] as Rule[]).filter(rule => !runnable[rule](other))).toEqual([]);
});

test("an ecommerce entry whose reads answer ids, statuses, totals, things' names, a product's own page and a page's token, its contacts on the customers reads, passes every rule", () => {
  const good = defineProvider({ ...sold, operations: {
    'products.list': { docs: 'https://k.test/docs/p', kind: 'read', graphql: '# the products\n query P($after: String) { products(after: $after) { nodes { id } } }',
      result: { data: { products: { nodes: [{ id: 'string', 'name?': 'string', 'title?': 'string', 'status?': 'string', 'onlineStoreUrl?': 'string',
        'url?': 'string', 'permalink?': 'string', 'shop?': { 'name?': 'string', 'country?': 'string', 'url?': 'string' } }],
        pageInfo: { 'endCursor?': 'string', 'nextPageToken?': 'string' } }, 'shop?': { 'url?': 'string' } } } },
    'products.get': { docs: 'https://k.test/docs/p', path: '/p/{id}', params: idParam,
      result: { product: { id: 'string', 'canonical_url?': 'string', 'web_url?': 'string', 'product_page_url?': 'string', 'content_hash?': 'string' } } },
    'items.search': { docs: 'https://k.test/docs/i', kind: 'read', graphql: '{ items { id } }', result: { items: [{ id: 'string', 'listing_url?': 'string' }] } },
    'orders.list': { docs: 'https://k.test/docs/o', path: '/o', result: { orders: [{ id: 'string', 'status?': 'string', 'state?': 'string', 'total?': 'string',
      'currency?': 'string', 'customer_id?': 'string', 'customer?': { id: 'string' }, 'country?': 'string',
      'line_items?': [{ 'name?': 'string', 'quantity?': 'integer' }], 'shipping_lines?': [{ 'title?': 'string' }] }],
      'next_page_token?': 'string', 'pagination?': { 'token?': 'string', 'next_token?': 'string' }, 'NextContinuationToken?': 'string' } },
    'orders.search': { docs: 'https://k.test/docs/o', method: 'POST', path: '/o/search', kind: 'read', json: true, result: { orders: [{ id: 'string' }] } },
    'orders.get': { docs: 'https://k.test/docs/o', method: 'HEAD', path: '/o/{id}', params: idParam, result: { 'x-order-status': 'string' } },
    'customers.list': { docs: 'https://k.test/docs/c', path: '/c', result: { customers: [{ id: 'string', 'email?': 'string', 'phone?': 'string',
      'first_name?': 'string', 'default_address?': { 'city?': 'string', 'country?': 'string', 'zip?': 'string' } }] } },
    'customers.get': { docs: 'https://k.test/docs/c', path: '/c/{id}', params: idParam, result: { id: 'string', 'name?': 'string', 'emailAddress?': 'string' } },
    'locations.list': { docs: 'https://k.test/docs/l', path: '/l', result: { locations: [{ id: 'string', 'name?': 'string', 'country?': 'string' }] } },
  } });
  expect(broken(good)).toEqual([]);
  expect(entrySchema.safeParse(good).error).toBeUndefined();
});

test.each([['nextPageToken', 'next page token'], ['next_page_token', 'next page token'], ['NextContinuationToken', 'next continuation token'],
  ['HTMLUrl?', 'html url'], ['last4', 'last 4'], ['ip_address', 'ip address'], ['e-mail', 'e mail'], ['@url', 'url']] as const)(
  'the key %j reads as the words %j', (name, words) => { expect(keyWords(name).join(' ')).toBe(words); });

// A contact, credential or link word inside a longer word is no such word: a product's microphone is no phone.
test.each([['microphone', 'products'], ['headphones', 'products'], ['smartphone', 'products'], ['tokenizationEnabled', 'orders'], ['uplink', 'orders'],
  ['nextpagetoken', 'orders']] as const)('an ecommerce read answering %j on %s passes every rule', (name, noun) => {
  for (const operations of soldAtDepths(name, noun)) expect(broken(defineProvider({ ...sold, operations }))).toEqual([]);
});

test('the ecommerce rules name each key they refuse, and none of a record its own name, status, state, country or page', () => {
  const read = (result: Shape, id = 'orders.list') => defineProvider({ ...sold, operations: { [id]: { docs: 'https://k.test/docs/o', path: '/o', result } } });
  expect(contactKeys(read({ orders: [{ name: 'string', state: 'string', country: 'string', customer: { name: 'string', 'email?': 'string' } }] })))
    .toEqual(['orders.list name', 'orders.list email']);
  expect(neverKeys(read({ data: [{ url: 'string', product: { url: 'string' }, preview: { url: 'string' } }] }, 'products.list')))
    .toEqual(['products.list url']);
  expect(neverKeys(read({ data: [{ url: 'string' }], next_page_token: 'string', access_token: 'string' }))).toEqual(['orders.list url', 'orders.list access_token']);
});

test("a product's own page passes in records declared through a later element of an outer list (`data.1.products`)", () => {
  const good = defineProvider({ ...sold, operations: { 'products.list': { docs: 'https://k.test/docs/p', path: '/p', records: 'data.1.products',
    result: { data: [{ products: [{ id: 'string', 'url?': 'string', 'permalink?': 'string' }] }] } } } });
  expect(broken(good)).toEqual([]);
});

test("the ecommerce rules bind an entry whose first category is ecommerce: one that holds it second, or holds another, may write and answer contacts and links", () => {
  for (const categories of [['finance', 'ecommerce'], ['crm']] as const) {
    const other = defineProvider({ ...sold, categories, operations: {
      'invoices.create': { docs: 'https://k.test/docs/i', method: 'POST', path: '/i', kind: 'write', json: true, result: { id: 'string', 'public_url?': 'string' } },
      'orders.list': { docs: 'https://k.test/docs/o', path: '/o', result: { orders: [{ id: 'string', 'email?': 'string', 'card?': 'unknown' }] } },
      'orders.get': { docs: 'https://k.test/docs/o', path: '/o/{id}', params: idParam },
    } });
    expect(([ECOMMERCE_READS, ECOMMERCE_RESULT, ECOMMERCE_CONTACT, ECOMMERCE_NEVER] as Rule[]).filter(rule => !runnable[rule](other))).toEqual([]);
  }
});

test('a link shortener that reads and creates links, its short and long URLs and click total answered, passes every rule', () => {
  const good = defineProvider({ ...marketed, operations: {
    'bitlinks.list': { docs: 'https://k.test/docs/l', path: '/groups/{group}/bitlinks', params: { group: { in: 'path', type: 'string', required: true } },
      result: { links: [{ id: 'string', 'link?': 'string', 'long_url?': 'string', 'title?': 'string', 'archived?': 'boolean' }],
        pagination: { 'next?': 'string', 'search_after?': 'string' } } },
    'bitlinks.get': { docs: 'https://k.test/docs/l', path: '/bitlinks/{id}', params: idParam,
      result: { id: 'string', 'shortURL?': 'string', 'secureShortURL?': 'string', 'originalURL?': 'string', 'clicks?': 'integer', 'dynamic_routing?': 'boolean',
        'has_dynamic_routing?': 'boolean', 'routing_rules?': ['string'], 'private?': 'boolean', 'downloads?': 'integer' } },
    'bitlinks.create': { docs: 'https://k.test/docs/l', method: 'POST', path: '/bitlinks', kind: 'write',
      params: { long_url: { in: 'body', type: 'string', required: true } }, result: { id: 'string', 'link?': 'string', 'long_url?': 'string' } },
    'bsds.list': { docs: 'https://k.test/docs/d', path: '/bsds', result: { bsds: ['string'], 'nextPageToken?': 'string' } },
    'domains.list': { docs: 'https://k.test/docs/d', path: '/domains', result: [{ id: 'string', fullName: 'string', 'domain?': 'string', 'destination?': 'string' }] },
    'groups.list': { docs: 'https://k.test/docs/g', path: '/groups', result: { groups: [{ guid: 'string', 'name?': 'string' }] } },
  } });
  expect(broken(good)).toEqual([]);
  expect(entrySchema.safeParse(good).error).toBeUndefined();
});

test("a referral program read whole, its partners' contacts on the partners reads alone, passes every rule", () => {
  const good = defineProvider({ ...marketed, operations: {
    'campaigns.list': { docs: 'https://k.test/docs/c', path: '/campaigns', result: { data: [{ id: 'string', 'name?': 'string', 'url?': 'string' }] } },
    'affiliates.list': { docs: 'https://k.test/docs/a', path: '/affiliates', result: { data: [{ id: 'string', 'email?': 'string', 'first_name?': 'string',
      'last_name?': 'string', 'state?': 'string', 'links?': [{ 'url?': 'string' }] }], 'pagination?': { 'next_page?': 'integer' } } },
    'partnerships.get': { docs: 'https://k.test/docs/p', path: '/partnerships/{id}', params: idParam, result: { key: 'string', 'email?': 'string', 'name?': 'string' } },
    'referrals.list': { docs: 'https://k.test/docs/r', path: '/referrals', result: { data: [{ id: 'string', 'state?': 'string', 'conversion_state?': 'string', 'customer?': { id: 'string' },
      'affiliate?': { id: 'string' }, 'created_at?': 'string', 'campaign?': { 'name?': 'string' } }] } },
    'customers.list': { docs: 'https://k.test/docs/u', path: '/customers', result: { items: [{ key: 'string', 'partnership_key?': 'string' }] } },
    'commissions.list': { docs: 'https://k.test/docs/m', path: '/commissions', result: { data: [{ id: 'string', 'amount?': 'integer', 'currency?': 'string',
      'tax?': { 'amount?': 'integer' }, 'payout?': { id: 'string', 'amount?': 'integer' },
      'campaign?': { id: 'string', 'name?': 'string' }, 'referral?': { id: 'string' }, 'partnership?': { key: 'string' } }] } },
    'payouts.list': { docs: 'https://k.test/docs/o', path: '/payouts', result: { data: [{ id: 'string', 'amount?': 'integer', 'paid_at?': 'string', 'signed_up_at?': 'string' }] } },
  } });
  expect(broken(good)).toEqual([]);
  expect(entrySchema.safeParse(good).error).toBeUndefined();
});

const linkRead = (result: Shape, id = 'links.get') => ({ [id]: { docs: 'https://k.test/docs/l', path: '/links/{id}', params: idParam, result } });
const referralRead = (result: Shape, id = 'commissions.list') => ({ [id]: { docs: 'https://k.test/docs/m', path: '/m', result } });
/** An operation sent by `method` to `path` (each path parameter declared), `kind: 'write'` unless named. */
const sent = (id: string, method: 'POST' | 'PUT' | 'DELETE', path: string, kind: 'read' | 'write' | 'delete' = 'write'): NonNullable<Entry['operations']> => {
  const params = Object.fromEntries([...path.matchAll(/\{(\w+)\}/gu)].map(match => [String(match[1]), idParam.id]));
  return { [id]: { docs: 'https://k.test/docs/w', method, path, kind, json: true, ...(Object.keys(params).length > 0 ? { params } : {}), result: { id: 'string' } } };
};
// A create on a collection's address, as `LINK_CREATE_PATH` reads one: the four links entries' own among them.
test.each(['/links', '/shorten', '/workspaces/{id}/links', '/links?workspace={id}', '/links/', '/v4/bitlinks', '/v4/shorten', '/links.json',
  '/workspaces/{workspace_id}/links/', '/links?domain={d}&x=1', '/api/v1/short-links'])('a link create by POST on %s passes every rule', path => {
  expect(broken(defineProvider({ ...marketed, operations: { ...linkRead({ id: 'string' }), ...sent('links.create', 'POST', path) } }))).toEqual([]);
});
// A path the client cannot send (no leading `/`, or one after a space) breaks the request path rule too, and this one with it.
test.each([' /links', 'links'])('a link create by POST on %j breaks the link rule', path => {
  expect(broken(defineProvider({ ...marketed, operations: { ...linkRead({ id: 'string' }), ...sent('links.create', 'POST', path) } }))).toContain(`${MARKETING_LINKS} (key)`);
});
test("an entry in both halves declares no create: the referral half's rule reads its every operation", () => {
  const both = { ...referralRead([{ id: 'string' }], 'links.list'), ...referralRead([{ id: 'string' }], 'referrals.list') };
  expect(broken(defineProvider({ ...marketed, operations: { ...both, ...sent('links.create', 'POST', '/links') } }))).toEqual([`${MARKETING_REFERRAL_READS} (key)`]);
  expect(broken(defineProvider({ ...marketed, operations: both }))).toEqual([]);
});
test.each([
  // A write on a referral noun, however named: a create, a write named a read, a payout paid, a shared noun's write.
  [MARKETING_REFERRAL_READS, { 'referrals.create': { docs: 'https://k.test/docs/r', method: 'POST', path: '/referrals', kind: 'read', json: true, result: { id: 'string' } } }],
  [MARKETING_REFERRAL_READS, { 'payouts.pay': { docs: 'https://k.test/docs/o', method: 'PUT', path: '/payouts/{id}/pay', kind: 'write', params: idParam, result: { id: 'string' } } }],
  [MARKETING_REFERRAL_READS, { 'affiliates.update': { docs: 'https://k.test/docs/a', method: 'PATCH', path: '/a/{id}', kind: 'write', json: true, params: idParam, result: { id: 'string' } } }],
  [MARKETING_REFERRAL_READS, { 'commissions.get': { docs: 'https://k.test/docs/m', method: 'DELETE', path: '/m/{id}', kind: 'delete', params: idParam, result: { id: 'string' } } }],
  [MARKETING_REFERRAL_READS, { ...referralRead({ data: [{ id: 'string' }] }, 'affiliates.list'),
    'customers.create': { docs: 'https://k.test/docs/u', method: 'POST', path: '/customers', kind: 'write', json: true, result: { key: 'string' } } }],
  // Any other operation of a referral entry that is not a GET or HEAD read, under any noun, and a read sent by POST.
  ...([sent('affiliateLinks.create', 'POST', '/links'), sent('coupons.create', 'POST', '/coupons'), sent('leads.create', 'POST', '/leads'),
    sent('sales.update', 'PUT', '/sales/{id}'), sent('referrals.search', 'POST', '/referrals/search', 'read')] as const)
    .map((op): [Rule, NonNullable<Entry['operations']>] => [MARKETING_REFERRAL_READS, { ...referralRead({ data: [{ id: 'string' }] }), ...op }]),
  // An answer left out or left unread, in either half.
  [MARKETING_RESULT, { 'links.get': { docs: 'https://k.test/docs/l', path: '/links/{id}', params: idParam } }],
  [MARKETING_RESULT, referralRead({ data: 'unknown' })],
  // A contact outside the partners reads: a partner's email on a commissions read, a partner's name, a referred customer's email.
  [MARKETING_PARTNER_CONTACT, referralRead({ data: [{ id: 'string', affiliate: { id: 'string', email: 'string' } }] })],
  [MARKETING_PARTNER_CONTACT, referralRead({ data: [{ id: 'string', partner: { name: 'string' } }] })],
  [MARKETING_PARTNER_CONTACT, referralRead({ data: [{ id: 'string', customer_email: 'string' }] }, 'referrals.list')],
  [MARKETING_PARTNER_CONTACT, { ...referralRead({ data: [{ id: 'string' }] }, 'affiliates.list'), ...referralRead({ items: [{ key: 'string', email: 'string' }] }, 'customers.list') }],
  [MARKETING_PARTNER_CONTACT, referralRead({ id: 'string', owner_email: 'string' }, 'programs.get')],
  // A partner's phone, address or date of birth, on the partners reads too.
  ...([['affiliates.get', { id: 'string', phone: 'string' }], ['affiliates.get', { id: 'string', phone_number: 'string' }],
    ['affiliates.get', { id: 'string', address: { street: 'string' } }], ['promoters.get', { id: 'string', profile: { phone_number: 'string' } }],
    ['partnerships.list', [{ key: 'string', date_of_birth: 'string' }]]] as const)
    .map(([id, result]): [Rule, NonNullable<Entry['operations']>] => [MARKETING_PARTNER_CONTACT, referralRead(result, id)]),
  // A referred person below its key on every referral read, a partners read included, and a contact by that word.
  ...([['affiliates.list', { data: [{ id: 'string', customer: { name: 'string', email: 'string' } }] }], ['payouts.list', [{ id: 'string', partnership: { name: 'string' } }]],
    ['referrals.list', [{ id: 'string', lead: { name: 'string' } }]], ['referrals.list', [{ id: 'string', visitor: { name: 'string' } }]],
    ['commissions.list', [{ id: 'string', referral: { name: 'string' } }]], ['commissions.list', [{ id: 'string', referral: { username: 'string' } }]],
    ['commissions.list', [{ id: 'string', contact: 'string' }]]] as const)
    .map(([id, result]): [Rule, NonNullable<Entry['operations']>] => [MARKETING_PARTNER_CONTACT, referralRead(result, id)]),
  // A referred person's own name or username, on the record itself.
  [MARKETING_PARTNER_CONTACT, referralRead([{ id: 'string', username: 'string' }], 'referrals.list')],
  [MARKETING_PARTNER_CONTACT, { ...referralRead({ data: [{ id: 'string' }] }, 'affiliates.list'), ...referralRead({ data: { items: [{ key: 'string', name: 'string' }] } }, 'customers.list') }],
  // A payout's address, a tax id, bank details or a credential, on a partners read too, and on a link.
  ...(['paypal_email', 'paypalEmail', 'paypalemail', 'payout_email', 'tax_id', 'taxId', 'taxid', 'vat_number', 'bank_account', 'bankaccount', 'iban', 'routing_number',
    'routingnumber', 'accountNumber', 'sort_code', 'token', 'secret', 'password', 'apitoken', 'wise_email', 'vat_id', 'vatId', 'vatid', 'w8_form_url', 'w9_form_url',
    'selected_payout_method'] as const)
    .map((name): [Rule, NonNullable<Entry['operations']>] => [MARKETING_NEVER, referralRead({ id: 'string', email: 'string', [name]: 'string' }, 'affiliates.get')]),
  ...(['created_by', 'createdBy', 'ip', 'user_agent', 'userAgent', 'useragent'] as const)
    .map((name): [Rule, NonNullable<Entry['operations']>] => [MARKETING_NEVER, linkRead({ id: 'string', [name]: 'string' })]),
  [MARKETING_NEVER, { ...linkRead({ id: 'string' }), ...linkRead([{ id: 'string', webhookURL: 'string' }], 'domains.list') }],
  [MARKETING_NEVER, { ...linkRead({ id: 'string' }), ...linkRead([{ id: 'string', owner: { created_by: 'string' } }], 'workspaces.list') }],
  // A person's picture or a signed address on a referral noun, a partners read included.
  [MARKETING_NEVER, referralRead({ data: { items: [{ key: 'string', submitted_by_photo_url: 'string' }] } }, 'referrals.list')],
  [MARKETING_NEVER, referralRead({ id: 'string', email: 'string', profile: { avatar: 'string' } }, 'affiliates.get')],
  [MARKETING_NEVER, referralRead({ data: [{ id: 'string', signed: { url: 'string' } }] }, 'payouts.list')],
  [MARKETING_NEVER, referralRead({ data: [{ id: 'string', bank: { name: 'string' } }] }, 'payouts.list')],
  [MARKETING_NEVER, referralRead({ id: 'string', email: 'string', avatar_info: { url: 'string' } }, 'affiliates.get')],
  [MARKETING_PARTNER_CONTACT, referralRead({ id: 'string', phonenumber: 'string' }, 'affiliates.get')],
  [MARKETING_LINKS, linkRead({ id: 'string', owneremail: 'string' })],
  ...([{ creator_name: 'string' }, { owner: { address: 'string' } }, { user: { name: 'string' } }] as const)
    .map((part): [Rule, NonNullable<Entry['operations']>] => [MARKETING_LINKS, linkRead({ id: 'string', ...part })]),
  [MARKETING_REFERRAL_READS, { ...referralRead([{ id: 'string' }]), 'payouts.pay': { docs: 'https://k.test/docs/o', path: '/payouts/{id}/pay', params: idParam, result: { id: 'string' } } }],
  [MARKETING_LINKS, { ...linkRead({ id: 'string' }), ...sent('links.archive', 'POST', '/links/archive') }],
  [MARKETING_LINKS, { ...linkRead({ id: 'string' }), ...sent('links.create', 'PUT', '/links') }],
  // The half is read on every operation, not the first alone: a links entry whose first read is its groups.
  [MARKETING_LINKS, { ...linkRead([{ guid: 'string' }], 'groups.list'), ...sent('bitlinks.update', 'PUT', '/bitlinks/{id}') }],
  [MARKETING_NEVER, linkRead({ id: 'string', access_token: 'string' })],
  // An email or a credential in the words joined, as `ecommerce` reads them: a guard errs toward refusing.
  [MARKETING_NEVER, linkRead({ id: 'string', accesstokenized: 'boolean' })],
  [MARKETING_LINKS, linkRead({ id: 'string', emailingEnabled: 'boolean' })],
  [MARKETING_PARTNER_CONTACT, referralRead([{ id: 'string', emailingEnabled: 'boolean' }])],
  ...([{ payout: { email: 'string' } }, { payout: { method: 'string' } }, { wise: { email: 'string' } }, { tax: { id: 'string' } }] as const)
    .map((part): [Rule, NonNullable<Entry['operations']>] => [MARKETING_NEVER, referralRead({ id: 'string', email: 'string', ...part }, 'affiliates.get')]),
  // A link's update or delete, a create by another method or on a domain, and a hidden address.
  [MARKETING_LINKS, { 'links.update': { docs: 'https://k.test/docs/l', method: 'PATCH', path: '/links/{id}', kind: 'write', json: true, params: idParam, result: { id: 'string' } } }],
  [MARKETING_LINKS, { 'links.delete': { docs: 'https://k.test/docs/l', method: 'DELETE', path: '/links/{id}', kind: 'delete', params: idParam, result: { id: 'string' } } }],
  [MARKETING_LINKS, { 'links.create': { docs: 'https://k.test/docs/l', method: 'PUT', path: '/links/{id}', kind: 'write', json: true, params: idParam, result: { id: 'string' } } }],
  [MARKETING_LINKS, { ...linkRead({ id: 'string' }), 'domains.create': { docs: 'https://k.test/docs/d', method: 'POST', path: '/domains', kind: 'write', json: true, result: { id: 'string' } } }],
  [MARKETING_LINKS, { ...linkRead({ id: 'string' }), 'groups.create': { docs: 'https://k.test/docs/g', method: 'POST', path: '/groups', kind: 'write', json: true, result: { guid: 'string' } } }],
  // A person's email or phone on a link, and a name or contact below a link's creator, a workspace's owner or a user.
  ...([{ user_email: 'string' }, { ownerEmail: 'string' }, { affiliate_email: 'string' }, { user: { email: 'string' } }, { creator: { fullName: 'string' } },
    { User: { name: 'string', email: 'string', photoURL: 'string' } }] as const)
    .map((part): [Rule, NonNullable<Entry['operations']>] => [MARKETING_LINKS, linkRead({ id: 'string', ...part })]),
  ...([{ owner: { username: 'string' } }, { owner: { email: 'string' } }] as const).map((part): [Rule, NonNullable<Entry['operations']>] =>
    [MARKETING_LINKS, { ...linkRead({ id: 'string' }), ...linkRead([{ id: 'string', ...part }], 'workspaces.list') }]),
  // Any other write of a links entry, an update by POST, a create on a link's own path or not `kind: 'write'`, a read by POST, two creates.
  ...([sent('qrCodes.create', 'POST', '/qr'), sent('tags.create', 'POST', '/tags'), sent('folders.delete', 'DELETE', '/folders/{id}', 'delete'),
    sent('links.update', 'POST', '/links/{id}'), sent('links.create', 'POST', '/links/{id}'), sent('links.create', 'POST', '/links', 'read'),
    sent('links.list', 'POST', '/links/search', 'read'), { ...sent('links.create', 'POST', '/links'), ...sent('shortLinks.create', 'POST', '/short') }] as const)
    .map((op): [Rule, NonNullable<Entry['operations']>] => [MARKETING_LINKS, { ...linkRead({ id: 'string' }), ...op }]),
  // A create on anything but a plain collection address: a link's own path however spelled (a trailing slash, a query, a fragment,
  // a space, a dot segment, a backslash, a newline, a format suffix, an encoded slash or brace), an empty segment, or no collection.
  ...(['/links/{id}/', '/links/{id}?mode=update', '/links/{id}/?x=1', '/links/{id}#x', '/links/{id}/ ', '/links/{id} ', '/links/{id}/.', '/links/{id}/..',
    '/links/./{id}', '/links/{id}\\', '/links\\{id}', '/links/{id}?a=1\n', '/links/{id}//', '/links//', '/links/{id}.json', '/links/{link_id}.json',
    '/links/{id}.{format}', '/links/{id}%2F', '/links/%7Bid%7D', '/links#x', '/links ', '', '/'] as const)
    .map((path): [Rule, NonNullable<Entry['operations']>] => [MARKETING_LINKS, { ...linkRead({ id: 'string' }), ...sent('links.create', 'POST', path) }]),
  ...([{ signed_url: 'string' }, { presignedUrl: 'string' }, { download_link: 'string' }, { uploadUri: 'string' }, { internalUrl: 'string' }, { private: { url: 'string' } }] as const)
    .map((part): [Rule, NonNullable<Entry['operations']>] => [MARKETING_LINKS, linkRead({ id: 'string', ...part })]),
] as [Rule, NonNullable<Entry['operations']>][])('a marketing entry breaking %s breaks it alone', (rule, operations) => {
  expect(broken(defineProvider({ ...marketed, operations }))).toEqual([`${rule} (key)`]);
});

const asKey = (word: string) => word.replaceAll(' ', '_');
const asAddress = (word: string) => (namesLink(keyWords(asKey(word))) ? asKey(word) : `${asKey(word)}_url`);
/** Each `MARKETING` list's smallest entry for one of its words, and the rule that refuses it (`''`: an exemption, the entry
 * passes). A list without a case fails the type check. */
const WORD_CASES: Record<keyof typeof MARKETING, (word: string) => [Rule | '', NonNullable<Entry['operations']>]> = {
  links: noun => [MARKETING_LINKS, sent(`${noun}.update`, 'PUT', '/l/{id}')],
  linksShared: noun => [MARKETING_LINKS, { ...linkRead({ id: 'string' }), ...linkRead([{ id: 'string', signed_url: 'string' }], `${noun}.list`) }],
  partners: noun => ['', referralRead({ id: 'string', email: 'string', first_name: 'string' }, `${noun}.get`)],
  referral: noun => [MARKETING_REFERRAL_READS, sent(`${noun}.create`, 'POST', '/r')],
  referralShared: noun => [MARKETING_PARTNER_CONTACT, { ...referralRead([{ id: 'string' }], 'referrals.list'), ...referralRead([{ id: 'string', email: 'string' }], `${noun}.list`) }],
  referred: noun => [MARKETING_PARTNER_CONTACT, { ...referralRead([{ id: 'string' }], 'affiliates.list'), ...referralRead([{ id: 'string', name: 'string' }], `${noun}.list`) }],
  persons: word => [MARKETING_PARTNER_CONTACT, referralRead([{ id: 'string', [asKey(word)]: { name: 'string' } }])],
  contact: word => [MARKETING_PARTNER_CONTACT, referralRead([{ id: 'string', [asKey(word)]: 'string' }])],
  referredKeys: word => [MARKETING_PARTNER_CONTACT, referralRead({ id: 'string', email: 'string', [asKey(word)]: { name: 'string' } }, 'affiliates.get')],
  never: word => [MARKETING_NEVER, referralRead({ id: 'string', email: 'string', [asKey(word)]: 'string' }, 'affiliates.get')],
  personAddress: word => [MARKETING_NEVER, referralRead({ id: 'string', email: 'string', [asAddress(word)]: 'string' }, 'affiliates.get')],
  linkContact: word => [MARKETING_LINKS, linkRead({ id: 'string', [asKey(word)]: 'string' })],
  linkPersons: word => [MARKETING_LINKS, linkRead({ id: 'string', [asKey(word)]: { name: 'string' } })],
  hiddenAddress: word => [MARKETING_LINKS, linkRead({ id: 'string', [asAddress(word)]: 'string' })],
};
test.each(Object.entries(MARKETING).flatMap(([list, words]) => words.map(word => [word, list as keyof typeof MARKETING] as const)))(
  'the marketing word %s of %s decides its entry by its own rule', (word, list) => {
    const [rule, operations] = WORD_CASES[list](word);
    const entry = defineProvider({ ...marketed, operations });
    expect(broken(entry)).toEqual(rule === '' ? [] : [`${rule} (key)`]);
    if (list === 'links' || list === 'referral') expect(halfEntry(entry, MARKETING[list])).toBe(true);
  });
// The cases come from the lists themselves, so a word dropped from a list drops its own case: each list's size is pinned.
test('the marketing lists hold the words their generated cases test', () => {
  expect(Object.fromEntries(Object.entries(MARKETING).map(([list, words]) => [list, words.length]))).toEqual({ links: 3, linksShared: 4, partners: 4,
    referral: 10, referralShared: 3, referred: 3, persons: 18, contact: 1, referredKeys: 6, never: 50, personAddress: 5, linkContact: 1, linkPersons: 2,
    hiddenAddress: 7 });
});

test("the links and referral rules bind a marketing entry that names a half's own noun: an audience entry's customers and campaigns, and another category's links, keep their shape", () => {
  const audience = defineProvider({ ...marketed, operations: {
    'customers.list': { docs: 'https://k.test/docs/u', path: '/customers', result: { customers: [{ id: 'string', 'email?': 'string', 'token?': 'string' }] } },
    'customers.update': { docs: 'https://k.test/docs/u', method: 'PATCH', path: '/customers/{id}', kind: 'write', json: true, params: idParam, result: { id: 'string' } },
    'domains.list': { docs: 'https://k.test/docs/d', path: '/domains', result: { domains: [{ id: 'string', 'download_url?': 'string' }] } },
  } });
  const second = defineProvider({ ...marketed, categories: ['crm', 'marketing'], operations: {
    'links.update': { docs: 'https://k.test/docs/l', method: 'PATCH', path: '/links/{id}', kind: 'write', json: true, params: idParam, result: { id: 'string', 'signed_url?': 'string' } },
    'commissions.list': { docs: 'https://k.test/docs/m', path: '/m', result: { data: [{ id: 'string', 'affiliate?': { 'email?': 'string', 'tax_id?': 'string' } }] } },
  } });
  for (const other of [audience, second]) {
    expect(([MARKETING_REFERRAL_READS, MARKETING_RESULT, MARKETING_PARTNER_CONTACT, MARKETING_NEVER, MARKETING_LINKS] as Rule[]).filter(rule => !runnable[rule](other))).toEqual([]);
  }
  expect(Object.keys(audience.operations).filter(id => inLinks(audience)(id) || inReferral(audience)(id))).toEqual([]);
});

test("an upload ticket's listed key passes on its own write only: not on a write by default, not beside another link, not for another entry or operation", () => {
  const ticket = { entry: 'k', operation: 'uploads.create', path: ['upload_url'], reason: 'the answer is a write credential for an empty slot' } as const;
  const upload = (op: Record<string, unknown>, id = 'k', name = 'uploads.create') => defineProvider({ ...stored, id, operations: { [name]: {
    docs: 'https://k.test/docs/uploads', method: 'POST', path: '/uploads', json: true, result: { id: 'string', 'upload_url?': 'string' }, ...op } } });
  expect(contentLinks(upload({ kind: 'write' }), [ticket])).toEqual([]);
  expect(contentLinks(upload({}), [ticket])).toEqual(['uploads.create upload_url']);
  expect(contentLinks(upload({ kind: 'write', result: { id: 'string', upload_url: 'string', preview_url: 'string' } }), [ticket]))
    .toEqual(['uploads.create preview_url']);
  expect(contentLinks(upload({ kind: 'write' }, 'l'), [ticket])).toEqual(['uploads.create upload_url']);
  expect(contentLinks(upload({ kind: 'write' }, 'k', 'directUploads.create'), [ticket])).toEqual(['directUploads.create upload_url']);
});

/** Mux's listed write, its result `data.url` and what else it holds. */
const muxUpload = (result: Shape) => defineProvider({ ...stored, id: 'mux', operations: { 'uploads.create': {
  docs: 'https://k.test/docs/uploads', method: 'POST', path: '/uploads', kind: 'write', json: true, result } } });

test("an upload ticket's listed result path passes", () => {
  expect(contentLinks(muxUpload({ data: { id: 'string', 'url?': 'string' } }))).toEqual([]);
});

test.each([['a key named `data.url`', { id: 'string', 'data.url': 'string' }, 'data.url'],
  ['`url` in the records of a list `data`', { data: [{ url: 'string' }] }, 'url']] as const)(
  "an upload ticket's listed path is an object `data` holding `url`: %s still fails", (_, result, key) => {
    expect(contentLinks(muxUpload(result))).toEqual([`uploads.create ${key}`]);
  });

/** A storage read whose result holds a key of that name. */
const fileWith = (name: string) => defineProvider({ ...stored, operations: { 'files.get': { docs: 'https://k.test/docs/files',
  path: '/files/{id}', params: { id: { in: 'path', type: 'string', required: true } }, result: { id: 'string', [name]: 'string' } } } });

test.each([['preview.label', 'preview.label'], ['thumbnail.x?', 'thumbnail.x'], ['label.preview', 'label.preview']] as const)(
  'a key whose name holds a dot is read whole: %s fails', (name, key) => {
    expect(contentLinks(fileWith(name))).toEqual([`files.get ${key}`]);
  });

test('a dotted key name that names no link passes', () => {
  expect(contentLinks(fileWith('meta.size'))).toEqual([]);
});

test.each([['other.url', { data: { 'url?': 'string' }, other: { url: 'string' } }], ['data.URL', { data: { 'url?': 'string', URL: 'string' } }],
  ['data.nested.url', { data: { 'url?': 'string', nested: { url: 'string' } } }]] as const)(
  "beside an upload ticket's listed result path, %s still fails", (_, result) => {
    expect(contentLinks(muxUpload(result))).toEqual(['uploads.create url']);
  });

test("every upload ticket listed names a storage entry's write whose result holds its key, and says why", () => {
  for (const ticket of UPLOAD_TICKETS) {
    const entry = entries.find(([id]) => id === ticket.entry)?.[1];
    const op = entry?.operations?.[ticket.operation];
    expect([entry !== undefined && stores(entry), op?.kind, shapePaths(op?.result ?? {}).some(path => samePath(path, ticket.path)),
      ticket.reason !== ''], `${ticket.entry} ${ticket.operation} ${ticket.path.map(String).join(' ')}`).toEqual([true, 'write', true, true]);
  }
});

test.each([
  ['ends on the token answer', { request: { path: '/me' }, id: ['portalId', 'tokenAnswer.hub_id'] }],
  ['ends on a template, with no identify request', { id: ['tokenAnswer.hub_id', '{id}'] }],
] as const)("beside OAuth 2, a key's id list that %s is refused", (_, identify) => {
  const both = defineProvider({ ...key, fields: [secret], scopes: { default: [] }, auth: [oauth2.auth[0], { kind: 'key' }], identify });
  expect(broken(both)).toContain("no `tokenAnswer.*` on a key entry, except in an `id` or `name` list ending on a path of identify's requested answer, beside an OAuth 2 or token sign-in (key)");
});

test.each([[{ title: '' }, "a field's title says what to enter: give it words"],
  [{ help: '' }, "a field's help is a line a person reads: give it words, or leave it out"]])(
  'a field with %j fails the schema, with what to fix', (part, message) => {
    const bad = { ...key, auth: [{ kind: 'key' }], fields: [secret, { name: 'region', title: 'Region', ...part }] };
    expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual([message]);
  });

test.each<[Record<string, unknown>, string, string]>([[{ refreshUrl: 'http://k.test/refresh' }, 'refreshUrl', 'Invalid string: must start with "https://"'],
  [{ json: false }, 'json', '`json` is `true` or left out'],
  ...['', '  ', '…'].map((line): [Record<string, unknown>, string, string] => [{ help: line }, 'help', "a field's help is a line a person reads: give it words, or leave it out"]),
  ...['grant_type', 'code', 'redirect_uri', 'code_verifier', 'client_id', 'client_secret', 'scope', 'refresh_token', 'Code', 'CLIENT_SECRET', 'Grant_Type',
    'code ', 'client_secret\u0000', 'a b', 'a=b', 'a&b', 'é', ''].map((name): [Record<string, unknown>, string, string] => [{ exchangeParams: { [name]: 'x' } }, 'exchangeParams', EXCHANGE_OWN]),
  [{ exchangeParams: { expiring: '{expiring}' } }, 'expiring', EXCHANGE_FIXED],
  ...[['1'], 'ab', new Map([['expiring', '1']]), null].map((value): [Record<string, unknown>, string, string] => [{ exchangeParams: value }, 'exchangeParams',
    `Invalid input: expected record, received ${value instanceof Map ? 'Map' : Array.isArray(value) ? 'array' : value === null ? 'null' : 'string'}`])])(
  'an oauth2 sign-in with %j fails the schema, with what to fix', (part, key, message) => {
    const bad = { ...oauth2, scopes: { default: [] }, auth: [{ ...oauth2.auth[0], ...part }] };
    expect(entrySchema.safeParse(bad).error?.issues.map(issue => [issue.path.at(-1), issue.message])).toEqual([[key, message]]);
  });

test.each([2 ** 31, 2 ** 40])('an `http.timeoutMs` of %i fails the schema, with what to fix: past the longest wait a timer holds', timeoutMs => {
  expect(entrySchema.safeParse({ ...key, auth: [{ kind: 'key' }], fields: [secret], http: { ...key.http, timeoutMs } }).error?.issues.map(issue => issue.message)).toEqual([TIMEOUT_MAX]);
});

test.each(['post', {}, true])('clientAuth %o fails the schema, with what to fix', value => {
  const bad = { ...oauth2, scopes: { default: [] }, auth: [{ ...oauth2.auth[0], clientAuth: value }] };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual([CLIENT_AUTH]);
});

test.each(ENGINE_PARAMS)('`authorizeParams` naming %s fails the schema, with what to fix', name => {
  const bad = { ...oauth2, scopes: { default: [] }, auth: [{ ...oauth2.auth[0], authorizeParams: { response_type: 'code', [name]: 'x' } }] };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual([OWN_PARAM]);
});

test('a public client beside `pkce: false` fails the schema, with what to fix', () => {
  const bad = { ...oauth2, scopes: { default: [] }, auth: [{ ...oauth2.auth[0], clientAuth: 'none', pkce: false }] };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual([PUBLIC_PKCE]);
});

test.each([{ query: { access_token: '{token}' } }, { basic: ['{token}', ''], query: { access_token: '{token}' } },
  { header: 'x-token', value: 'T {token}', query: { access_token: '{token}' } }])("an OAuth 2 `send` %j fails the schema, with what to fix", send => {
  const bad = { ...oauth2, scopes: { default: [] }, auth: [{ ...oauth2.auth[0], send }] };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual([OAUTH_SEND]);
});

test("`exchangeParams` on a key or token sign-in fails the schema, and Shopify's shape on OAuth 2 passes it and every rule", () => {
  for (const bad of [{ ...key, fields: [secret], auth: [{ kind: 'key', exchangeParams: { expiring: '1' } }] },
    { ...tokened, auth: [{ ...tokened.auth[0], exchangeParams: { expiring: '1' } }] }]) {
    expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual(['Unrecognized key: "exchangeParams"']);
  }
  const expiring = { ...oauth2, scopes: { default: [] }, auth: [{ ...oauth2.auth[0], exchangeParams: { expiring: '1' } }] } as const;
  expect([entrySchema.safeParse(expiring).error, broken(defineProvider(expiring))]).toEqual([undefined, []]);
});

test('an oauth2 sign-in with a help line passes the schema and every rule', () => {
  const helped = { ...oauth2, scopes: { default: [] }, auth: [{ ...oauth2.auth[0], help: 'Only an admin can approve it.' }] } as const;
  expect([entrySchema.safeParse(helped).error, broken(defineProvider(helped))]).toEqual([undefined, []]);
});

test.each(['basic', 'basicRaw', 'none'])('clientAuth %o passes the schema', value => {
  expect(entrySchema.safeParse({ ...oauth2, scopes: { default: [] }, auth: [{ ...oauth2.auth[0], clientAuth: value }] }).error).toBeUndefined();
});

test.each(['basic', 'basicRaw'])('clientAuth %o beside `pkce: false` passes the schema: a confidential client needs no PKCE', value => {
  expect(entrySchema.safeParse({ ...oauth2, scopes: { default: [] }, auth: [{ ...oauth2.auth[0], clientAuth: value, pkce: false }] }).error).toBeUndefined();
});

test.each(['', '  '])('a token request whose `token` path is %j fails the schema, with what to fix', token => {
  const bad = { ...tokened, auth: [{ ...tokened.auth[0], request: { ...tokened.auth[0].request, token } }] };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message))
    .toEqual(["a token request's `token` is the token's path in the answer: give it, or leave it out"]);
});

test.each<[string, Record<string, unknown>, string]>([
  ['a key before OAuth 2', { fields: [secret], scopes: { default: [] }, auth: [{ kind: 'key' }, oauth2.auth[0]] }, OAUTH_FIRST],
  ['two key sign-ins', { fields: [secret], auth: [{ kind: 'key' }, { kind: 'key', send: { header: 'x-api-key' } }] }, ONE_OF_EACH],
  ['a token before a key', { fields: [secret], auth: [{ kind: 'token', request: { url: 'https://k.test/token', body: { key: '{apiKey}' } } },
    { kind: 'key' }] }, KEY_THEN_TOKEN],
  ['an own base on its first sign-in', { fields: [secret], auth: [{ kind: 'key', http: { baseUrl: 'https://k.test/api' } }] }, OWN_FIRST],
  ['own fields on its first sign-in', { auth: [{ kind: 'key', fields: [secret] }] }, OWN_FIRST],
  ['an own save on its first sign-in', { fields: [secret], auth: [{ kind: 'key', save: {} }] }, OWN_FIRST],
  ['a later sign-in\'s own headers', { fields: [secret], scopes: { default: [] },
    auth: [oauth2.auth[0], { kind: 'key', http: { baseUrl: 'https://k.test/api', headers: { a: 'b' } } }] }, 'Unrecognized key: "headers"'],
])('an entry with %s fails the schema, with what to fix', (_, parts, message) => {
  expect(entrySchema.safeParse({ ...key, ...parts }).error?.issues.map(issue => issue.message)).toEqual([message]);
});

/** Brevo's shape: OAuth 2 first, then the key the person pastes, then a client-credentials token on its own fields. */
const three = defineProvider({ ...key, fields: [secret], scopes: { default: [] }, identify: { request: { path: '/me' }, id: 'id' },
  auth: [oauth2.auth[0], { kind: 'key', send: { header: 'api-key' } }, { kind: 'token',
    fields: [{ name: 'clientId', title: 'Client ID' }, { name: 'clientSecret', title: 'Client secret', secret: true }],
    request: { url: 'https://k.test/token', body: { grant_type: 'client_credentials', client_id: '{clientId}', client_secret: '{clientSecret}' } } }] });
test('an OAuth 2, a key and a token sign-in, in that order, pass the schema and every rule, and each signs in on its derived fake', async () => {
  expect(entrySchema.safeParse(three).error).toBeUndefined();
  expect(broken(three)).toEqual([]);
  for (const kind of ['key', 'token'] as const) {
    const one = signInWith(three, kind);
    const { fetch } = fakeFetch(fakeProvider(one, { key: GOOD_KEY, values: kitValues(one) }));
    expect((await signIn(one, GOOD_KEY, fetch)).account).not.toBeNull();
  }
  expect(recordedSignIn(three).auth[0].kind).toBe('key');
});

test("a token sign-in never reads or sends the key's field, and a key sign-in never reads a token sign-in's", async () => {
  const reads: string[] = [];
  const counted = (values: Record<string, string>) => Object.defineProperties({}, Object.fromEntries(Object.entries(values)
    .map(([name, value]) => [name, { enumerable: true, get: () => { reads.push(name); return value; } }]))) as Record<string, string>;
  const { fetch, calls } = fakeFetch([{ url: /./u, respond: () => Response.json({ access_token: GOOD_KEY, id: 'k' }) }]);
  // Untyped, as an app's stored connection is: the types would refuse each of these.
  const token: Entry = signInWith(three, 'token');
  const keyed: Entry = signInWith(three, 'key');
  // The key's field in `values` is no value of the token sign-in; in `secret` it is never read.
  await expect(finishConnect(token, { secret: { clientSecret: 's' }, values: { clientId: 'c', apiKey: 'k' }, fetch }))
    .rejects.toThrow(new TypeError('value_undeclared: k apiKey'));
  await finishConnect(token, { secret: counted({ clientSecret: 's', apiKey: 'leaked' }), values: { clientId: 'c' }, fetch });
  expect(reads).toEqual(['clientSecret']);
  expect(calls.map(call => [call.body, call.headers['api-key']])).toEqual([['grant_type=client_credentials&client_id=c&client_secret=s', undefined], ['', undefined]]);
  calls.length = 0;
  reads.length = 0;
  await expect(finishConnect(keyed, { secret: counted({ clientSecret: 's' }), fetch })).rejects.toThrow(new TypeError('connect_field_required: apiKey'));
  // A connection kept from the token sign-in is refused on the key's before its secret is read.
  await expect(finishConnect(keyed, { secret: counted({ apiKey: 'k' }), values: { clientId: 'c' }, fetch }))
    .rejects.toThrow(new TypeError('value_undeclared: k clientId'));
  expect([reads, calls]).toEqual([[], []]);
});

test("pnpm new's unfilled skeleton breaks only rules that say what to fill: the TODOs and the categories", async () => {
  const folder = mkdtempSync(fileURLToPath(new URL('../../.scaffold-test-', import.meta.url)));
  try {
    mkdirSync(join(folder, 'src/catalogue'), { recursive: true });
    spawnSync(process.execPath, [fileURLToPath(new URL('../../scripts/new.mjs', import.meta.url)), 'acme'], { cwd: folder });
    const file = join(folder, 'src/catalogue/acme.ts');
    writeFileSync(file, readFileSync(file, 'utf8').replace("'../catalogue.js'", `'${new URL('../catalogue.ts', import.meta.url).href}'`));
    const { acme } = await import(pathToFileURL(file).href) as { acme: Entry };
    expect(entrySchema.safeParse(acme).error).toBeUndefined();
    expect(broken(acme)).toEqual([`${TODO_RULE} (key)`, '`categories`: one or two unique values of the `Category` type in src/catalogue.ts, the first the main one (key)']);
  } finally { rmSync(folder, { recursive: true, force: true }); }
});

/** GitHub's shape: a DELETE the app's client signs by Basic, the access token in a JSON body, `{clientId}` in the path. */
const clientRevoked = defineProvider({ ...oauth2, scopes: { default: [] }, revoke: { client: { url: 'https://api.k.test/applications/{clientId}/grant',
  method: 'DELETE', token: 'access', body: { access_token: '{token}' }, json: true, basic: ['{clientId}', '{clientSecret}'] } } });
test("GitHub's shape, a revoke the app's client signs, matches the schema and breaks no rule", () => {
  expect([entrySchema.safeParse(clientRevoked).error, broken(clientRevoked)]).toEqual([undefined, []]);
});
/** Buffer's shape: RFC 7009's form, the client by RFC 6749's Basic, the refresh token, else the access token. */
const basicRevoked = defineProvider({ ...oauth2, scopes: { default: [] }, revoke: { client: { url: 'https://k.test/revoke', token: ['refresh', 'access'],
  body: { token: '{token}' }, clientAuth: 'basic' } } });
test("Buffer's shape, a client revoke by `clientAuth: 'basic'` with a list of kinds, matches the schema and breaks no rule", () => {
  expect([entrySchema.safeParse(basicRevoked).error, broken(basicRevoked)]).toEqual([undefined, []]);
});
/** QuickBooks' shape: the company the redirect carries fills the base's path, identify on that base proving it. */
const realmed = defineProvider({ ...oauth2, scopes: { default: [] }, save: { realmId: 'callback.realmId' },
  http: { baseUrl: 'https://api.k.test/v3/{realmId}' }, identify: { request: { path: '/query' }, id: 'callback.realmId', name: 'name' } });
test("QuickBooks' shape, a callback value in one segment of the base, breaks no rule", () => { expect(broken(realmed)).toEqual([]); });
test('a header naming a saved value no callback value fills breaks no rule', () => {
  expect(broken(defineProvider({ ...realmed, save: { realmId: 'callback.realmId', company: 'name' },
    http: { ...realmed.http, headers: { 'x-company': '{company}' } } }))).toEqual([]);
});

test.each<[string, Entry, string[]]>([
  // Narrowing a key entry would drop these: a one-sign-in entry is checked as it is.
  ['a key entry with scopes and an RFC 7009 revoke', defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], scopes: { default: ['read'] },
    revoke: { url: 'https://k.test/revoke', token: ['refresh'] } }), ['no `scopes` or RFC 7009 `revoke` on a key or token entry (key)']],
  ['an OAuth entry with two secret fields', defineProvider({ ...oauth2, scopes: { default: [] }, fields: [secret, { name: 'other', title: 'Other', secret: true }] }),
    ['at most one secret field in `fields`, exactly one on a key or token entry (oauth2)']],
  // A fixed cloud token URL beside a typed base: the cloud's token would go to any host typed.
  ['a plain field in the base beside fixed OAuth 2 URLs and a key', defineProvider({ ...key, fields: [secret, { name: 'site', title: 'Site' }], scopes: { default: [] },
    http: { baseUrl: 'https://{site}.k.test', host: '*.k.test' }, auth: [oauth2.auth[0], { kind: 'key', send: { header: 'x-site', value: '{site} {apiKey}' } }] }),
    [`${HOST_SPLIT} (oauth2)`]],
  // A field only the key reads would be asked for by the OAuth 2 connect and never used.
  // A later token sign-in's own typed base beside its fixed token URL: the token would go to any host typed.
  ['a later token sign-in with its own typed base beside a fixed token URL', defineProvider({ ...key, scopes: { default: [] },
    auth: [oauth2.auth[0], { kind: 'token', request: { url: 'https://k.test/token', body: { s: '{apiKey}' } }, fields: [{ name: 'host', title: 'Host' }, secret],
      http: { baseUrl: 'https://{host}/api', host: '*' } }] }), [`${HOST_SPLIT} (token)`]],
  // A named host is OAuth 2's alone: a token sign-in's base read from its token answer is typed, beside a fixed token URL.
  ['a token entry whose base host its token answer names', defineProvider({ ...key, fields: [secret], save: { host: 'tokenAnswer.host' },
    auth: [{ kind: 'token', request: { url: 'https://login.k.test/token', body: { s: '{apiKey}' } } }], http: { baseUrl: 'https://{host}/api', host: '*.k.test' } }),
    [`${HOST_SPLIT} (token)`]],
  ['a later token sign-in whose own base host its token answer names', defineProvider({ ...key, scopes: { default: [] }, save: { host: 'tokenAnswer.host' },
    auth: [oauth2.auth[0], { kind: 'token', request: { url: 'https://login.k.test/token', body: { s: '{apiKey}' } }, fields: [secret],
      http: { baseUrl: 'https://{host}/api', host: '*.k.test' } }] }), [`${HOST_SPLIT} (token)`]],
  ['a Basic email the key alone reads, beside OAuth 2 and a key', defineProvider({ ...key, fields: [secret, { name: 'email', title: 'Email' }],
    scopes: { default: [] }, auth: [oauth2.auth[0], { kind: 'key', send: { basic: ['{email}', '{apiKey}'] } }] }), [`${OAUTH_READS} (oauth2)`]],
  // A header parameter named as any sign-in's credential is refused on every sign-in: one entry, its operations shared.
  ['a header parameter named as a later key\'s credential header', defineProvider({ ...key, fields: [secret], scopes: { default: [] },
    auth: [oauth2.auth[0], { kind: 'key', send: { header: 'x-api-key' } }],
    operations: { add: { docs: 'https://k.test/docs/add', method: 'POST', path: '/items', params: { 'x-api-key': { in: 'header', type: 'string' } } } } }),
    [`${PLACED} (oauth2)`, `${PLACED} (key)`]],
  ...([
    ['the code itself', { save: { code: 'callback.code' }, http: { baseUrl: 'https://api.k.test/v3/{code}' } }],
    ['a key other than its name', { save: { company: 'callback.realmId' }, http: { baseUrl: 'https://api.k.test/v3/{company}' } }],
    ['a read it does not keep', { identify: { request: { path: '/me' }, id: 'callback.other' } }],
    ['no base placeholder', { http: { baseUrl: 'https://api.k.test/v3' } }],
    ['an OAuth 2 URL', { auth: [{ ...oauth2.auth[0], authorizeUrl: 'https://k.test/{realmId}/authorize' }] }],
    ['an `http.bases` value', { http: { baseUrl: 'https://api.k.test/v3/{realmId}', bases: { other: 'https://other.k.test/{realmId}' } } }],
    ['identify on a second base', { http: { baseUrl: 'https://api.k.test/v3/{realmId}', bases: { other: 'https://other.k.test' } },
      identify: { request: { path: '/me', base: 'other' }, id: 'id' } }],
    ['no identify request', { identify: { id: 'callback.realmId' } }],
    ['a host', { http: { baseUrl: 'https://{realmId}.k.test/v3/{realmId}', host: '*.k.test' } }],
    ['a query', { http: { baseUrl: 'https://api.k.test/v3?company={realmId}' } }],
    ['a query beside its segment', { http: { baseUrl: 'https://api.k.test/v3/{realmId}?company={realmId}' } }],
    ['a `#` part beside its segment', { http: { baseUrl: 'https://api.k.test/v3/{realmId}#{realmId}' } }],
    ['two path segments', { http: { baseUrl: 'https://api.k.test/v3/{realmId}/sub/{realmId}' } }],
    ['part of a segment', { http: { baseUrl: 'https://api.k.test/v3/company-{realmId}' } }],
    // The URL parser removes a dot segment, and a `..` the segment before it: what identify sends must keep the value's.
    ['a `..` segment after it', { http: { baseUrl: 'https://api.k.test/v3/{realmId}/../x' } }],
    ['a `.` segment after it', { http: { baseUrl: 'https://api.k.test/v3/{realmId}/./x' } }],
    ['an encoded `%2e%2e` after it', { http: { baseUrl: 'https://api.k.test/v3/{realmId}/%2e%2e/x' } }],
    ['an identify path that climbs out of it', { identify: { request: { path: '/../query' }, id: 'callback.realmId', name: 'name' } }],
    // The base is filled to check the value before the exchange, when no token answer exists yet.
    ['a base whose host the token answer names', { save: { realmId: 'callback.realmId', host: 'tokenAnswer.host' },
      http: { baseUrl: 'https://{host}/v3/{realmId}', host: '*.k.test' } }],
    ['a header', { http: { baseUrl: 'https://api.k.test/v3/{realmId}', headers: { 'x-realm': '{realmId}' } } }],
    ['a header through `connection.*`', { save: { realmId: 'callback.realmId', realm: 'connection.realmId' },
      http: { baseUrl: 'https://api.k.test/v3/{realmId}', headers: { 'x-realm': '{realm}' } } }],
    ['a header through the account id', { save: { realmId: 'callback.realmId', realm: 'Company {id}' },
      http: { baseUrl: 'https://api.k.test/v3/{realmId}', headers: { 'x-realm': '{realm}' } } }],
    ['a header through the id and a second key', { save: { realmId: 'callback.realmId', tag: '{id}', realm: '{connection.tag}' },
      identify: { request: { path: '/query' }, id: '{connection.realmId}', name: 'name' }, http: { baseUrl: 'https://api.k.test/v3/{realmId}', headers: { 'x-realm': '{realm}' } } }],
  ] as const).map(([what, part]): [string, Entry, string[]] => [`a callback value on ${what}`, defineProvider({ ...realmed, ...part }),
    what === 'an OAuth 2 URL' ? [`${OAUTH_PLAIN_URLS} (oauth2)`, `${CALLBACK_VALUE} (oauth2)`]
      : what === 'a host' ? [`${HOST_SPLIT} (oauth2)`, `${CALLBACK_VALUE} (oauth2)`]
      : what === 'an `http.bases` value' ? ['`http.bases` written out in full, with no placeholder (none is ever filled) (oauth2)', `${CALLBACK_VALUE} (oauth2)`]
      : what.startsWith('a header') ? [`${CALLBACK_VALUE} (oauth2)`, `${CALLBACK_HEADER} (oauth2)`]
      : what.endsWith('after it') ? [`${WELL_FORMED_URLS} (oauth2)`, `${CALLBACK_VALUE} (oauth2)`]
        : [`${CALLBACK_VALUE} (oauth2)`]]),
  ...([
    ['the token in its URL', { url: 'https://k.test/revoke/{token}' }],
    ['the client secret in its URL', { url: 'https://k.test/revoke/{clientSecret}' }],
    ['the client id in its host', { url: 'https://{clientId}.k.test/revoke' }],
    ['no token in its body', { body: { client_id: '{clientId}' } }],
    ['the client secret twice', { body: { token: '{token}', client_secret: '{clientSecret}' } }],
    ['a name it cannot fill', { body: { token: '{token}', other: '{secretKey}' } }],
  ] as const).map(([what, part]): [string, Entry, string[]] => [`a client revoke with ${what}`, defineProvider({ ...clientRevoked,
    revoke: { client: { ...clientRevoked.revoke.client, ...part } } }), what === 'the client id in its host' ? [`${HOST_PATTERN} (oauth2)`, `${CLIENT_ID} (oauth2)`, `${HOST_SPLIT} (oauth2)`, `${CLIENT_REVOKE} (oauth2)`] : [`${CLIENT_REVOKE} (oauth2)`]]),
  ['a client revoke on a public client naming the secret', defineProvider({ ...clientRevoked, auth: [{ ...oauth2.auth[0], clientAuth: 'none' }] }),
    [`${CLIENT_REVOKE} (oauth2)`]],
  ['a client revoke by Basic on a public client', defineProvider({ ...basicRevoked, auth: [{ ...oauth2.auth[0], clientAuth: 'none' }] }), [`${CLIENT_REVOKE} (oauth2)`]],
  ['a client revoke by Basic with the secret in its body', defineProvider({ ...basicRevoked,
    revoke: { client: { ...basicRevoked.revoke.client, body: { token: '{token}', client_secret: '{clientSecret}' } } } }), [`${CLIENT_REVOKE} (oauth2)`]],
  ['a client revoke by Basic beside its own `basic`', defineProvider({ ...basicRevoked,
    revoke: { client: { ...basicRevoked.revoke.client, basic: ['{clientId}', ''] } } }), [`${CLIENT_REVOKE} (oauth2)`]],
  ['a client revoke on a key entry', defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], revoke: clientRevoked.revoke }),
    [`${CLIENT_REVOKE} (key)`]],
  // A live sign-in host beside a sandbox base: two chosen fields on one sign-in.
  ['two chosen hosts on one sign-in', defineProvider({ ...oauth2, scopes: { default: [] },
    fields: [{ name: 'appHost', title: 'Sign-in', choices: ['app.k.test', 'app.sandbox.k.test'] }, { name: 'apiHost', title: 'API', choices: ['api.k.test', 'api.sandbox.k.test'] }],
    auth: [{ ...oauth2.auth[0], authorizeUrl: 'https://{appHost}/authorize' }], http: { baseUrl: 'https://{apiHost}', host: '*.k.test' } }),
    [`${HOST_SPLIT} (oauth2)`, `${ONE_CHOSEN_HOST} (oauth2)`]],
  ['a callback value beside a key sign-in', defineProvider({ ...realmed, fields: [secret], auth: [oauth2.auth[0], { kind: 'key' }] }),
    [`${CALLBACK_VALUE} (oauth2)`, `${CALLBACK_VALUE} (key)`]],
  // A later sign-in's own save is checked as the entry's is, on its narrowing: no callback value, no token answer on a key.
  ['a callback value in a later key\'s own save', defineProvider({ ...key, fields: [secret], scopes: { default: [] }, identify: { request: { path: '/me' }, id: 'id' },
    auth: [oauth2.auth[0], { kind: 'key', save: { realmId: 'callback.realmId' } }] }), [`${CALLBACK_VALUE} (key)`]],
  ['a token answer in a later key\'s own save', defineProvider({ ...key, fields: [secret], scopes: { default: [] }, identify: { request: { path: '/me' }, id: 'id' },
    auth: [oauth2.auth[0], { kind: 'key', save: { team: 'tokenAnswer.team' } }] }),
    ['no `tokenAnswer.*` on a key entry, except in an `id` or `name` list ending on a path of identify\'s requested answer, beside an OAuth 2 or token sign-in (key)']],
  ["a key both a later key's field and its own save key", defineProvider({ ...key, scopes: { default: [] }, identify: { request: { path: '/me' }, id: 'id' },
    auth: [oauth2.auth[0], { kind: 'key', fields: [secret, { name: 'site', title: 'Site' }], save: { site: 'site' } }] }),
    ["`save` keys apart from the fields' names (key)"]],
])('%s breaks only its rule', (_, entry, rules) => { expect(broken(entry)).toEqual(rules); });

test.each<[string, Entry]>([
  ['a plain field identify reads on an OAuth entry', defineProvider({ ...oauth2, scopes: { default: [] }, fields: [{ name: 'site', title: 'Site' }],
    identify: { request: { path: '/me' }, id: 'id', name: '{connection.site}' } })],
  // Mattermost's shape: every URL and the base on the host typed, and a key beside OAuth 2.
  ['an OAuth 2 sign-in and a key on a typed host', defineProvider({ ...key, fields: [{ name: 'host', title: 'Host' }, secret], scopes: { default: [] },
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://{host}/oauth/authorize', tokenUrl: 'https://{host}/oauth/token' }, { kind: 'key' }],
    revoke: { url: 'https://{host}/oauth/revoke', token: ['refresh'] }, http: { baseUrl: 'https://{host}/api', host: '*' } })],
  // A later key's own base on one of several fixed domains.
  ['a later key with its own base on a list of host patterns', defineProvider({ ...key, scopes: { default: [] }, identify: { request: { path: '/me' }, id: 'id' },
    auth: [oauth2.auth[0], { kind: 'key', fields: [{ name: 'host', title: 'Host', choices: ['a.k.test', 'b.k.example'] }, secret],
      http: { baseUrl: 'https://{host}', host: ['*.k.test', '*.k.example'] } }] })],
  // Outline's shape: OAuth 2 on the cloud host, a key with its own fields on a host the person types.
  ['OAuth 2 on a fixed host beside a key with its own typed base', defineProvider({ ...key, scopes: { default: [] }, identify: { request: { path: '/me' }, id: 'id' },
    auth: [oauth2.auth[0], { kind: 'key', fields: [{ name: 'host', title: 'Host' }, secret], http: { baseUrl: 'https://{host}/api', host: '*' } }] })],
  // GitLab's shape: a typed host whose default is the cloud's bare name.
  ['a typed host whose default is a bare host name', defineProvider({ ...key, auth: [{ kind: 'key' }], identify: { request: { path: '/me' }, id: 'id' },
    fields: [{ name: 'host', title: 'Host', default: 'gitlab.k.test' }, secret], http: { baseUrl: 'https://{host}/api', host: '*' } })],
  // Azure DevOps' shape: fixed OAuth 2 URLs, a value only in the base's path.
  ['fixed OAuth 2 URLs and a plain field in the base\'s path', defineProvider({ ...oauth2, scopes: { default: [] }, fields: [{ name: 'org', title: 'Organization' }],
    http: { baseUrl: 'https://api.k.test/{org}' } })],
  ["Wrike's shape: the base and the refresh on the host the token answer names", defineProvider(named)],
  // A choice in the authorize URL's path beside a named base: each choice fills only the URLs that name its field.
  ['a named base beside an authorize URL whose path segment is chosen', defineProvider({ ...named, fields: [{ name: 'tenant', title: 'Tenant',
    choices: ['common', 'organizations'], default: 'common' }], auth: [{ ...named.auth[0], authorizeUrl: 'https://login.k.test/{tenant}/authorize' }] })],
  // `choices` in the path is no chosen host: a typed host on `'*'` may hold one.
  ['a typed host on `*` with a path segment from `choices`', defineProvider({ ...key, auth: [{ kind: 'key' }], identify: { request: { path: '/me' }, id: 'id' },
    fields: [secret, { name: 'host', title: 'Host' }, { name: 'version', title: 'Version', choices: ['v1', 'v2'], default: 'v2' }],
    http: { baseUrl: 'https://{host}/{version}', host: '*' } })],
  // Typeform's shape: the base chosen from a closed list, beside fixed OAuth 2 URLs on another host.
  ['a chosen base beside fixed OAuth 2 URLs', defineProvider({ ...oauth2, scopes: { default: [] }, identify: { request: { path: '/me' }, id: 'id' },
    fields: [{ name: 'apiHost', title: 'Region', choices: ['api.k.test', 'api.eu.k.test'], default: 'api.k.test' }],
    http: { baseUrl: 'https://{apiHost}', host: ['api.k.test', 'api.eu.k.test'] } })],
  // Zoho's shape: the token URL on the data centre chosen, the base on the API host the token answer names, its own `send`.
  ['a chosen token host beside a named base', defineProvider({ ...named, fields: [{ name: 'region', title: 'Region', choices: ['login.k.test', 'login.eu.k.test'] }],
    auth: [{ ...named.auth[0], tokenUrl: 'https://{region}/token', refreshUrl: 'https://{region}/token', send: { header: 'authorization', value: 'Zoho {token}' } }] })],
  ["Pipedrive's shape: the base on the origin the token answer names, the refresh fixed", defineProvider({ ...named,
    save: { apiDomain: 'tokenAnswer.api_domain' }, auth: [{ ...named.auth[0], refreshUrl: 'https://login.k.test/token' }],
    http: { baseUrl: 'https://{apiDomain}/api/v1', host: '*.k.test' } })],
  // HubSpot's shape: OAuth 2's id from the token answer, the key's from identify's answer, which the engine reads next.
  ['an id list from the token answer, then identify\'s answer, beside OAuth 2 and a key', defineProvider({ ...key, fields: [secret],
    scopes: { default: [] }, auth: [oauth2.auth[0], { kind: 'key' }], identify: { request: { path: '/me' }, id: ['tokenAnswer.hub_id', 'portalId'] } })],
  // The app's own key: e-conomic's in a header, Postscript's in `authorization` after Bearer, BILL's in a token request's body.
  ["e-conomic's shape: the app's own key in its own header beside the person's", defineProvider({ ...key, fields: [secret],
    auth: [{ kind: 'key', send: { header: 'x-grant' } }], http: { ...key.http, headers: { 'x-app-secret': '{appKey}' } } })],
  ["Postscript's shape: the app's own key in `authorization` after Bearer, the person's in another header", defineProvider({ ...key, fields: [secret],
    auth: [{ kind: 'key', send: { header: 'x-shop-token' } }], http: { ...key.http, headers: { authorization: 'Bearer {appKey}' } } })],
  ["BILL's shape: the app's own key in a token request's body and in a header", defineProvider({ ...key, fields: [{ name: 'user', title: 'User' }, secret],
    auth: [{ kind: 'token', request: { url: 'https://k.test/login', json: true, body: { username: '{user}', password: '{apiKey}', devKey: '{appKey}' }, token: 'sessionId' },
      send: { header: 'sessionid' } }], http: { ...key.http, headers: { devkey: '{appKey}' } } })],
  ['an OAuth 2 entry whose calls carry the app\'s own key', defineProvider({ ...oauth2, scopes: { default: [] }, http: { ...key.http, headers: { 'x-app-key': '{appKey}' } } })],
  ...([['a `since` bound in a cursor list\'s query', 'GET', 'query'], ['a `since` bound in a POSTed cursor list\'s body', 'POST', 'body']] as const)
    .map(([label, method, place]): [string, Entry] => [label, defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret],
      paging: { cursor: { kind: 'cursor', next: 'next', send: place === 'query' ? { query: 'after' } : { body: 'after' } } },
      operations: { 'items.list': { docs: 'https://k.test/docs/items', method, kind: 'read', path: '/items', paging: 'cursor', records: 'items',
        since: { param: 'changed' }, params: { changed: { in: place, type: 'string' } }, result: { items: [{ id: 'string' }], 'next?': 'string' } } } })]),
  ...([['a `since` bound on a next-link list marked `linkCursor: true`', { kind: 'nextUrl', next: 'next', linkCursor: true }],
    ['a `since` bound on a link-header list marked `linkCursor: true`', { kind: 'linkHeader', linkCursor: true }]] as const).map(([label, shape]): [string, Entry] => [label,
    defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], paging: { linked: shape },
      operations: { 'items.list': { docs: 'https://k.test/docs/items', path: '/items', paging: 'linked', records: 'items', since: { param: 'changed' },
        params: { changed: { in: 'query', type: 'string' } }, result: { items: [{ id: 'string' }] } } } })]),
  ['a `since` bound beside a last record\'s value', defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret],
    paging: { last: { kind: 'last', next: 'id', send: { query: 'after' }, list: 'items' } },
    operations: { 'items.list': { docs: 'https://k.test/docs/items', path: '/items', paging: 'last', records: 'items', since: { param: 'changed' },
      params: { changed: { in: 'query', type: 'string' } }, result: { items: [{ id: 'string' }] } } } })],
])('%s breaks no rule', (_, entry) => { expect(broken(entry)).toEqual([]); });

test("a later sign-in's own host may list several patterns, as `http.host` may", () => {
  const listed = { ...key, fields: [secret], scopes: { default: [] }, auth: [oauth2.auth[0], { kind: 'key',
    fields: [{ name: 'host', title: 'Host' }, secret], http: { baseUrl: 'https://{host}', host: ['*.k.test', '*.k.example'] } }] };
  expect(entrySchema.safeParse(listed).error).toBeUndefined();
});

test('a token request whose body holds an object fails the schema, with what to fix', () => {
  const bad = { ...tokened, auth: [{ ...tokened.auth[0], request: { ...tokened.auth[0].request, body: { grant: { type: 'x' } } } }] };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual(["a token request's body is a flat record of templates"]);
});

test.each([[['scope', 'scope']], [['code']], [['client_id', 'scope']]])("an OAuth 2 sign-in repeating %j fails the schema, with what to fix", repeat => {
  const bad = { ...oauth2, scopes: { default: ['a'], requireGranted: true }, auth: [{ ...oauth2.auth[0], repeat }] };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual([REPEAT_NAME]);
});

test("a key repeating a parameter fails the schema: only an OAuth 2 sign-in has token requests to repeat it on", () => {
  expect(entrySchema.safeParse({ ...key, fields: [secret], auth: [{ kind: 'key', repeat: ['scope'] }] }).success).toBe(false);
});

test("an OAuth 2 sign-in's `send` by query fails the schema, with what to fix: the token would sit in a URL", () => {
  const bad = { ...oauth2, scopes: { default: [] }, auth: [{ ...oauth2.auth[0], send: { query: { access_token: '{token}' } } }] };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual([OAUTH_SEND]);
});

test('a query send that names no parameter fails the schema, with what to fix', () => {
  const bad = { ...key, auth: [{ kind: 'key', send: { query: {} } }], fields: [secret] };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual(['a query send names at least one parameter']);
});

test("a webhook `hash` other than 'sha1' fails the schema, with what to fix", () => {
  const bad = { ...key, auth: [{ kind: 'key' }], fields: [secret], webhook: { kind: 'hmac', header: 'x-signature', hash: 'md5' } };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual(["`hash` is 'sha1' or left out (SHA-256)"]);
});

test.each(['base64url', 'utf8', ''])("a webhook `secret` of %j fails the schema, with what to fix", value => {
  const bad = { ...key, auth: [{ kind: 'key' }], fields: [secret], webhook: { kind: 'hmac', header: 'x-signature', secret: value } };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message))
    .toEqual(["`secret` is 'base64', 'hex' or left out (the key is the secret's own bytes)"]);
});

test.each<[string, Record<string, unknown>]>([
  ['hmac', { header: 'x-signature', signed: '{timestamp}{body}', timestamp: { header: 'x-t', unit: 'ms' } }],
  ['hmac', { header: 'stripe-signature', signed: '{timestamp}.{body}', part: 'v1', timestamp: { part: 't', unit: 'epochSeconds' } }],
  ['ed25519', { header: 'x-signature-ed25519', signed: '{timestamp}{body}', timestamp: { header: 'x-t', unit: 'iso' } }],
  ['hmac', { header: 'x-signature', signed: '{timestamp}.{body}', part: 'v1', timestamp: { part: 't', unit: 'httpDate' } }],
  ['hmac', { header: 'x-signature', timestamp: { path: 'sent_at', unit: 'httpDate' } }],
])('a `%s` webhook timestamp in a unit the engine does not read (%j) fails the schema, with what to fix', (kind, parts) => {
  const bad = { ...key, auth: [{ kind: 'key' }], fields: [secret], webhook: { kind, ...parts } };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message))
    .toEqual([STAMP_UNIT]);
});

test.each<[string, Record<string, unknown>, string]>([
  ...[{ header: 'x-t', unit: 'epochMs' }, { header: 'x-t', toleranceSeconds: 60 }, { part: 't', unit: 'iso8601' }, { part: 't', toleranceSeconds: 5 }]
    .map((stamp): [string, Record<string, unknown>, string] => ['hmac', { header: 'x-signature', signed: '{timestamp}.{body}', part: 'v1',
      timestamp: { ...stamp, unchecked: true } }, "an `unchecked` timestamp's age is never compared: leave out its `unit` and `toleranceSeconds`"]),
  ...[false, 'true', 1].map((value): [string, Record<string, unknown>, string] => ['hmac', { header: 'x-signature', signed: '{timestamp}.{body}',
    timestamp: { header: 'x-t', unchecked: value } }, '`unchecked` is `true` or left out (the timestamp is checked)']),
  ['ed25519', { header: 'x-signature-ed25519', signed: '{timestamp}{body}', timestamp: { header: 'x-t', unchecked: true } }, 'Unrecognized key: "unchecked"'],
])('a `%s` webhook timestamp %j fails the schema, with what to fix', (kind, parts, message) => {
  const bad = { ...key, auth: [{ kind: 'key' }], fields: [secret], webhook: { kind, ...parts } };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual([message]);
});

test.each<[string, Record<string, unknown>]>([
  ...[{ unchecked: true }, { header: 'x-t' }, { part: 't' }, { header: 'x-t', unit: 'epochMs' }].map((parts): [string, Record<string, unknown>] =>
    ['hmac', { header: 'x-signature', part: 'v1', timestamp: { path: 'sent_at', ...parts } }]),
  ['ed25519', { header: 'x-signature-ed25519', timestamp: { path: 'sent_at', header: 'x-t' } }],
  ['ed25519', { header: 'x-signature-ed25519', timestamp: { path: 'sent_at', unchecked: true } }],
])('a `%s` webhook body timestamp %j fails the schema, with what to fix', (kind, parts) => {
  const bad = { ...key, auth: [{ kind: 'key' }], fields: [secret], webhook: { kind, ...parts } };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual([BODY_TIME]);
});

test.each(['', 'a..b', '__proto__.at', 'meta.constructor'])('a webhook body timestamp path %j fails the schema, with what to fix', path => {
  const bad = { ...key, auth: [{ kind: 'key' }], fields: [secret], webhook: { kind: 'hmac', header: 'x-signature', timestamp: { path } } };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual([BODY_PATH]);
});

test.each<[string, Record<string, unknown>, string]>([
  ['token', { header: 'x-token', timestamp: { path: 'sent_at' } }, 'a `token` webhook takes only its `header` (and `deliveryId` and `challenge`): leave the rest out'],
  ['basic', { timestamp: { path: 'sent_at' } }, 'a `basic` webhook takes only `deliveryId` and `challenge`: its header is `authorization`, leave the rest out'],
  ['standard', { timestamp: { path: 'sent_at' } }, 'a `standard` webhook takes no `header`, `signed`, `timestamp`, `prefix` or `secret`: Standard Webhooks fixes them'],
])('a `%s` webhook with a body timestamp %j fails the schema: the scheme signs or reads no body time', (kind, parts, message) => {
  const bad = { ...key, auth: [{ kind: 'key' }], fields: [secret], webhook: { kind, ...parts } };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual([message]);
});

test.each([[{ kind: 'hmac', header: 'x-signature', timestamp: { path: 'timestamp', unit: 'iso8601', toleranceSeconds: 60 } }],
  [{ kind: 'hmac', header: 'x-signature', signed: '{method} {url} {body}', timestamp: { path: 'meta.sent' } }],
  [{ kind: 'ed25519', header: 'x-signature-ed25519', timestamp: { path: 'webhookTimestamp', unit: 'epochMs' } }]] as const)('the body timestamp %j passes the schema and every rule', webhook => {
  const entry = defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], webhook });
  expect(entrySchema.safeParse(entry).error).toBeUndefined();
  expect(Object.keys(runnable).filter(rule => !runnable[rule as Rule](entry))).toEqual([]);
});

test.each<[string, Record<string, unknown>, string]>([
  ...['\t', '|', ',;', ''].map((between): [string, Record<string, unknown>, string] => ['hmac', { header: 'x-signature', part: 'v1', between },
    "`between` is ',', ' ' or ';', or left out (',' with `part`)"]),
  ['ed25519', { header: 'x-signature-ed25519', between: ' ' }, 'Unrecognized key: "between"'],
  ['token', { header: 'x-token', between: ' ' }, 'a `token` webhook takes only its `header` (and `deliveryId` and `challenge`): leave the rest out'],
])('a `%s` webhook with the separator %j fails the schema, with what to fix', (kind, parts, message) => {
  const bad = { ...key, auth: [{ kind: 'key' }], fields: [secret], webhook: { kind, ...parts } };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual([message]);
});

test.each(['prefix', 'encoding', 'hash', 'secret', 'part', 'between'])('a `publicKey` webhook with `%s` fails the schema, with what to fix', part => {
  const bad = { ...key, auth: [{ kind: 'key' }], fields: [secret], webhook: { kind: 'publicKey', header: 'x-sig', algorithm: 'rsa-sha256', [part]: part === 'encoding' ? 'base64' : 'x' } };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message))
    .toEqual(['a `publicKey` webhook takes no `prefix`, `encoding`, `hash`, `secret`, `part` or `between`: leave them out']);
});

test.each<[string, Record<string, unknown>, string]>([
  ...['rsa-sha1', 'RSA-SHA256', 'rs256', 'ed25519', undefined].map((algorithm): [string, Record<string, unknown>, string] => ['the algorithm', { algorithm },
    "`algorithm` is 'rsa-sha256' or 'rsa-sha512': the entry's, never the delivery's"]),
  ...['X-Key-Id', 'x key', ''].map((keyId): [string, Record<string, unknown>, string] => ['the key id header', { algorithm: 'rsa-sha256', keyId }, headerMessage]),
  ['an unchecked timestamp', { algorithm: 'rsa-sha256', signed: '{timestamp}.{body}', timestamp: { header: 'x-t', unchecked: true } }, 'Unrecognized key: "unchecked"'],
  ['a timestamp unit', { algorithm: 'rsa-sha256', signed: '{timestamp}.{body}', timestamp: { header: 'x-t', unit: 'iso' } }, STAMP_UNIT],
  ['an HTTP-date body time', { algorithm: 'rsa-sha256', timestamp: { path: 'sent', unit: 'httpDate' } }, STAMP_UNIT],
])('a `publicKey` webhook with %s %j fails the schema, with what to fix', (_name, parts, message) => {
  const bad = { ...key, auth: [{ kind: 'key' }], fields: [secret], webhook: { kind: 'publicKey', header: 'x-sig', ...parts } };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual([message]);
});

test.each([[{ kind: 'publicKey', header: 'x-lxo-signature', algorithm: 'rsa-sha512' }],
  [{ kind: 'publicKey', header: 'x-sig', algorithm: 'rsa-sha256', signed: '{timestamp}.{body}', timestamp: { header: 'x-ts', unit: 'iso8601' }, keyId: 'x-key-id' }],
  [{ kind: 'publicKey', header: 'x-sig', algorithm: 'rsa-sha256', signed: '{timestamp}.{body}', timestamp: { header: 'x-ts', unit: 'httpDate' } }],
  [{ kind: 'publicKey', header: 'x-sig', algorithm: 'rsa-sha256', timestamp: { path: 'sent', unit: 'iso8601' }, deliveryId: { body: ['id'] } }]] as const)('the `publicKey` webhook %j passes the schema and every rule', webhook => {
  const entry = defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], webhook });
  expect(entrySchema.safeParse(entry).error).toBeUndefined();
  expect(Object.keys(runnable).filter(rule => !runnable[rule as Rule](entry))).toEqual([]);
});

test.each(['prefix', 'encoding', 'hash', 'part'])('an `ed25519` webhook with `%s` fails the schema, with what to fix', part => {
  const bad = { ...key, auth: [{ kind: 'key' }], fields: [secret],
    webhook: { kind: 'ed25519', header: 'x-signature-ed25519', [part]: part === 'encoding' ? 'base64' : 'x' } };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message))
    .toEqual(['an `ed25519` webhook takes no `prefix`, `encoding`, `hash` or `part`: leave them out']);
});

test.each<[string, Record<string, unknown>]>([
  ['a send header', { auth: [{ kind: 'key', send: { header: 'x key' } }] }],
  ["a webhook's header", { webhook: { kind: 'hmac', header: 'X Signature' } }],
  ['a timestamp header', { webhook: { kind: 'hmac', header: 'x-signature', signed: '{timestamp}{body}', timestamp: { header: 'x-timestamp:' } } }],
  ['a delivery id header', { webhook: { kind: 'standard', deliveryId: { header: 'Webhook-Id' } } }],
  ...['X-Front-Challenge', 'x front-challenge', 'x-front-challenge:', ''].map((header): [string, Record<string, unknown>] => [`a challenge header ${JSON.stringify(header)}`,
    { webhook: { kind: 'hmac', header: 'x-signature', challenge: { echo: { header }, text: true } } }]),
  ["a condition's header", { errors: { rules: [{ when: { header: 'X-Error' }, code: 'rejected' }] } }],
  ['a header the entry sends on every call', { http: { ...key.http, headers: { 'X-Api-Version': '2' } } }],
  ["a rate limit's wait header", { http: { ...key.http, rateLimit: { when: [{ status: 403, wait: { header: 'x reset', unit: 'epochSeconds' } }] } } }],
  ["a retry's wait header", { http: { ...key.http, retry: { wait: { header: 'RateLimit-Reset', unit: 's' } } } }],
  ["one of a retry's wait headers", { http: { ...key.http, retry: { wait: { header: ['ratelimit-reset', 'RateLimit-User-Reset'], unit: 's' } } } }],
])('%s that is no lowercase HTTP token fails the schema, with what to fix', (_, parts) => {
  const bad = { ...key, auth: [{ kind: 'key' }], fields: [secret], ...parts };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual([headerMessage]);
});

test.each<[string, Record<string, unknown>, string]>([
  ...['k{token}\r\nx-evil: 1', '€ {token}'].map((value): [string, Record<string, unknown>, string] => [`a send value ${JSON.stringify(value)}`,
    { auth: [{ kind: 'key', send: { header: 'x-api-key', value } }] }, SEND_VALUE]),
  ...['v1\r\nx-evil: 1', 'v\u00001', '\t'].map((value): [string, Record<string, unknown>, string] => [`an \`http.headers\` value ${JSON.stringify(value)}`,
    { http: { ...key.http, headers: { 'x-version': value } } }, 'an `http.headers` value holds no control character']),
  ['a challenge that compares nothing', { webhook: { kind: 'ed25519', header: 'x-signature-ed25519', challenge: { when: { path: 'type' }, echo: 'type' } } },
    'a `challenge.when` compares a value: give `equals` or `in`'],
  ['a challenge from an empty query name', { webhook: { kind: 'hmac', header: 'x-signature', challenge: { echo: { query: '' }, text: true, unsigned: true } } },
    'a challenge `query` names its parameter: give the name'],
  ['a challenge from a header answered as JSON', { webhook: { kind: 'hmac', header: 'x-signature', challenge: { when: { path: 'type', equals: 'sync' },
    echo: { header: 'x-challenge' } } } }, 'a challenge read from a query or a header is answered as text: give `text: true`'],
  ['a challenge from a query answered as JSON', { webhook: { kind: 'standard', challenge: { echo: { query: 'challenge' }, unsigned: true } } },
    'a challenge read from a query or a header is answered as text: give `text: true`'],
])('%s fails the schema, with what to fix', (_, parts, message) => {
  const bad = { ...key, auth: [{ kind: 'key' }], fields: [secret], ...parts };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual([message]);
});

test.each<[string, Record<string, unknown>, string]>([
  ['`retry.waitFromBody`', { retry: { waitFromBody: { path: 'wait', unit: 'ms' } } }, 'Unrecognized key: "waitFromBody"'],
  ["a rate-limit rule's `resetAt`", { rateLimit: { when: [{ status: 403, resetAt: { header: 'x-reset', unit: 'epochSeconds' } }] } },
    'Unrecognized key: "resetAt"'],
  ['a wait with both a header and a path', { retry: { wait: { header: 'x-reset', path: 'wait', unit: 's' } } },
    'a `wait` reads one `header` (or a list of headers) or one `path`'],
  ['a wait in minutes', { retry: { wait: { header: 'x-reset', unit: 'min' } } }, WAIT_UNIT],
  ['an HTTP-date wait read from the body', { retry: { wait: { path: 'reset', unit: 'httpDate' } } }, WAIT_UNIT],
  ['an empty `retry.unless`', { retry: { unless: [] } }, RETRY_UNLESS],
  ['an empty `retry.unless` condition', { retry: { unless: [{ status: 429, path: 'policyName', equals: 'DAILY' }, {}] } }, RETRY_UNLESS],
  ['a `retry.unless` condition on two values', { retry: { unless: [{ header: 'x-retry', path: 'retry', equals: 'false' }] } },
    'a condition compares one header or one path, and a header only to a string'],
])('%s fails the schema, with what to fix', (_, http, message) => {
  const bad = { ...key, auth: [{ kind: 'key' }], fields: [secret], http: { ...key.http, ...http } };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual([message]);
});

test.each<[string, object, string]>([
  ['a header parameter named with a capital', { From: { in: 'header', type: 'string' } }, headerMessage],
  ['an empty literal type', { kind: { in: 'body', type: { kind: '' } } }, EMPTY_LITERAL],
  ['a one-value enum', { state: { in: 'query', type: 'string', enum: ['open'] } }, ONE_VALUE_ENUM],
  ['a header parameter named with a space', { 'x from': { in: 'header', type: 'string' } }, headerMessage],
])('%s fails the schema, with what to fix', (_, params, message) => {
  const bad = { ...key, auth: [{ kind: 'key' }], fields: [secret], operations: { add: { method: 'POST', path: '/items', params } } };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual([message]);
});

test('an `ed25519` webhook with an unknown key such as `signd` gets the ordinary message', () => {
  const bad = { ...key, auth: [{ kind: 'key' }], fields: [secret], webhook: { kind: 'ed25519', header: 'x-signature-ed25519', signd: '{body}' } };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual(['Unrecognized key: "signd"']);
});

test.each<[Record<string, unknown>, string]>([
  [{ kind: 'cursor', next: 'next', send: { query: 'cursor' }, zeroBased: true }, 'Unrecognized key: "zeroBased"'],
  [{ kind: 'nextUrl', next: 'next', zeroBased: true }, 'Unrecognized key: "zeroBased"'],
  [{ kind: 'page', send: { query: 'page' }, zeroBased: false }, '`zeroBased` is `true` or left out (the first page is 1)'],
  [{ kind: 'offset', send: { query: 'offset' }, zeroBased: true }, 'Unrecognized key: "zeroBased"'],
  [{ kind: 'linkHeader', zeroBased: true }, 'Unrecognized key: "zeroBased"'],
  ...[{ kind: 'cursor', next: 'next', send: { query: 'cursor' } }, { kind: 'page', send: { query: 'page' } }, { kind: 'offset', send: { query: 'offset' } },
    { kind: 'last', next: 'id', send: { query: 'after' } }].map((shape): [Record<string, unknown>, string] => [{ ...shape, linkCursor: true }, 'Unrecognized key: "linkCursor"']),
  ...[{ kind: 'linkHeader' }, { kind: 'nextUrl', next: 'next' }].map((shape): [Record<string, unknown>, string] => [{ ...shape, linkCursor: false },
    "`linkCursor` is `true` or left out: only where the provider's page shows the link carries a cursor"]),
  [{ kind: 'page', send: { query: 'page' }, first: 1, zeroBased: true }, '`first` and `zeroBased` are never together: `first: 1` counts from 1'],
  [{ kind: 'page', send: { query: 'page' }, first: 0 }, "a `page` shape's `first` is `1`: a walk counted from 0 sends nothing first"],
  [{ kind: 'offset', send: { query: 'offset' }, first: 2 }, "an `offset` shape's `first` is `0` or `1`, the value its page names first"],
  ...[{ kind: 'cursor', next: 'next', send: { query: 'cursor' } }, { kind: 'last', next: 'id', send: { query: 'after' } }, { kind: 'linkHeader' }, { kind: 'nextUrl', next: 'next' }]
    .map((shape): [Record<string, unknown>, string] => [{ ...shape, first: 1 }, 'Unrecognized key: "first"']),
  [{ kind: 'last', next: 'cursor', send: { query: 'cursor' }, zeroBased: true }, 'Unrecognized key: "zeroBased"'],
  [{ kind: 'last', next: 'cursor', send: { query: 'cursor' }, pathPrefix: '/me/' }, 'Unrecognized key: "pathPrefix"'],
  [{ kind: 'last', next: '', send: { query: 'cursor' } }, "a `last` shape's `next` is the key of the last record that holds the next value: give it one"],
  [{ kind: 'linkHeader', next: 'next' }, 'Unrecognized key: "next"'],
  [{ kind: 'linkHeader', more: 'has_more' }, 'Unrecognized key: "more"'],
  [{ kind: 'cursor', next: 'next', send: { variables: '' } }, 'a `variables` place names the GraphQL variable: give the name'],
  ...['a.__proto__.x', 'constructor', 'page.prototype', 'page..number', '', 'page.'].map((body): [Record<string, unknown>, string] => [{ kind: 'cursor', next: 'next', send: { body } },
    'a `body` place is a dotted path of keys: no empty segment, and no `__proto__`, `constructor` or `prototype`']),
  [{ kind: 'cursor', next: 'next', send: { query: 'cursor' }, total: { pages: 'pages' } }, 'Unrecognized key: "total"'],
  [{ kind: 'last', next: 'id', send: { query: 'after' }, total: { entries: 'total' } }, 'Unrecognized key: "total"'],
  [{ kind: 'nextUrl', next: 'next', total: { entries: 'total' } }, 'Unrecognized key: "total"'],
  [{ kind: 'linkHeader', total: { entries: 'total' } }, 'Unrecognized key: "total"'],
  [{ kind: 'offset', send: { query: 'offset' }, total: { pages: '' } }, "a `total` is a path to the answer's count: give it"],
  [{ kind: 'page', send: { query: 'page' }, total: { pages: 'pages', entries: 'total' } }, 'a `total` counts `pages` or `entries`: give one of them'],
  [{ kind: 'page', send: { query: 'page' }, total: {} }, 'a `total` counts `pages` or `entries`: give one of them'],
  [{ kind: 'page', send: { query: 'page' }, total: { entries: '' } }, "a `total` is a path to the answer's count: give it"],
  ...['me', '/me', 'me/'].flatMap(pathPrefix => [{ kind: 'linkHeader', pathPrefix }, { kind: 'nextUrl', next: 'next', pathPrefix }]
    .map((shape): [Record<string, unknown>, string] => [shape, '`pathPrefix` is a whole directory: start and end it with `/` (`/me/`)'])),
])('a paging shape %j fails the schema, with what to fix', (shape, message) => {
  const bad = { ...key, auth: [{ kind: 'key' }], fields: [secret], paging: { list: shape } };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual([message]);
});

test.each([...['', 'v 1', 'v1,t', 'v1=', '\tv1'].map(part => ({ part })), ...['t,', 't=', 't t'].map(name => ({ part: 'v1', timestamp: { part: name } }))])(
  'an `hmac` webhook with %j fails the schema, with what to fix', parts => {
    const bad = { ...key, auth: [{ kind: 'key' }], fields: [secret], webhook: { kind: 'hmac', header: 'stripe-signature', ...parts } };
    expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message))
      .toEqual(['a `part` names one `name=value` piece: give it a name with no `,`, `=` or space']);
  });

test.each<[string, Record<string, unknown>, string]>([
  ['token', { header: 'x-goog-channel-token', prefix: 'x' }, 'a `token` webhook takes only its `header` (and `deliveryId` and `challenge`): leave the rest out'],
  ['token', { header: 'x-goog-channel-token', timestamp: { header: 'x-t' } }, 'a `token` webhook takes only its `header` (and `deliveryId` and `challenge`): leave the rest out'],
  ['token', {}, 'Invalid input: expected string, received undefined'],
  ['token', { header: 'x-goog-channel-token', secret: 'hex' }, 'a `token` webhook takes only its `header` (and `deliveryId` and `challenge`): leave the rest out'],
  ['ed25519', { header: 'x-signature-ed25519', secret: 'hex' }, 'Unrecognized key: "secret"'],
  ...([{ header: 'authorization' }, { prefix: 'Basic ' }, { signed: '{body}' }, { timestamp: { header: 'x-t' } }, { secret: 'base64' },
    { deliveryld: { header: 'x-id' } }] as const).map((parts): [string, Record<string, unknown>, string] => ['basic', parts,
      'a `basic` webhook takes only `deliveryId` and `challenge`: its header is `authorization`, leave the rest out']),
  ['standard', { deliveryld: { header: 'webhook-id' } }, 'Unrecognized key: "deliveryld"'],
  ...['', 'events.', 'a..b'].map((each): [string, Record<string, unknown>, string] => ['standard', { deliveryId: { each, body: ['id'] } }, EACH_PATH]),
  ['standard', { deliveryId: { each: 'events', body: [] } }, 'Too small: expected array to have >=1 items'],
  ...[true, 'events'].map((each): [string, Record<string, unknown>, string] => ['standard', { deliveryId: { each, body: ['id', 'type'] } }, EACH_ONE]),
  ...['header', 'signed', 'timestamp', 'prefix', 'secret'].map((part): [string, Record<string, unknown>, string] => ['standard',
    { [part]: part === 'timestamp' ? { header: 'webhook-timestamp' } : 'x' },
    'a `standard` webhook takes no `header`, `signed`, `timestamp`, `prefix` or `secret`: Standard Webhooks fixes them']),
])('a `%s` webhook with %j fails the schema, with what to fix', (kind, parts, message) => {
  const bad = { ...key, auth: [{ kind: 'key' }], fields: [secret], webhook: { kind, ...parts } };
  expect(entrySchema.safeParse(bad).error?.issues.map(issue => issue.message)).toEqual([message]);
});


test('a header delivery id on a scheme whose id header is signed or that signs nothing, and a body id on a signed one, pass every rule', () => {
  for (const webhook of [{ kind: 'standard', deliveryId: { header: 'webhook-id' } }, { kind: 'basic', deliveryId: { header: 'x-pm-webhook-trace-id' } },
    { kind: 'token', header: 'x-token', deliveryId: { header: 'x-id' } }, { kind: 'hmac', header: 'x-signature', deliveryId: { body: ['id'] } },
    { kind: 'ed25519', header: 'x-signature-ed25519', deliveryId: { body: ['event.id'] } },
    { kind: 'hmac', header: 'x-signature', deliveryId: { each: 'events', body: ['id'] } }, { kind: 'token', header: 'x-token', deliveryId: { each: true, body: ['event.id'] } }] as const) {
    const good = defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], webhook });
    expect(Object.keys(runnable).filter(rule => !runnable[rule as Rule](good))).toEqual([]);
    expect(entrySchema.safeParse(good).error).toBeUndefined();
  }
});

test("a base with a host from a field's choices and a path segment from a saved value passes every rule", () => {
  const good = defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret, { name: 'region', title: 'Region', choices: ['eu.k.test'] }],
    http: { baseUrl: 'https://{region}/sites/{siteId}', host: '*.k.test' }, identify: { request: { path: '/me' } }, save: { siteId: 'id' } });
  expect(Object.keys(runnable).filter(rule => !runnable[rule as Rule](good))).toEqual([]);
});

test('an entry whose operations keep every rule passes them all', () => {
  const good = defineProvider({ ...key, auth: [{ kind: 'key' }], fields: [secret], http: { ...key.http, bases: { upload: 'https://upload.k.test' } },
    paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'cursor' } }, links: { kind: 'linkHeader', pathPrefix: '/pages/' } },
    operations: {
      'pages.list': { docs: 'https://k.test/docs/pages', path: '/pages/{space}', paging: 'cursor', records: 'data.items',
        params: { space: { in: 'path', type: 'string', required: true }, q: { in: 'query', type: 'string' } },
        result: { data: { items: [{ id: 'string' }] }, 'next?': 'string' } },
      'pages.events': { docs: 'https://k.test/docs/events', path: '/events', paging: 'cursor', records: 'a.b', result: { 'a.b': ['string'], a: { b: 'string' } } },
      'requests.create': { docs: 'https://k.test/docs/requests', method: 'POST', path: '/requests', params: { title: { in: 'body', type: 'string', required: true },
        state: { in: 'query', type: 'open' }, inbox: { in: 'query', type: true }, parent: { in: 'body', type: { id: 'string' }, nullable: true } } },
      'then.later': { docs: 'https://k.test/docs/later', path: '/later' },
      'people.get': { docs: 'https://k.test/docs/people', method: 'POST', path: '/people', anyOf: [['email'], ['person.name', 'person.company.domain']],
        params: { email: { in: 'body', type: 'string' }, person: { in: 'body', type: { 'name?': 'string', 'company?': { domain: 'string' } }, required: true } } },
      me: { docs: 'https://k.test/docs/me', graphql: 'query Me($first: Int) { me { id } }', params: { first: { in: 'variables', type: 'integer' } } },
      'incidents.create': { docs: 'https://k.test/docs/incidents', method: 'POST', path: '/incidents', params: { from: { in: 'header', type: 'string', required: true },
        'x-version': { in: 'header', type: '2026-05-01', required: true, description: 'The version this operation needs.' },
        'x-dry-run': { in: 'header', type: false } } },
      'files.create': { docs: 'https://k.test/docs/files', method: 'POST', path: '/files', multipart: true, base: 'upload',
        params: { file: { in: 'form', type: 'bytes', required: true }, fileName: { in: 'form', type: 'string', required: true },
          tags: { in: 'form', type: ['string'] }, overwriteFile: { in: 'form', type: false, required: true } }, result: { fileId: 'string' } },
      'objects.create': { docs: 'https://k.test/docs/objects-create', method: 'POST', path: '/objects/{key}', result: { key: 'string' },
        params: { key: { in: 'path', type: 'string', required: true, segments: true }, file: { in: 'body', type: 'bytes', required: true } } },
      'objects.download': { docs: 'https://k.test/docs/objects', path: '/objects/{key}', result: 'bytes',
        params: { key: { in: 'path', type: 'string', required: true, segments: true } } },
    } });
  expect(Object.keys(runnable).filter(rule => !runnable[rule as Rule](good))).toEqual([]);
  expect(entrySchema.safeParse(good).error).toBeUndefined();
});

test.each([['json', true], ['request.create', true], ['paginate.all', true], ['then', true],
  ['requests.create', false], ['pages.markdown', false], ['jsonish', false], ['then.later', false], ['thenable', false]])('operation id %s alone is refused: %s', (id, taken) => {
  expect(clashing([id]) !== undefined).toBe(taken);
});

test('a header filled from a plain field and a saved value, a field named `authorization` among them, passes the schema and every rule', () => {
  const good = defineProvider({ ...key, fields: [{ name: 'authorization', title: 'Account' }, secret], auth: [{ kind: 'key', send: { header: 'x-api-key' } }],
    save: { tenant: 'id' }, identify: { request: { path: '/me' } }, http: { ...key.http, headers: { 'x-account': '{authorization}', 'x-tenant': 't-{tenant}', 'x-version': '2' } } });
  expect(Object.keys(runnable).filter(rule => !runnable[rule as Rule](good))).toEqual([]);
  expect(entrySchema.safeParse(good).error).toBeUndefined();
  // A plain field only a header reads is still one an OAuth 2 connect asks for.
  expect(runnable[OAUTH_READS](defineProvider({ ...oauth2, scopes: { default: [] }, fields: [{ name: 'region', title: 'Region' }],
    http: { ...key.http, headers: { 'x-region': '{region}' } } }))).toBe(true);
});
