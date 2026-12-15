import type { Call, Entry, Field, Operation, Paging, Param, Path, Shape, Template, Value, Values, When } from './catalogue.js';

export const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

const immutableObjects = new WeakSet<object>();

/** Returns true only when `value` and every reachable own property are non-configurable, non-writable data properties on plain/array/null prototypes. */
export function isImmutable(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return true;
  if (immutableObjects.has(value)) return true;
  const visited = new Set<object>();
  const walk = (current: unknown): boolean => {
    if (typeof current !== 'object' || current === null) return true;
    if (immutableObjects.has(current) || visited.has(current)) return true;
    if (!Object.isFrozen(current)) return false;
    const proto: unknown = Object.getPrototypeOf(current);
    if (proto !== Object.prototype && proto !== Array.prototype && proto !== null) return false;
    visited.add(current);
    for (const key of Reflect.ownKeys(current)) {
      const desc = Object.getOwnPropertyDescriptor(current, key);
      if (desc === undefined || 'get' in desc || 'set' in desc || desc.configurable || desc.writable) return false;
      if (!walk(desc.value)) return false;
    }
    return true;
  };
  if (!walk(value)) return false;
  for (const item of visited) immutableObjects.add(item);
  return true;
}

const OWN_DESCRIPTOR: PropertyDescriptor = Object.assign(Object.create(null) as PropertyDescriptor, {
  enumerable: true, writable: true, configurable: true,
});

export function setOwn(out: Record<string, unknown>, name: string, value: unknown): void {
  if (name in Object.prototype) {
    OWN_DESCRIPTOR.value = value;
    try { Object.defineProperty(out, name, OWN_DESCRIPTOR); } finally { OWN_DESCRIPTOR.value = undefined; }
  } else {
    out[name] = value;
  }
}

export function parseJson(text: string): unknown {
  try { return JSON.parse(text) as unknown; } catch { return undefined; }
}

/** Reads a dotted path; at each level the whole rest is tried as one own key first (`@odata.nextLink`). */
export function readPath(value: unknown, path: Path): unknown {
  if (typeof value !== 'object' || value === null) return undefined;
  const record = value as Record<string, unknown>;
  if (Object.hasOwn(record, path)) return record[path];
  const dot = path.indexOf('.');
  if (dot === -1) return undefined;
  const head = path.slice(0, dot);
  return Object.hasOwn(record, head) ? readPath(record[head], path.slice(dot + 1)) : undefined;
}

export const textOf = (value: unknown) => typeof value === 'string' && value !== '' ? value
  : Number.isSafeInteger(value) && Number(value) >= 0 ? String(value) : null;

export const echoable = (value: string) => /^[!-;=?-~]{1,512}$/u.test(value);

export function shapeAt(shape: Shape | undefined, path: Path, last?: (keys: object, key: string, at: string[]) => void, at: string[] = []): Shape | undefined {
  if (typeof shape !== 'object') return undefined;
  const dot = path.indexOf('.');
  if (Array.isArray(shape)) {
    const element = /^(?:0|[1-9]\d*)$/u.test(dot === -1 ? path : path.slice(0, dot)) ? (shape as readonly [Shape])[0] : undefined;
    return dot === -1 ? element : shapeAt(element, path.slice(dot + 1), last, [...at, path.slice(0, dot)]);
  }
  const keys = shape as { readonly [key: string]: Shape };
  const own = (key: string) => key.endsWith('?') ? undefined : Object.hasOwn(keys, key) ? keys[key] : Object.hasOwn(keys, `${key}?`) ? keys[`${key}?`] : undefined;
  const whole = own(path);
  if (whole !== undefined) last?.(keys, path, at);
  return whole ?? (dot === -1 ? undefined : shapeAt(own(path.slice(0, dot)), path.slice(dot + 1), last, [...at, path.slice(0, dot)]));
}

const SCALARS = new Set<string>(['string', 'integer', 'number', 'boolean', 'unknown', 'bytes']);
export const isLiteral = (shape: Shape) => typeof shape === 'boolean' || (typeof shape === 'string' && !SCALARS.has(shape));

const bytesIn = (shape: Shape): boolean => shape === 'bytes' || (typeof shape === 'object' && Object.values(shape).some(bytesIn));
const paramsOf = (op: Operation) => Object.values(op.params ?? {});

export const bytesPlaced = (op: Operation) => (op.result === 'bytes' ? isRead(op) && op.paging === undefined && op.records === undefined && !('graphql' in op)
  : op.result === undefined || !bytesIn(op.result)) && (op.paging === undefined || !paramsOf(op).some(param => bytesIn(param.type)));

export const linkPlaced = (op: Operation, xml?: true) => op.link === undefined || (!xml && op.result === 'bytes' && op.notFound === undefined
  && (op.link === true || op.link.split('.').every(key => !/^\d+$/u.test(key))));

export function argumentShape(op: Operation, path: Path): Shape | undefined {
  const own = (shape: Shape | undefined, key: string) => isRecord(shape) && Object.hasOwn(shape, key) ? shape[key] : undefined;
  const types: Shape = Object.fromEntries(Object.entries(op.params ?? {}).map(([name, param]) => [name, param.type]));
  return path.split('.').reduce<Shape | undefined>((shape, key) => key.endsWith('?') ? undefined : own(shape, key) ?? own(shape, `${key}?`), types);
}

export function placement(entry: Entry, op: Operation) {
  const params = Object.entries(op.params ?? {});
  let bodies = 0;
  let form = false;
  for (const [, param] of params) {
    if (param.in === 'body') bodies++;
    if (param.in === 'form') form = true;
  }
  let paths: Set<string> | undefined;
  function placed(name: string, param: Param): boolean {
    const part = param.in === 'form' && op.multipart === true;
    const whole = param.in === 'body' && bodies === 1;
    if ((param.segments !== undefined && param.in !== 'path')
      || (param.whole !== undefined && (!whole || !Array.isArray(param.type) || op.json !== undefined || op.multipart !== undefined || param.firstPage !== undefined))
      || (bytesIn(param.type) && (op.kind === 'read' || param.nullable !== undefined || !((part || whole) && param.type === 'bytes')))
      || (param.in === 'form' && !part && typeof param.type === 'object')) return false;
    if ('graphql' in op) return param.in === 'variables';
    if (param.in === 'header') {
      const header = name.toLowerCase();
      return param.nullable === undefined && typeof param.type !== 'object' && header !== 'content-type' && header !== 'host'
        && !entry.auth.some(auth => ('send' in auth && 'header' in auth.send ? auth.send.header : 'authorization').toLowerCase() === header);
    }
    if (param.in === 'path') return (paths ??= new Set(placeholders(op.path))).has(name);
    if (param.in === 'body' || param.in === 'form') return (op.method ?? 'GET') !== 'GET' && (!form || bodies === 0);
    return param.in !== 'variables';
  }
  return { params, placed };
}

export const multipartPlaced = (op: Operation) => op.multipart === undefined || (!('graphql' in op) && (op.method ?? 'GET') !== 'GET'
  && op.kind !== 'read' && op.paging === undefined && op.json === undefined && !paramsOf(op).some(param => param.in === 'body'));

export const isRead = (op: Operation) => (op.kind === undefined ? !('graphql' in op) && ['GET', 'HEAD'].includes(op.method ?? 'GET') : op.kind === 'read');

const HEAD_FORBIDDEN = ['set-cookie', 'set-cookie2', 'authorization', 'proxy-authorization', 'www-authenticate', 'proxy-authenticate', 'location'];
export const headPlaced = (op: Operation) => !('method' in op && op.method === 'HEAD') || (!('graphql' in op) && op.paging === undefined && op.records === undefined
  && op.json === undefined && op.multipart === undefined && op.noContent === undefined && !paramsOf(op).some(param => param.in === 'body' || param.in === 'form')
  && isRecord(op.result) && Object.entries(op.result).every(([key, leaf]) => /^[a-z0-9-]+\??$/u.test(key)
    && ['string', 'integer', 'boolean'].includes(leaf as string) && !HEAD_FORBIDDEN.includes(key.replace(/\?$/u, ''))));

export const jsonPlaced = (call: Call | Operation) => call.json === undefined || (!('graphql' in call) && (call.method ?? 'GET') !== 'GET'
  && !Object.values(('params' in call ? call.params : undefined) ?? {}).some(param => param.in === 'body' || param.in === 'form'));

export const pagedRecords = (op: Operation, shape: Paging) => !['page', 'offset', 'last'].includes(shape.kind) || op.records === (shape as { list?: Path }).list;

export function optionalRecords({ records, result }: Operation): string[] | undefined {
  let holder: string[] | undefined;
  if (records !== undefined) shapeAt(result, records, (keys, key, at) => { holder = Object.hasOwn(keys, key) ? undefined : at; });
  return holder;
}

export const pagingPlaced = (op: Operation, shape: Paging) => ('graphql' in op) === ('send' in shape && 'variables' in shape.send)
  && ('graphql' in op || !('send' in shape && 'body' in shape.send) || (op.method ?? 'GET') !== 'GET');

export function pagedParam(op: Operation, shape: Paging): string | undefined {
  const sent = 'send' in shape ? shape.send : undefined;
  if (sent && 'query' in sent && 'path' in op && new URL(`https://a.test${op.path}`).searchParams.has(sent.query)) return sent.query;
  if (sent && 'body' in sent) {
    if (paramsOf(op).some(param => param.in === 'form' || param.whole === true)) return sent.body;
    const [head = ''] = sent.body.split('.');
    const holder = op.params?.[head];
    if (holder?.in === 'body' && (holder.firstPage || argumentShape(op, sent.body) !== undefined || !isRecord(holder.type))) return head;
  }
  return sent === undefined ? undefined
    : Object.entries(op.params ?? {}).find(([name, param]) => param.in in sent && sent[param.in as keyof typeof sent] === name)?.[0];
}

const linkCursored = (shape: Paging) => (shape.kind === 'nextUrl' || shape.kind === 'linkHeader') && shape.linkCursor === true;
export const linkCursorPlaced = (shape: Paging) => shape.linkCursor === undefined || linkCursored(shape);

export function sinceRefused(op: Operation, shape: Paging | undefined): boolean {
  const param = op.since && Object.hasOwn(op.params ?? {}, op.since.param) ? op.params?.[op.since.param] : undefined;
  return op.since !== undefined && (shape === undefined || (shape.kind !== 'cursor' && shape.kind !== 'last' && !linkCursored(shape))
    || param === undefined || param.required === true || (param.in !== 'query' && param.in !== 'body') || param.type !== 'string'
    || param.enum !== undefined || param.firstPage === true || (param.in === 'body' && op.since.param.includes('.')));
}

export const firstPagePlaced = (entry: Entry, op: Operation, param: Param) => param.firstPage === undefined
  || (['query', 'body'].includes(param.in) && op.paging !== undefined && 'send' in (entry.paging?.[op.paging] ?? {}));

const RESERVED_OPS = new Set(['json', 'request', 'paginate', 'walk']);
export function clashing(ids: readonly string[]): string | undefined {
  const prefixes = new Set<string>();
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i] as string;
    for (let dot = id.indexOf('.'); dot !== -1; dot = id.indexOf('.', dot + 1)) prefixes.add(id.slice(0, dot));
  }
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i] as string;
    const dot = id.indexOf('.');
    const first = dot === -1 ? id : id.slice(0, dot);
    if (id === '' || id.startsWith('.') || id.endsWith('.') || id.includes('..')
      || prefixes.has(id) || RESERVED_OPS.has(first) || id === 'then') return id;
  }
  return undefined;
}

const PLACEHOLDER = /\{([^{}]+)\}/gu;
export function placeholders(template: Template): string[] {
  if (!template.includes('{')) return [];
  const out: string[] = [];
  for (let at = template.indexOf('{'); at !== -1; at = template.indexOf('{', at + 1)) {
    const end = template.indexOf('}', at + 1);
    if (end === -1) break;
    const nested = template.indexOf('{', at + 1);
    if (nested !== -1 && nested < end) { at = nested - 1; continue; }
    if (end > at + 1) out.push(template.slice(at + 1, end));
    at = end;
  }
  return out;
}
export const plainFields = (entry: Entry): Field[] => (entry.fields ?? []).filter(field => !field.secret);
export const personFields = (entry: Entry, pinned: Values = {}): readonly Field[] => entry.auth[0].kind !== 'oauth2' ? entry.fields ?? []
  : entry.http.host === '*' ? [] : plainFields(entry).filter(field => !field.app && !Object.hasOwn(pinned, field.name));
export const appPlaced = (entry: Entry) => entry.auth.every(auth => (auth.fields ?? entry.fields ?? [])
  .every(field => field.app === undefined || (auth.kind === 'oauth2' && field.secret === undefined && field.optional === undefined)));
export const optionalIn = (entry: Entry, template: Template) => plainFields(entry).find(field => field.optional && template === `{${field.name}}`)?.name;

const WELL_FORMED = /^https:\/\/((?:[A-Za-z0-9.-]|\{\w+\})+(?::\d+)?)(?:\/|$)/u;
export function hostPart(url: string): string | undefined {
  const authority = WELL_FORMED.exec(url)?.[1];
  return authority === undefined ? undefined : `https://${authority}`;
}

export function oauthUrls(entry: Entry): { authorize: string; token: string; refresh: string; revoke?: string } | undefined {
  const [auth] = entry.auth;
  if (auth.kind !== 'oauth2') return undefined;
  return { authorize: auth.authorizeUrl, token: auth.tokenUrl, refresh: auth.refreshUrl ?? auth.tokenUrl,
    ...(entry.revoke && 'url' in entry.revoke ? { revoke: entry.revoke.url } : {}) };
}

export function namedHosts(entry: Entry): Readonly<Record<string, Path>> {
  if (entry.auth[0].kind !== 'oauth2') return {};
  return Object.fromEntries((/^https:\/\/\{([^{}]+)\}$/u.exec(hostPart(entry.http.baseUrl) ?? '')?.slice(1) ?? []).flatMap(name => {
    const path = entry.save?.[name];
    return typeof path === 'string' && /^tokenAnswer\.[^{]+$/u.test(path) && !entry.fields?.some(field => field.name === name) ? [[name, path]] : [];
  }));
}

export function hostSplit(entry: Entry): boolean {
  const hosts = declaredUrls(entry).map(url => hostPart(url) ?? url);
  const named = namedHosts(entry);
  const chooser = (name: string) => pairing(entry, name) ?? [entry.fields?.find(field => field.name === name)].find(field => Array.isArray(field?.choices));
  const isTyped = (host = '') => placeholders(host).some(name => !(Object.hasOwn(named, name) || chooser(name)) || host !== `https://{${name}}`);
  const [auth] = entry.auth;
  const issuer = auth.kind === 'oauth2' ? auth.tokenUrl : auth.kind === 'token' ? auth.request.url : undefined;
  const sites = new Set(hosts.filter(isTyped).map(host => /^https:\/\/\{(\w+)\}(?:\.[a-z0-9-]+)*$/u.exec(host)?.[1]));
  const receivers = [entry.http.baseUrl, ...Object.values(entry.http.bases ?? {}), oauthUrls(entry)?.refresh, oauthUrls(entry)?.revoke,
    entry.revoke && 'client' in entry.revoke ? entry.revoke.client.url : undefined].map(url => hostPart(url ?? '') ?? url);
  const besideFixed = sites.size === 1 && plainFields(entry).some(field => sites.has(field.name) && !Object.hasOwn(entry.save ?? {}, field.name))
    && ![entry.http.host ?? '*'].flat().includes('*') && ([issuer, oauthUrls(entry)?.refresh ?? issuer].every(url => isTyped(hostPart(url ?? '') ?? url)) || !receivers.some(isTyped));
  return (hosts.some(isTyped) && (Object.keys(named).length > 0 || (new Set(hosts).size > 1 && !besideFixed)))
    || (Object.keys(entry.http.bases ?? {}).length > 0 && hosts.some(host => placeholders(host).some(chooser)))
    || new Set(hosts.flatMap(host => placeholders(host).flatMap(name => chooser(name) ?? []))).size > 1;
}

const pairing = (entry: Entry, name: string) => entry.fields?.find(field => Array.isArray(field.choices) && Object.hasOwn(field.hosts ?? {}, name));
export function hostValue(entry: Entry, name: string, values: Values): string | number | undefined {
  const field = pairing(entry, name);
  const value = plainValue(values, field?.name ?? name);
  if (field === undefined || value === undefined) return value;
  const record = field.hosts?.[name] ?? {};
  if (typeof value !== 'string' || !field.choices?.includes(value) || !Object.hasOwn(record, value)) throw new TypeError(`base_host_refused: ${entry.id}`);
  return record[value];
}

export function declaredUrls(entry: Entry): string[] {
  const [auth] = entry.auth;
  return [entry.http.baseUrl, ...Object.values(entry.http.bases ?? {}), ...Object.values(oauthUrls(entry) ?? {}),
    ...auth.kind === 'token' ? [auth.request.url] : [], ...entry.revoke && 'client' in entry.revoke ? [entry.revoke.client.url] : []];
}

export const ENGINE_PARAMS: readonly string[] = ['client_id', 'scope', 'redirect_uri', 'state', 'code_challenge', 'code_challenge_method'];
export const EXCHANGE_PARAMS: readonly string[] = ['grant_type', 'code', 'redirect_uri', 'code_verifier', 'client_id', 'client_secret', 'scope', 'refresh_token'];
export const exchangeName = (name: string) => /^[\w.-]+$/u.test(name) && !EXCHANGE_PARAMS.includes(name.toLowerCase());

export function exchangeParamsOf(entry: Entry): [string, string][] {
  const declared: object = (entry.auth[0].kind === 'oauth2' ? entry.auth[0].exchangeParams : undefined) ?? {};
  const fixed: false | [string, unknown][] = (Object.getPrototypeOf(declared) ?? Object.prototype) === Object.prototype && Object.entries(declared);
  if (fixed && fixed.every((param): param is [string, string] => exchangeName(param[0]) && typeof param[1] === 'string')) return fixed;
  throw new TypeError(`exchange_param_refused: ${entry.id}`);
}

export const callbackNames = (entry: Pick<Entry, 'save'>): string[] => Object.entries(entry.save ?? {})
  .filter(([, value]) => typeof value === 'string' && value.startsWith('callback.')).map(([name]) => name);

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

const CALLBACK_RESERVED = ['code', 'state', 'error', 'error_description', 'error_uri', 'iss'];
const pathOf = (url: string) => url.slice((hostPart(url) ?? '').length).split(/[?#]/u)[0] ?? '';

export function keepsPath(template: string): boolean {
  const sent = template.replaceAll(PLACEHOLDER, 'v');
  return URL.canParse(sent) && new URL(sent).pathname === (pathOf(sent) || '/');
}

export function callbackRefused(entry: Entry): string | undefined {
  const { baseUrl } = entry.http;
  const kept = keepsPath(`${baseUrl.replace(/\/+$/u, '')}${entry.identify?.request?.path ?? ''}`);
  const derived = callbackDerived(entry);
  const headed = Object.values(entry.http.headers ?? {}).some(template => placeholders(template).some(name => derived.has(name)));
  return callbackNames(entry).find(name => entry.save?.[name] !== `callback.${name}` || CALLBACK_RESERVED.includes(name)
    || entry.auth.length !== 1 || entry.auth[0].kind !== 'oauth2' || entry.identify?.request === undefined || entry.identify.request.base !== undefined
    || placeholders(baseUrl).filter(each => each === name).length !== 1 || !pathOf(baseUrl).split('/').includes(`{${name}}`) || !kept
    || declaredUrls(entry).slice(1).some(url => placeholders(url).includes(name)) || headed);
}

export const namesClientAppKey = (entry: Entry) => Object.values(entry.http.headers ?? {}).some(template => placeholders(template).includes('appKey'));
export const namesOAuthAppKey = (entry: Entry) => entry.auth.some(auth => auth.kind === 'oauth2'
  && Object.values(auth.headers ?? {}).some(template => placeholders(template).includes('appKey')));
export const namesAppKey = (entry: Entry) => [...Object.values(entry.http.headers ?? {}), ...entry.auth.flatMap(auth => (auth.kind === 'token'
  ? Object.values(auth.request.body) : auth.kind === 'oauth2' ? Object.values(auth.headers ?? {}) : []))].some(template => placeholders(template).includes('appKey'));

export const OAUTH_FORBIDDEN_HEADERS: readonly string[] = ['authorization', 'proxy-authorization', 'cookie', 'host', 'content-type',
  'content-length', 'transfer-encoding', 'connection', 'upgrade', 'expect', 'keep-alive', 'te', 'trailer', 'proxy-connection'];

export function appKeyPlaced(entry: Entry): boolean {
  const rest = [declaredUrls(entry), entry.auth.map(auth => [auth.send, auth.kind === 'token' && auth.request.basic]), entry.identify, entry.save, entry.revoke];
  const named = [entry, ...entry.auth].flatMap(part => [...('fields' in part ? part.fields ?? [] : []).map(field => field.name), ...Object.keys(('save' in part ? part.save : undefined) ?? {})]);
  const onAuthorization = (auth: Entry['auth'][number]) => auth.kind === 'oauth2' || auth.send === undefined || !('header' in auth.send) || auth.send.header.toLowerCase() === 'authorization';
  const authorization = Object.entries(entry.http.headers ?? {}).filter(([name, value]) => name.toLowerCase() === 'authorization' && placeholders(value).includes('appKey'));
  return !JSON.stringify(rest).includes('{appKey}') && !named.includes('appKey')
    && authorization.every(([, value]) => ['{appKey}', 'Bearer {appKey}'].includes(value) && !entry.auth.some(onAuthorization));
}

type EntryMeta = {
  declaredNames: Set<string>;
  keptNames: readonly string[];
  hostChecks: readonly { fieldName: string; hostName: string }[];
};
const checkedEntries = new WeakMap<Entry, EntryMeta>();

function entryMeta(entry: Entry): EntryMeta {
  const immutable = isImmutable(entry);
  if (immutable) {
    const cached = checkedEntries.get(entry);
    if (cached !== undefined) return cached;
  }
  const [first] = entry.auth;
  const fail = (code: string) => { throw new TypeError(`${code}: ${entry.id}`); };
  if (['fields', 'http', 'identify', 'save'].some(name => name in first)) fail('sign_in_own_first');
  if (first.kind === 'oauth2' && first.clientAuth === 'none' && first.pkce === false) fail('pkce_required');
  if (first.kind === 'oauth2' && first.send !== undefined && 'query' in first.send) fail('oauth_send_query');
  const domainless = [entry.http.host ?? '*'].flat().every(host => host === '*' || host === '');
  if (declaredUrls(entry).some(url => hostPart(url) === undefined) || (Object.keys(namedHosts(entry)).length > 0 && domainless)) fail('base_host_refused');
  if (hostSplit(entry)) fail('host_split');
  const misplaced = callbackRefused(entry);
  if (misplaced !== undefined) throw new TypeError(`callback_refused: ${entry.id} ${misplaced}`);
  if (!appKeyPlaced(entry)) fail('app_key_unplaced');
  if (!appPlaced(entry)) fail('app_field_unplaced');
  const declaredNames = new Set<string>();
  const keptNames: string[] = [];
  const hostChecks: { fieldName: string; hostName: string }[] = [];
  for (const field of entry.fields ?? []) {
    declaredNames.add(field.name);
    if (!field.secret) keptNames.push(field.name);
    if (field.hosts !== undefined) for (const hostName of Object.keys(field.hosts)) hostChecks.push({ fieldName: field.name, hostName });
  }
  for (const name of Object.getOwnPropertyNames(entry.save ?? {})) declaredNames.add(name);
  for (const name of Object.keys(entry.save ?? {})) keptNames.push(name);
  const meta: EntryMeta = { declaredNames, keptNames, hostChecks };
  if (immutable) checkedEntries.set(entry, meta);
  return meta;
}

export function checkHosts(entry: Entry, values: Values = {}): void {
  const meta = entryMeta(entry);
  for (const name of Object.keys(values)) {
    if (!meta.declaredNames.has(name)) throw new TypeError(`value_undeclared: ${entry.id} ${name}`);
  }
}

export function readValues(entry: Entry, given: Values = {}): Values {
  const meta = entryMeta(entry);
  const keys = Object.keys(given);
  if (keys.length === 0 && meta.keptNames.length === 0) return {};
  for (let i = 0; i < keys.length; i++) {
    const name = keys[i] as string;
    if (!meta.declaredNames.has(name)) throw new TypeError(`value_undeclared: ${entry.id} ${name}`);
  }
  const values: Record<string, unknown> = {};
  for (let i = 0; i < meta.keptNames.length; i++) {
    const name = meta.keptNames[i] as string;
    if (!Object.hasOwn(given, name)) continue;
    setOwn(values, name, given[name]);
  }
  for (let i = 0; i < meta.hostChecks.length; i++) {
    const check = meta.hostChecks[i] as { fieldName: string; hostName: string };
    if (hostValue(entry, check.hostName, values) === undefined && Object.hasOwn(values, check.fieldName) && values[check.fieldName] !== undefined) {
      throw new TypeError(`base_host_refused: ${entry.id}`);
    }
  }
  return values;
}

export function listOf<T>(list: readonly T[]): T[] {
  const out = new Array<T>(list.length);
  for (let i = 0; i < list.length; i++) out[i] = list[i] as T;
  return out;
}

export function fill(template: Template, lookup: (name: string) => unknown, where: string): string {
  if (!template.includes('{')) return template;
  return template.replaceAll(PLACEHOLDER, (_, name: string) => {
    const value = lookup(name);
    if (typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value))) return String(value);
    throw new TypeError(`template_missing: ${where} {${name}}`);
  });
}

export function plainValue(values: Values, name: string): string | number | undefined {
  const value = values[name];
  return (typeof value === 'string' && value.trim() !== '') || (typeof value === 'number' && Number.isFinite(value)) ? value : undefined;
}

export type Answer = { status: number; headers: Headers; body: unknown; code?: string | undefined };

export function holds(when: When, answer: Answer): boolean {
  const { status, header, path, detail, equals, in: among, startsWith, contains } = when;
  if (status === 'error' ? answer.status >= 200 && answer.status < 300 : status !== undefined && status !== answer.status) return false;
  if (detail !== undefined && (detail === true ? answer.code === undefined : detail !== answer.code)) return false;
  const value = header !== undefined ? answer.headers.get(header) ?? undefined : path !== undefined ? readPath(answer.body, path) : undefined;
  if (equals === undefined && among === undefined && startsWith === undefined && contains === undefined) return (header === undefined && path === undefined) || value !== undefined;
  const text = typeof value === 'string' ? value : undefined;
  return (equals === undefined || value === equals) && (among === undefined || (text !== undefined && among.includes(text)))
    && (startsWith === undefined || (text?.startsWith(startsWith) ?? false))
    && (contains === undefined || (text?.toLowerCase().includes(contains.toLowerCase()) ?? false));
}
