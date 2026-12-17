import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import { lookupNames } from '../account.js';
import { signInWith, type Category, type Entry, type Field, type Shape, type Value } from '../catalogue.js';
import { finishConnect, startConnect } from '../connect.js';
import { ProviderHttpError } from '../errors.js';
import { callBase, credentialOf, filledBase } from '../http.js';
import { refreshGrant, revokeGrant } from '../oauth.js';
import { retryPolicy } from '../http-response.js';
import { BAD_KEY, catalogueEntries, catalogueRecordings, GOOD_KEY, recordedSignIn, replayEvidence, replayProblem, signIn } from '../kit.test-support.js';
import { appKeyPlaced, appPlaced, argumentShape, bytesPlaced, isImmutable, linkCursorPlaced, linkPlaced, callbackDerived, multipartPlaced, callbackNames, callbackRefused, clashing, declaredUrls, ENGINE_PARAMS, EXCHANGE_PARAMS, exchangeName, headPlaced, hostPart, hostSplit, isLiteral, isRead, jsonPlaced, firstPagePlaced, OAUTH_FORBIDDEN_HEADERS, optionalIn, optionalRecords, keepsPath, namedHosts, oauthUrls, pagedParam, pagedRecords, pagingPlaced, placement, placeholders, shapeAt, sinceRefused } from '../rules.js';
import { fakeDelivery, fakeFetch, fakeProvider, kitValues } from '../testing.js';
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
    description: z.string().optional(), segments: z.literal(true).optional(), firstPage: z.literal(true).optional(), whole: z.literal(true).optional() }))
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
/** A body place's path: no empty segment, none that names a prototype. */
const keyPath = (path: string) => path.split('.').every(segment => segment !== '' && !['__proto__', 'constructor', 'prototype'].includes(segment));
const bodyPathOf = (message: string) => z.string().refine(keyPath, `${message}: no empty segment, and no \`__proto__\`, \`constructor\` or \`prototype\``);
const bodyPath = bodyPathOf('a `body` place is a dotted path of keys');
/** What every webhook kind may declare. */
const EACH_PATH = "a `deliveryId.each` is the events list's path (no empty segment), or `true` for a body that is the list";
const EACH_ONE = "a `deliveryId` with `each` names one body path: `eventIds` joins several with `:`, so two lists of parts could read alike";
const webhookParts = { deliveryId: z.union([z.strictObject({ header: headerName }), z.strictObject({ body: z.array(z.string()).min(1),
  each: z.union([z.literal(true), z.string().refine(path => path.split('.').every(segment => segment !== ''), EACH_PATH)], EACH_PATH).optional() })
  .refine(id => id.each === undefined || id.body.length <= 1, EACH_ONE)]).optional(),
  challenge: z.strictObject({ when: when.refine(item => item.equals !== undefined || item.in !== undefined, 'a `challenge.when` compares a value: give `equals` or `in`').optional(),
    echo: z.union([z.string().min(1), z.strictObject({ query: z.string().min(1, 'a challenge `query` names its parameter: give the name') }),
      z.strictObject({ header: headerName })]),
    text: z.literal(true).optional(), unsigned: z.literal(true).optional(), hmac: z.string().regex(/^[\w-]+$/u, 'a challenge `hmac` names the answer key that carries the hash').optional() })
    .refine(item => typeof item.echo === 'string' || item.text === true, 'a challenge read from a query or a header is answered as text: give `text: true`')
    .refine(item => item.hmac === undefined || (typeof item.echo === 'string' && item.text === undefined), 'a hashed challenge (`hmac`) echoes a body value as JSON: leave out `text`')
    .refine(item => item.hmac === undefined || typeof item.echo !== 'string' || item.hmac !== item.echo.slice(item.echo.lastIndexOf('.') + 1),
      "a challenge's `hmac` key is apart from the echoed value's").optional(),
  deauthorize: z.strictObject({ when: when.refine(item => item.path !== undefined && (item.equals !== undefined || item.in !== undefined),
    'a `deauthorize.when` compares a body `path`: give it and `equals` or `in`'), account: bodyPathOf('a `deauthorize.account` is a dotted body path of keys'),
    at: bodyPathOf('a `deauthorize.at` is the body path of an ISO 8601 date').optional() }).optional() };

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
const DELIVERY_SIGNED = 'no header `deliveryId` on a signed webhook (`hmac`, `ed25519`, `publicKey`, `jwt`): its signature does not cover a header, so a replay renames it; read the id from the body';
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
      clientAuth: z.enum(['basic', 'basicRaw', 'none'], CLIENT_AUTH).optional(), scopeSeparator: z.literal(',').optional(), grantedScopes: z.literal('scopes').optional(),
      authorizeParams: z.record(z.string(), z.string()).refine(params => !ENGINE_PARAMS.some(name => name in params), OWN_PARAM).optional(), tokenTypes: z.array(z.string()).optional(),
      failed: when.optional(), reusesGrant: z.literal(true).optional(), help,
      exchangeParams: z.record(z.string(), z.string().refine(value => !value.includes('{'), EXCHANGE_FIXED))
        .refine(params => Object.keys(params).every(name => exchangeName(name)), EXCHANGE_OWN).optional(),
      headers: z.record(headerName, template.regex(/^\P{Cc}*$/u, 'an `oauth2.headers` value holds no control character'), { error: issue => (issue.code === 'invalid_key' ? headerMessage : undefined) })
        .refine(map => Object.keys(map).every(name => !OAUTH_FORBIDDEN_HEADERS.includes(name)), 'an `oauth2.headers` key never names an auth, cookie, host, content-type or framing header').optional(),
      send: z.custom(item => typeof item !== 'object' || item === null || !('query' in item), OAUTH_SEND).pipe(send).optional(),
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
  scopes: z.strictObject({ default: z.array(z.string()), sets: z.record(z.string().min(1), z.array(z.string().min(1)).min(1)).optional(), requireGranted: z.literal(true).optional() }).optional(),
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
    // Signed as a JWT or detached JWS: algorithm is pinned by the entry, never taken from the delivery.
    z.strictObject({ kind: z.literal('jwt'), header: headerName.optional(), prefix: z.string().optional(),
      algorithm: z.enum(['hs256', 'rs256', 'es256']), detached: z.union([z.literal(true), z.literal('raw')]).optional(),
      issuer: z.string().min(1).optional(), bodyHash: z.strictObject({ claim: bodyPath }).optional(),
      toleranceSeconds, keyId: z.literal(true).optional(), ...webhookParts })
      .refine(item => !(item.detached !== undefined && item.header === undefined), 'a detached JWS webhook needs a `header`')
      .refine(item => !(item.header === undefined && (item.prefix !== undefined || item.bodyHash !== undefined)), 'a body-JWT webhook takes no `prefix` or `bodyHash`')
      .refine(item => item.header === undefined || item.detached !== undefined || item.bodyHash !== undefined, 'a header JWT webhook must bind the request body with `detached` or `bodyHash`')
      .refine(item => !(item.detached !== undefined && (item.issuer !== undefined || item.bodyHash !== undefined || item.toleranceSeconds !== undefined)), 'a detached JWS carries no JWT claims')
      .refine(item => !(item.keyId === true && item.algorithm === 'hs256'), 'a `keyId` JWKS lookup applies to rs256 or es256 only'),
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
    z.strictObject({ kind: z.literal('cursor'), next: z.string(), more: z.string().optional(), requireMore: z.literal(true).optional(), send: where })
      .refine(shape => !shape.requireMore || shape.more !== undefined, 'requireMore needs a more path'),
    z.strictObject({ kind: z.literal('page'), send: where, list: z.string().optional(), more: z.string().optional(),
      zeroBased: z.literal(true, '`zeroBased` is `true` or left out (the first page is 1)').optional(),
      first: z.literal(1, "a `page` shape's `first` is `1`: a walk counted from 0 sends nothing first").optional(), total: total.optional() })
      .refine(shape => shape.first === undefined || shape.zeroBased === undefined, '`first` and `zeroBased` are never together: `first: 1` counts from 1'),
    z.strictObject({ kind: z.literal('offset'), send: where, list: z.string().optional(), more: z.string().optional(),
      first: z.literal([0, 1], "an `offset` shape's `first` is `0` or `1`, the value its page names first").optional(), total: total.optional() }),
    z.strictObject({ kind: z.literal('last'), next: z.string().min(1, "a `last` shape's `next` is the key of the last record that holds the next value: give it one"),
      send: where, list: z.string().optional(), more: z.string().optional(), requireMore: z.literal(true).optional() })
      .refine(shape => !shape.requireMore || shape.more !== undefined, 'requireMore needs a more path'),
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
/** The names an OAuth 2 sign-in's `headers` values read. */
const oauthHeaderReads = (entry: Entry) => (entry.auth[0].kind === 'oauth2' ? Object.values(entry.auth[0].headers ?? {}).flatMap(placeholders) : []);
/** The plain fields an entry reads: in its base or its headers, or as `connection.*` in identify and `save`. */
const plainReads = (entry: Entry) => [...placeholders(entry.http.baseUrl), ...headerReads(entry), ...oauthHeaderReads(entry), ...reads(entry, 'connection.')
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
  [HEADER_NAMES]: (entry: Entry) => headerReads(entry).every(name => ['clientId', 'appKey'].includes(name) || plainFields(entry).includes(name) || Object.hasOwn(entry.save ?? {}, name))
    && oauthHeaderReads(entry).every(name => ['clientId', 'appKey'].includes(name) || plainFields(entry).includes(name)),
  // The whole entry but its allowed places, as written: the table reads no getter.
  [APP_KEY]: (entry: Entry) => appKeyPlaced(entry) && !JSON.stringify({ ...entry, http: { ...entry.http, headers: {} },
    auth: entry.auth.map(auth => (auth.kind === 'token' ? { ...auth, request: { ...auth.request, body: {} } }
      : auth.kind === 'oauth2' ? { ...auth, headers: {} } : auth)) }).includes('{appKey}'),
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
  [PLACED]: (entry: Entry, whole: Entry = entry) => operations(entry).every(op => {
    const { params, placed } = placement(whole, op);
    return params.every(([name, param]) => placed(name, param));
  }),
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
  // The echoed value is answered under its path's last key.
  'a `webhook.challenge.echo` body path of keys: no empty segment, and no `__proto__`, `constructor` or `prototype`': (entry: Entry) => {
    const echo = entry.webhook?.challenge?.echo;
    return typeof echo !== 'string' || keyPath(echo);
  },
  // `standard` signs its id header, and `basic` and `token` sign nothing, so there a header is no weaker than the body.
  [DELIVERY_SIGNED]: (entry: Entry) => {
    const webhook = entry.webhook;
    return webhook === undefined || !['hmac', 'ed25519', 'publicKey', 'jwt'].includes(webhook.kind) || webhook.deliveryId === undefined || 'body' in webhook.deliveryId;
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

describe.each(entries)('%s', (id, entry) => {
  test('matches the entry types', () => { expect(entrySchema.safeParse(entry).error).toBeUndefined(); });
  test('holds no function', () => { expect(functionsIn(entry)).toEqual([]); });
  // What the engine works out of an entry it keeps only for a frozen one: an entry defined with the public `defineProvider` would run as slowly as a caller's.
  test('is frozen whole', () => { expect(isImmutable(entry)).toBe(true); });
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
        const { hmac } = webhook.challenge ?? {};
        if (hmac !== undefined) expect((await answer?.json() as Record<string, unknown>)[hmac]).toBe(createHmac('sha256', secret).update('kit-challenge').digest('hex'));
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

test('parameter placement scales linearly with the number of body fields', () => {
  function reads(count: number) {
    let total = 0;
    const field = { get in() { total++; return 'body' as const; }, type: 'string' } as const;
    const params = Object.fromEntries(Array.from({ length: count }, (_, i) => [String(i), field]));
    expect(runnable[PLACED]({ id: 'bulk', name: 'Bulk', auth: [{ kind: 'key' }], http: { baseUrl: 'https://bulk.test' },
      operations: { create: { method: 'POST', path: '/', params } } })).toBe(true);
    return total;
  }
  expect(reads(64)).toBeLessThanOrEqual(3 * reads(32));
});

test("ids are unique and the folder's entries are found", () => {
  expect(entries.length).toBeGreaterThan(0);
  expect(new Set(entries.map(([id]) => id)).size).toBe(entries.length);
});

test("evidence is scoped to the replayed sign-in and operation, never inferred from a filename", async () => {
  const entry = entries.find(([id]) => id === 'google')?.[1];
  const mail = recordings.find(({ file }) => file === 'google.mail.recording.json');
  if (!entry || !mail) throw new Error('missing Google mail fixture');
  expect(await replayEvidence(entry, mail)).toBeNull();
  const sample = { ...mail, provider: 'google.mail', synthetic: false, auth: 'access token' as const, operation: 'messages' };
  expect(await replayEvidence(entry, sample)).toMatchObject({ auth: 'access token', operation: 'messages', provider: 'google.mail' });
  await expect(replayEvidence(entry, { ...sample, auth: 'key' })).rejects.toThrow('metadata');
  await expect(replayEvidence(entry, { ...sample, operation: 'events' })).rejects.toThrow('metadata');
  await expect(replayEvidence(entry, { ...sample, exchanges: sample.exchanges.slice(0, 1) })).rejects.toThrow();
  await expect(replayEvidence(entry, { ...sample, recordedAt: '' })).rejects.toThrow('metadata');
  await expect(replayEvidence(entry, { ...sample, recordedAt: '2026-02-30' })).rejects.toThrow('metadata');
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
