import type { Call, Entry, Field, Operation, Paging, Param, Path, Shape, Template, Value, Values, When } from './catalogue.js';

/** The text as JSON, or undefined when it is none. */
export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/** Reads a dotted path; at each level the whole rest is tried as one own key first, so `@odata.nextLink` is one key. */
export function readPath(value: unknown, path: Path): unknown {
  if (typeof value !== 'object' || value === null) return undefined;
  const record = value as Record<string, unknown>;
  if (Object.hasOwn(record, path)) return record[path];
  const dot = path.indexOf('.');
  if (dot === -1) return undefined;
  const head = path.slice(0, dot);
  return Object.hasOwn(record, head) ? readPath(record[head], path.slice(dot + 1)) : undefined;
}

/** A value as text: a non-empty string, or a non-negative safe integer as its digits; null for any other (a cursor, a code). */
export const textOf = (value: unknown) => typeof value === 'string' && value !== '' ? value : Number.isSafeInteger(value) && Number(value) >= 0 ? String(value) : null;

/** A handshake value an answer may echo: printable ASCII with no space, `<` or `>`, at most 512 characters. */
export const echoable = (value: string) => /^[!-;=?-~]{1,512}$/u.test(value);

/** The shape at a dotted path as `readPath` reads an answer: an object's key (a `key?` named without its `?`), the whole
 * rest tried as one key first, or a list's element by a canonical index (`0`, `12`; never `01`, `-1`, `1e0`). `last`
 * is handed the object and the key (named without its `?`) where the path ends on one, and the segments read before it. */
export function shapeAt(shape: Shape | undefined, path: Path, last?: (keys: object, key: string, at: string[]) => void, at: string[] = []): Shape | undefined {
  if (typeof shape !== 'object') return undefined;
  const dot = path.indexOf('.');
  if (Array.isArray(shape)) {
    const element = /^(?:0|[1-9]\d*)$/u.test(dot === -1 ? path : path.slice(0, dot)) ? (shape as readonly [Shape])[0] : undefined;
    return dot === -1 ? element : shapeAt(element, path.slice(dot + 1), last, [...at, path.slice(0, dot)]);
  }
  const keys = shape as { readonly [key: string]: Shape }; // `isArray` does not narrow a readonly tuple away
  const own = (key: string) => key.endsWith('?') ? undefined : Object.hasOwn(keys, key) ? keys[key] : Object.hasOwn(keys, `${key}?`) ? keys[`${key}?`] : undefined;
  const whole = own(path);
  if (whole !== undefined) last?.(keys, path, at);
  return whole ?? (dot === -1 ? undefined : shapeAt(own(path.slice(0, dot)), path.slice(dot + 1), last, [...at, path.slice(0, dot)]));
}

/** Whether a shape is a literal: `true`, `false`, or a string that is no type name. */
export const isLiteral = (shape: Shape) => typeof shape === 'boolean' || (typeof shape === 'string' && !['string', 'integer', 'number', 'boolean', 'unknown', 'bytes'].includes(shape));

/** Whether a shape is or holds `'bytes'`. */
const bytesIn = (shape: Shape): boolean => shape === 'bytes' || (typeof shape === 'object' && Object.values(shape).some(bytesIn));
/** Whether an operation's `'bytes'` stands where it may: as a read's whole `result` (`isRead`: a write's answer is never
 * handed over unread, nor followed to another origin), never paged, beside `records` or on GraphQL, and inside no other
 * shape. An upload (a parameter of type `'bytes'`) is never paged: a walk would send its pages without the file. */
export const bytesPlaced = (op: Operation) => (op.result === 'bytes' ? isRead(op) && op.paging === undefined && op.records === undefined && !('graphql' in op)
  : op.result === undefined || !bytesIn(op.result)) && (op.paging === undefined || !Object.values(op.params ?? {}).some(param => bytesIn(param.type)));

/** Whether a `link` stands where it may: on a download (`bytesPlaced`, `headPlaced` and the `noContent` rule hold the
 * rest) of an entry whose answers are JSON, beside no `notFound`, at a path through no list index. */
export const linkPlaced = (op: Operation, xml?: true) => op.link === undefined || (!xml && op.result === 'bytes' && op.notFound === undefined
  && (op.link === true || op.link.split('.').every(key => !/^\d+$/u.test(key))));

/** The declared shape an `anyOf` path names: a parameter's `type`, then at each dot a key of an object, a `key?` named without its `?`. */
export function argumentShape(op: Operation, path: Path): Shape | undefined {
  const own = (shape: Shape | undefined, key: string) => typeof shape === 'object' && !Array.isArray(shape) && Object.hasOwn(shape, key)
    ? (shape as { readonly [key: string]: Shape })[key] : undefined;
  const types: Shape = Object.fromEntries(Object.entries(op.params ?? {}).map(([name, param]) => [name, param.type]));
  return path.split('.').reduce<Shape | undefined>((shape, key) => key.endsWith('?') ? undefined : own(shape, key) ?? own(shape, `${key}?`), types);
}

/** Whether a parameter has a place in its operation's request: GraphQL takes only variables; a path operation takes no
 * variables, a path parameter only where its path names it, a body or form parameter only when it is not a GET and
 * the operation has no parameter of the other of the two, and a header one only as a scalar, never `nullable`, never
 * named `content-type`, `host` or a sign-in's credential header (`authorization` unless its `send` names another).
 * `segments` stands on a `path` parameter alone; a `form` one is a scalar, or under `multipart` a file part (`'bytes'`)
 * or an object or list sent as its JSON; a `body` one of type `'bytes'` is the whole body, the operation's only body
 * parameter, never on a `kind: 'read'` operation; a `'bytes'` one is never `nullable` (a file is given or left out); no
 * other parameter's type is or holds `'bytes'`. */
export function placed(entry: Entry, op: Operation, name: string, param: Param): boolean {
  const part = param.in === 'form' && op.multipart === true;
  const whole = param.in === 'body' && Object.values(op.params ?? {}).filter(each => each.in === 'body').length === 1;
  if ((param.segments !== undefined && param.in !== 'path') || (bytesIn(param.type) && (op.kind === 'read' || param.nullable !== undefined || !((part || whole) && param.type === 'bytes')))
    || (param.in === 'form' && !part && typeof param.type === 'object')) return false;
  const credentials = entry.auth.map(auth => ('send' in auth && 'header' in auth.send ? auth.send.header : 'authorization').toLowerCase());
  if (param.in === 'header') return !('graphql' in op) && param.nullable === undefined && typeof param.type !== 'object'
    && !['content-type', 'host', ...credentials].includes(name.toLowerCase());
  return 'graphql' in op ? param.in === 'variables'
    : param.in !== 'variables' && (param.in !== 'path' || placeholders(op.path).includes(name))
      && ((param.in !== 'body' && param.in !== 'form') || ((op.method ?? 'GET') !== 'GET'
        && !Object.values(op.params ?? {}).some(each => each.in === (param.in === 'body' ? 'form' : 'body'))));
}

/** Whether an operation's `multipart` has a place: a write with a path that is no GET and never paged, with no `json` and
 * no body parameter. */
export const multipartPlaced = (op: Operation) => op.multipart === undefined || (!('graphql' in op) && (op.method ?? 'GET') !== 'GET'
  && op.kind !== 'read' && op.paging === undefined && op.json === undefined && !Object.values(op.params ?? {}).some(param => param.in === 'body'));

/** Whether the engine reads an operation as a read, which it retries: its `kind`, else a GET or a HEAD (GraphQL is a
 * POST, so a write by default). */
export const isRead = (op: Operation) => (op.kind === undefined ? !('graphql' in op) && ['GET', 'HEAD'].includes(op.method ?? 'GET') : op.kind === 'read');

/** Whether a `HEAD` operation stands where it may: its `result` is its answer's headers, a flat object of lowercase header
 * names (never a credential or a link: `set-cookie`, `authorization`, `location` and their kin), each `'string'`,
 * `'integer'` or `'boolean'`; it is no GraphQL, never pages, and has no
 * `records`, `json`, `multipart`, `noContent` (it never has content), or `body` or `form` parameter. */
export const headPlaced = (op: Operation) => !('method' in op && op.method === 'HEAD') || (!('graphql' in op) && op.paging === undefined && op.records === undefined
  && op.json === undefined && op.multipart === undefined && op.noContent === undefined && !Object.values(op.params ?? {}).some(param => param.in === 'body' || param.in === 'form')
  && typeof op.result === 'object' && (op.result as unknown) !== null && !Array.isArray(op.result) && Object.entries(op.result)
  .every(([key, leaf]) => /^[a-z0-9-]+\??$/u.test(key) && ['string', 'integer', 'boolean'].includes(leaf as string)
    && !['set-cookie', 'set-cookie2', 'authorization', 'proxy-authorization', 'www-authenticate', 'proxy-authenticate', 'location'].includes(key.replace(/\?$/u, ''))));

/** Whether a request's `json` has a place: a path request that is no GET, with no body or form parameter. */
export const jsonPlaced = (call: Call | Operation) => call.json === undefined || (!('graphql' in call) && (call.method ?? 'GET') !== 'GET'
  && !Object.values(('params' in call ? call.params : undefined) ?? {}).some(param => param.in === 'body' || param.in === 'form'));

/** Whether a paged operation reads its records where its shape walks: on a `page`, `offset` or `last` shape, at the
 * shape's `list` (both left out for a list at the answer's top level), else the walk and the records read two lists. */
export function pagedRecords(op: Operation, shape: Paging): boolean {
  return !(shape.kind === 'page' || shape.kind === 'offset' || shape.kind === 'last') || op.records === shape.list;
}

/** The keys `shapeAt` reads to the object holding a paged operation's `records` list (none: the answer itself) when its
 * `result` declares the key it reads the list at as `key?`; undefined for a required list. */
export function optionalRecords({ records, result }: Operation): string[] | undefined {
  let holder: string[] | undefined;
  if (records !== undefined) shapeAt(result, records, (keys, key, at) => { holder = Object.hasOwn(keys, key) ? undefined : at; });
  return holder;
}

/** Whether a paged operation's request has room where its shape writes: a GraphQL one only in its variables, a path one
 * never there, nor in a body when it is a GET. */
export function pagingPlaced(op: Operation, shape: Paging): boolean {
  return ('graphql' in op) === ('send' in shape && 'variables' in shape.send)
    && ('graphql' in op || !('send' in shape && 'body' in shape.send) || (op.method ?? 'GET') !== 'GET');
}

/** The parameter an operation declares in the place its paging shape's `send` writes, if any: the walk sends that value
 * itself, and a caller's would start the walk there and be overwritten after the first page. A body cursor beside a form
 * parameter is named too: from the second page its JSON would replace the form. So is a body parameter named a body
 * path's first segment whose type declares the rest (with or without `?`), is no object, or is `firstPage`: the walk
 * writes inside it. */
export function pagedParam(op: Operation, shape: Paging): string | undefined {
  const sent = 'send' in shape ? shape.send : undefined;
  // A literal query in the path (`/items?offset=2`) would start the walk there too.
  if (sent && 'query' in sent && 'path' in op && new URL(`https://a.test${op.path}`).searchParams.has(sent.query)) return sent.query;
  if (sent && 'body' in sent) {
    if (Object.values(op.params ?? {}).some(param => param.in === 'form')) return sent.body;
    const [head = ''] = sent.body.split('.');
    const holder = op.params?.[head]; // an inherited `constructor` is no parameter: its `in` is undefined
    if (holder?.in === 'body' && (holder.firstPage || argumentShape(op, sent.body) !== undefined || typeof holder.type !== 'object' || Array.isArray(holder.type))) return head;
  }
  return sent === undefined ? undefined
    : Object.entries(op.params ?? {}).find(([name, param]) => param.in in sent && sent[param.in as keyof typeof sent] === name)?.[0];
}

/** Whether a shape is a provider's link (`nextUrl`, `linkHeader`) marked `linkCursor: true`. */
const linkCursored = (shape: Paging) => (shape.kind === 'nextUrl' || shape.kind === 'linkHeader') && shape.linkCursor === true;

/** Whether a shape's `linkCursor` stands where it is read: `true` on a `nextUrl` or `linkHeader` shape, or left out. On a
 * shape whose next value the walk sends itself it would let a `since` through on a page number or an offset. */
export const linkCursorPlaced = (shape: Paging) => shape.linkCursor === undefined || linkCursored(shape);

/** Whether an operation's `since` cannot run: its `param` names no optional `string` `query` or `body` parameter of the
 * paged operation's own, with no `enum`, sent on every page (no `firstPage`; a `body` one never a dotted name, which the
 * walk would write as a path); or its list is not a `cursor` or `last` one, whose next page the walk asks for with a
 * value it sends itself, nor a link list marked `linkCursor: true`: by page number, by offset or behind a provider's
 * link with no such mark (which may page by number), a record changed during a pass moves and those behind it shift past
 * the reader. */
export function sinceRefused(op: Operation, shape: Paging | undefined): boolean {
  const param = op.since && Object.hasOwn(op.params ?? {}, op.since.param) ? op.params?.[op.since.param] : undefined;
  return op.since !== undefined && (shape === undefined || (shape.kind !== 'cursor' && shape.kind !== 'last' && !linkCursored(shape)) || param === undefined || param.required === true
    || (param.in !== 'query' && param.in !== 'body') || param.type !== 'string' || param.enum !== undefined || param.firstPage === true
    || (param.in === 'body' && op.since.param.includes('.')));
}

/** Whether a `firstPage` parameter has a place: a `query` or `body` one of an operation paged on a shape that writes its
 * next value (`send`), so a later page leaves it out and carries that value. */
export const firstPagePlaced = (entry: Entry, op: Operation, param: Param) => param.firstPage === undefined
  || (['query', 'body'].includes(param.in) && op.paging !== undefined && 'send' in (entry.paging?.[op.paging] ?? {}));

/** The first operation id a client cannot hold: one with an empty segment, a dotted prefix of another (`pages` beside
 * `pages.markdown`), one whose first segment is the client's own call, or `then`, which would make the client a thenable.
 * `Reserved` in catalogue.ts is the compiler's copy of these names. */
export function clashing(ids: readonly string[]): string | undefined {
  return ids.find(id => id.split('.').includes('') || ids.some(other => other.startsWith(`${id}.`))
    || ['json', 'request', 'paginate', 'walk'].includes(id.split('.')[0] ?? '') || id === 'then');
}

/** A `{name}`: no braces inside, never empty. */
const PLACEHOLDER = /\{([^{}]+)\}/gu;

/** The names a template's placeholders hold, in order: the ones `fill` replaces. */
export function placeholders(template: Template): string[] {
  return [...template.matchAll(PLACEHOLDER)].map(match => match[1] ?? '');
}

/** The entry's fields that are not secret: what a connection keeps, and what fills a URL. */
export const plainFields = (entry: Entry): Field[] => (entry.fields ?? []).filter(field => !field.secret);

/** The fields a person fills: a key or token entry's; an OAuth 2 entry's plain fields the app's config does not pin
 * (`pinned`) and that are not the app's own (`app`), and none where its host is typed whole (`http.host: '*'`), since the
 * code and the client secret go to that host. */
export const personFields = (entry: Entry, pinned: Values = {}): readonly Field[] => entry.auth[0].kind !== 'oauth2' ? entry.fields ?? []
  : entry.http.host === '*' ? [] : plainFields(entry).filter(field => !field.app && !Object.hasOwn(pinned, field.name));

/** Whether every field marked `app` is a plain, required field read by an OAuth 2 sign-in alone: its value is the app's
 * client registration, which the app must set, and a key or token sign-in, which reads the entry's fields unless it
 * declares its own, has no client. */
export const appPlaced = (entry: Entry) => entry.auth.every(auth => (auth.fields ?? entry.fields ?? [])
  .every(field => field.app === undefined || (auth.kind === 'oauth2' && field.secret === undefined && field.optional === undefined)));

/** The optional plain field a template is exactly the placeholder of (`'{orgId}'`), whose header is left out whole when
 * it is blank; the only place one may stand. */
export const optionalIn = (entry: Entry, template: Template) => plainFields(entry).find(field => field.optional && template === `{${field.name}}`)?.name;

/** A well-formed URL template: `https://`, an authority of ASCII letters, digits, `.`, `-` and `{name}`s with an optional
 * literal port, then `/` or the end. The URL parser ends an authority at `/`, `\`, `?` or `#`, reads userinfo before `@`
 * and drops tabs and newlines: none can occur in it, so the host it parses is this authority, filled. */
const WELL_FORMED = /^https:\/\/((?:[A-Za-z0-9.-]|\{\w+\})+(?::\d+)?)(?:\/|$)/u;

/** A URL template's host part, its scheme included (`https://{host}`); none when the template is not well formed. */
export function hostPart(url: string): string | undefined {
  const authority = WELL_FORMED.exec(url)?.[1];
  return authority === undefined ? undefined : `https://${authority}`;
}

/** An OAuth 2 first sign-in's URLs as written: authorize, token, refresh (the token URL unless the entry names one) and
 * an RFC 7009 revoke; none for another sign-in. */
export function oauthUrls(entry: Entry): { authorize: string; token: string; refresh: string; revoke?: string } | undefined {
  const [auth] = entry.auth;
  if (auth.kind !== 'oauth2') return undefined;
  return { authorize: auth.authorizeUrl, token: auth.tokenUrl, refresh: auth.refreshUrl ?? auth.tokenUrl,
    ...(entry.revoke && 'url' in entry.revoke ? { revoke: entry.revoke.url } : {}) };
}

/** The base's named host by name, with its path: on an OAuth 2 sign-in, the base's whole host one placeholder, a `save`
 * key read from one `tokenAnswer.*` path, never a field. */
export function namedHosts(entry: Entry): Readonly<Record<string, Path>> {
  if (entry.auth[0].kind !== 'oauth2') return {};
  return Object.fromEntries((/^https:\/\/\{([^{}]+)\}$/u.exec(hostPart(entry.http.baseUrl) ?? '')?.slice(1) ?? []).flatMap(name => { const path = entry.save?.[name];
    return typeof path === 'string' && /^tokenAnswer\.[^{]+$/u.test(path) && !entry.fields?.some(field => field.name === name) ? [[name, path]] : []; }));
}

/** Whether the entry's base, its `http.bases`, an OAuth 2 sign-in's URLs and a token request's URL differ in their host
 * part when any of them takes its host from a typed value, or a typed host sits beside a named one: on a typed host a
 * credential goes only to that host, and a cloud's never reaches it. A named host, or a chosen one (a field with
 * `choices`, whose every host the entry wrote), the whole host of each URL that names it, beside fixed URLs is no split;
 * composed into another host it is typed. A chosen host beside an `http.bases` value is a split (no entry needs it). */
export function hostSplit(entry: Entry): boolean {
  // One not well formed is kept whole: never equal to a host part, so it counts as another host.
  const hosts = declaredUrls(entry).map(url => hostPart(url) ?? url);
  const named = namedHosts(entry);
  // The field whose choice fills a host placeholder: the one pairing it, else the first of its name, with `choices`.
  const chooser = (name: string) => pairing(entry, name) ?? [entry.fields?.find(field => field.name === name)].find(field => Array.isArray(field?.choices));
  const isTyped = (host = '') => placeholders(host).some(name => !(Object.hasOwn(named, name) || chooser(name)) || host !== `https://{${name}}`);
  // Beside fixed hosts, every typed one is one plain field, whole or a name's first label, under the domain `http.host`
  // names, and every token's issuer (the token URL, the refresh URL) is typed, or no token reaches a typed host; never beside a host the token answer names.
  const [auth] = entry.auth;
  const issuer = auth.kind === 'oauth2' ? auth.tokenUrl : auth.kind === 'token' ? auth.request.url : undefined;
  const sites = new Set(hosts.filter(host => isTyped(host)).map(host => /^https:\/\/\{(\w+)\}(?:\.[a-z0-9-]+)*$/u.exec(host)?.[1]));
  const receivers = [entry.http.baseUrl, ...Object.values(entry.http.bases ?? {}), oauthUrls(entry)?.refresh, oauthUrls(entry)?.revoke,
    entry.revoke && 'client' in entry.revoke ? entry.revoke.client.url : undefined].map(url => hostPart(url ?? '') ?? url);
  const besideFixed = sites.size === 1 && plainFields(entry).some(field => sites.has(field.name) && !Object.hasOwn(entry.save ?? {}, field.name))
    && ![entry.http.host ?? '*'].flat().includes('*') && ([issuer, oauthUrls(entry)?.refresh ?? issuer].every(url => isTyped(hostPart(url ?? '') ?? url)) || !receivers.some(isTyped));
  return (hosts.some(host => isTyped(host)) && (Object.keys(named).length > 0 || (new Set(hosts).size > 1 && !besideFixed)))
    || (Object.keys(entry.http.bases ?? {}).length > 0 && hosts.some(host => placeholders(host).some(chooser)))
    // Two fields choosing hosts would let one connection hold two regions' hosts.
    || new Set(hosts.flatMap(host => placeholders(host).flatMap(name => chooser(name) ?? []))).size > 1;
}

/** The field with `choices` whose `hosts` pairs a placeholder with its choice. */
const pairing = (entry: Entry, name: string) => entry.fields?.find(field => Array.isArray(field.choices) && Object.hasOwn(field.hosts ?? {}, name));
/** A host placeholder's value: a paired host's, the record's entry for its field's value once that value is exactly one of
 * the choices (else `base_host_refused`), never a value of its own name; any other's, the plain value. */
export function hostValue(entry: Entry, name: string, values: Values): string | number | undefined {
  const field = pairing(entry, name);
  const value = plainValue(values, field?.name ?? name);
  if (field === undefined || value === undefined) return value;
  const record = field.hosts?.[name] ?? {};
  if (typeof value !== 'string' || !field.choices?.includes(value) || !Object.hasOwn(record, value)) throw new TypeError(`base_host_refused: ${entry.id}`);
  return record[value];
}

/** Every URL an entry declares: the base, `http.bases`, the OAuth 2 URLs (a revoke's too, RFC 7009's or the client's)
 * and a token request's. */
export function declaredUrls(entry: Entry): string[] {
  const [auth] = entry.auth;
  return [entry.http.baseUrl, ...Object.values(entry.http.bases ?? {}), ...Object.values(oauthUrls(entry) ?? {}),
    ...auth.kind === 'token' ? [auth.request.url] : [], ...entry.revoke && 'client' in entry.revoke ? [entry.revoke.client.url] : []];
}

/** The authorize URL's parameters the engine writes itself: an entry's `authorizeParams` never replace one. */
export const ENGINE_PARAMS: readonly string[] = ['client_id', 'scope', 'redirect_uri', 'state', 'code_challenge', 'code_challenge_method'];
/** The values the engine sends on a code exchange or a refresh: an entry's `exchangeParams` never replace one. */
export const EXCHANGE_PARAMS: readonly string[] = ['grant_type', 'code', 'redirect_uri', 'code_verifier', 'client_id', 'client_secret', 'scope', 'refresh_token'];
/** A name `exchangeParams` may give: none of those in any letter case, and only letters, digits, `_`, `.` and `-`. */
export const exchangeName = (name: string) => /^[\w.-]+$/u.test(name) && !EXCHANGE_PARAMS.includes(name.toLowerCase());
/** An OAuth 2 sign-in's `exchangeParams` read once, a plain object of strings each under such a name, else `exchange_param_refused`: what `exchangeCode` sends. */
export function exchangeParamsOf(entry: Entry): [string, string][] {
  const declared: object = (entry.auth[0].kind === 'oauth2' ? entry.auth[0].exchangeParams : undefined) ?? {};
  const fixed: false | [string, unknown][] = (Object.getPrototypeOf(declared) ?? Object.prototype) === Object.prototype && Object.entries(declared);
  if (fixed && fixed.every((param): param is [string, string] => exchangeName(param[0]) && typeof param[1] === 'string')) return fixed;
  throw new TypeError(`exchange_param_refused: ${entry.id}`);
}

/** The `save` keys a value the OAuth 2 callback carries fills: `realmId: 'callback.realmId'` (QuickBooks'). */
export const callbackNames = (entry: Pick<Entry, 'save'>): string[] => Object.entries(entry.save ?? {})
  .filter(([, value]) => typeof value === 'string' && value.startsWith('callback.')).map(([name]) => name);
/** The `save` keys whose value derives from a callback value: each callback name, then each key whose value reads one of
 * them (`callback.*` or `connection.*`), or reads the id (`{id}`) where the id does, followed to the end. */
export function callbackDerived(entry: Pick<Entry, 'save' | 'identify'>): Set<string> {
  const derived = new Set(callbackNames(entry));
  const reads = (value: Value | undefined, id: boolean) => [value ?? []].flat().some(each => (each.includes('{') ? placeholders(each) : [each])
    .some(name => (id && each.includes('{') && name === 'id') || (/^(?:callback|connection)\./u.test(name) && derived.has(name.slice(name.indexOf('.') + 1)))));
  for (let size = -1; size !== derived.size;) {
    size = derived.size;
    const id = reads(entry.identify?.id, false);
    for (const [key, value] of Object.entries(entry.save ?? {})) if (reads(value, id)) derived.add(key);
  }
  return derived;
}
/** The protocol's own parameters: none is a value the callback carries. */
const CALLBACK_RESERVED = ['code', 'state', 'error', 'error_description', 'error_uri', 'iss'];
/** A URL's path as written, before `?` or `#`. */
const pathOf = (url: string) => url.slice((hostPart(url) ?? '').length).split(/[?#]/u)[0] ?? '';
/** Whether the URL parser reads a template's path as written, each placeholder one plain segment: no dot segment, raw or
 * encoded, removes one. */
export function keepsPath(template: string): boolean {
  const sent = template.replaceAll(PLACEHOLDER, 'v');
  return URL.canParse(sent) && new URL(sent).pathname === (pathOf(sent) || '/');
}
/** The first callback value the entry keeps where it must not: a callback value is the person's own input, kept under its
 * name, by one OAuth 2 sign-in whose identify proves it on the base, its placeholder once in the base and there one whole
 * segment of the path, never a host, a query, a `#` part, part of a segment, another URL or a header (directly or through
 * a saved value derived from it). Identify's URL (the base, then its path, as a client composes them) is the path the URL
 * parser reads, so no dot segment, raw or encoded, removes it. */
export function callbackRefused(entry: Entry): string | undefined {
  const { baseUrl } = entry.http;
  const kept = keepsPath(`${baseUrl.replace(/\/+$/u, '')}${entry.identify?.request?.path ?? ''}`);
  const derived = callbackDerived(entry);
  const headed = Object.values(entry.http.headers ?? {}).some(template => placeholders(template).some(name => derived.has(name)));
  return callbackNames(entry).find(name => entry.save?.[name] !== `callback.${name}` || CALLBACK_RESERVED.includes(name)
    || entry.auth.length !== 1 || entry.auth[0].kind !== 'oauth2' || entry.identify?.request === undefined || entry.identify.request.base !== undefined
    || placeholders(baseUrl).filter(each => each === name).length !== 1 || !pathOf(baseUrl).split('/').includes(`{${name}}`) || !kept
    || declaredUrls(entry).slice(1).some(url => placeholders(url).includes(name))
    || headed);
}

/** Whether an `http.headers` value or a `token` request's body value names `{appKey}`, the app's own key: then each step
 * takes it, and reads it. */
export const namesAppKey = (entry: Entry) => [...Object.values(entry.http.headers ?? {}), ...entry.auth.flatMap(auth => (auth.kind === 'token'
  ? Object.values(auth.request.body) : []))].some(template => placeholders(template).includes('appKey'));
/** Whether `{appKey}` stands only where it may: an `http.headers` value or a `token` request's body value, never in
 * another template the engine fills (a URL, a `send`, a token request's Basic, identify's, a `save` value or a revoke), no
 * field or `save` key so named, and in `authorization` only alone or after `Bearer`, where every sign-in sends its
 * credential in another header (never OAuth 2, Basic or a signature). Operations are left to the client, which reads
 * them once. */
export function appKeyPlaced(entry: Entry): boolean {
  const rest = [declaredUrls(entry), entry.auth.map(auth => [auth.send, auth.kind === 'token' && auth.request.basic]), entry.identify, entry.save, entry.revoke];
  const named = [entry, ...entry.auth].flatMap(part => [...('fields' in part ? part.fields ?? [] : []).map(field => field.name), ...Object.keys(('save' in part ? part.save : undefined) ?? {})]);
  const onAuthorization = (auth: Entry['auth'][number]) => auth.kind === 'oauth2' || auth.send === undefined || !('header' in auth.send) || auth.send.header.toLowerCase() === 'authorization';
  const authorization = Object.entries(entry.http.headers ?? {}).filter(([name, value]) => name.toLowerCase() === 'authorization' && placeholders(value).includes('appKey'));
  return !JSON.stringify(rest).includes('{appKey}') && !named.includes('appKey')
    && authorization.every(([, value]) => ['{appKey}', 'Bearer {appKey}'].includes(value) && !entry.auth.some(onAuthorization));
}

/** The one refusal every send runs first: a first sign-in that declares its own part (`sign_in_own_first`: an app's entry
 * built without the types), a public client without PKCE (`pkce_required`), an OAuth 2 token sent in the query
 * (`oauth_send_query`: it would be in every call's URL), a declared URL that is not a well-formed
 * template or a named host with no domain to match (`base_host_refused`), hosts that split (`host_split`), `{appKey}`
 * where it may not stand (`app_key_unplaced`), an `app` field a key or token sign-in reads or that is secret or optional
 * (`app_field_unplaced`), then a value that is neither a field nor a `save` key (`value_undeclared`:
 * a connection kept from another sign-in), each before a credential is read or anything is sent. */
export function checkHosts(entry: Entry, values: Values = {}): void {
  if (['fields', 'http', 'identify', 'save'].some(name => name in entry.auth[0])) throw new TypeError(`sign_in_own_first: ${entry.id}`);
  if (entry.auth[0].kind === 'oauth2' && entry.auth[0].clientAuth === 'none' && entry.auth[0].pkce === false) throw new TypeError(`pkce_required: ${entry.id}`);
  if (entry.auth[0].kind === 'oauth2' && entry.auth[0].send !== undefined && 'query' in entry.auth[0].send) throw new TypeError(`oauth_send_query: ${entry.id}`);
  if (declaredUrls(entry).some(url => hostPart(url) === undefined)) throw new TypeError(`base_host_refused: ${entry.id}`);
  const domainless = [entry.http.host ?? '*'].flat().every(host => host === '*' || host === ''); // an app's `[]` or `['*']` too
  if (Object.keys(namedHosts(entry)).length > 0 && domainless) throw new TypeError(`base_host_refused: ${entry.id}`);
  if (hostSplit(entry)) throw new TypeError(`host_split: ${entry.id}`);
  const misplaced = callbackRefused(entry);
  if (misplaced !== undefined) throw new TypeError(`callback_refused: ${entry.id} ${misplaced}`);
  if (!appKeyPlaced(entry)) throw new TypeError(`app_key_unplaced: ${entry.id}`);
  if (!appPlaced(entry)) throw new TypeError(`app_field_unplaced: ${entry.id}`);
  const undeclared = Object.keys(values).find(name => !entry.fields?.some(field => field.name === name) && !Object.hasOwn(entry.save ?? {}, name));
  if (undeclared !== undefined) throw new TypeError(`value_undeclared: ${entry.id} ${undeclared}`);
}

/** A step's one read of the values it is given, at its top: `checkHosts` over their names, then each plain field and
 * `save` key given read once, never a secret field's name, then each paired host looked up, so a kept choice is checked
 * on every send, whether or not it fills a host the send uses; one given that a template reads as none (blank, `null`,
 * not a string) is no choice either. The step checks this copy and sends it. */
export function readValues(entry: Entry, given: Values = {}): Values {
  checkHosts(entry, given);
  const values = Object.fromEntries([...plainFields(entry).map(({ name }) => name), ...Object.keys(entry.save ?? {})]
    .filter(name => Object.hasOwn(given, name)).map(name => [name, given[name]]));
  for (const field of entry.fields ?? []) for (const name of Object.keys(field.hosts ?? {}))
    if (hostValue(entry, name, values) === undefined && Object.hasOwn(values, field.name) && values[field.name] !== undefined) throw new TypeError(`base_host_refused: ${entry.id}`);
  return values;
}

/** A caller's list read once: its length, then each item (an iterator reads the length again at every step). */
export const listOf = <T>(list: readonly T[]): T[] => Array.from({ length: list.length }, (_, index) => list[index] as T);

/** Replaces each `{name}` with a string or a finite number; anything else throws, naming `where` and the key. */
export function fill(template: Template, lookup: (name: string) => unknown, where: string): string {
  return template.replaceAll(PLACEHOLDER, (_, name: string) => {
    const value = lookup(name);
    if (typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value))) return String(value);
    throw new TypeError(`template_missing: ${where} {${name}}`);
  });
}

/** A connection's plain value as templates read it: a non-blank string or a finite number, else undefined. Never a
 * field's default: `finishConnect` applies it and returns it in `values`, which a client must be given. */
export function plainValue(values: Values, name: string): string | number | undefined {
  const value = values[name];
  return (typeof value === 'string' && value.trim() !== '') || (typeof value === 'number' && Number.isFinite(value)) ? value : undefined;
}

export type Answer = { status: number; headers: Headers; body: unknown; code?: string | undefined };

/** Whether every part `when` states holds for the answer; `header` or `path` (one of them, not both) selects the value compared. */
export function holds(when: When, answer: Answer): boolean {
  const { status, header, path, detail, equals, in: among, startsWith, contains } = when;
  if (status === 'error' ? answer.status >= 200 && answer.status < 300 : status !== undefined && status !== answer.status) {
    return false;
  }
  if (detail !== undefined && (detail === true ? answer.code === undefined : detail !== answer.code)) return false;
  const value = header !== undefined ? answer.headers.get(header) ?? undefined
    : path !== undefined ? readPath(answer.body, path) : undefined;
  const compared = equals !== undefined || among !== undefined || startsWith !== undefined || contains !== undefined;
  if (!compared) return (header === undefined && path === undefined) || value !== undefined;
  const text = typeof value === 'string' ? value : undefined;
  return (equals === undefined || value === equals)
    && (among === undefined || (text !== undefined && among.includes(text)))
    && (startsWith === undefined || (text?.startsWith(startsWith) ?? false))
    && (contains === undefined || (text?.toLowerCase().includes(contains.toLowerCase()) ?? false));
}
