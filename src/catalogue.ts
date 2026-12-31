import type { ProviderErrorCode } from './errors.js';

export type Template = string;
export type Path = string;
export type Method = 'GET' | 'HEAD' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
export type Values = Readonly<Record<string, unknown>>;
export type When = { status?: number | 'error'; header?: string; path?: Path; detail?: string | true;
  equals?: string | number | boolean; in?: readonly string[]; startsWith?: string; contains?: string };
export type Field = { name: string; title: string; secret?: true; default?: string; help?: string; choices?: readonly string[];
  optional?: true; app?: true; hosts?: Readonly<Record<string, Readonly<Record<string, string>>>> };
export type Send = { header: string; value?: Template } | { basic: readonly [Template, Template] }
  | { query: Readonly<Record<string, Template>> } | { sigv4: { accessKey: Template; region: Template; service: 's3' } };
export type TokenRequest = { url: Template; body: Readonly<Record<string, Template>>; json?: true;
  basic?: readonly [Template, Template]; token?: Path };
export type Auth =
  | { kind: 'key'; send?: Send; help?: never }
  | { kind: 'oauth2'; authorizeUrl: string; tokenUrl: string; refreshUrl?: string; json?: true; pkce?: false;
    clientAuth?: 'basic' | 'basicRaw' | 'none'; scopeSeparator?: ','; grantedScopes?: 'scopes'; authorizeParams?: Readonly<Record<string, string>>;
    tokenTypes?: readonly string[]; failed?: When; reusesGrant?: true; help?: string; exchangeParams?: Readonly<Record<string, string>>;
    headers?: Readonly<Record<string, Template>>;
    send?: Exclude<Send, { query: unknown } | { sigv4: unknown }> & { query?: never; sigv4?: never };
    repeat?: readonly ('scope' | 'redirect_uri')[] }
  | { kind: 'token'; request: TokenRequest; send?: Exclude<Send, { sigv4: unknown }>; help?: never };
export type Call = { method?: Method; path?: Template; query?: Readonly<Record<string, string>>; graphql?: string; base?: string; json?: true };
export type Value = Path | readonly Path[];
export type Identify = { request?: Call; id?: Value; name?: Value; lowercase?: true;
  rejectWhen?: readonly (Omit<When, 'detail'> & { detail?: string })[] };
export type Revoke = ({ url: string; token: readonly ('refresh' | 'access')[] } | { request: Call }
  | { client: { url: Template; method?: 'DELETE'; token: 'access' | 'refresh' | readonly ('refresh' | 'access')[];
    body: Readonly<Record<string, Template>>; json?: true; basic?: readonly [Template, Template]; clientAuth?: 'basic' } })
  & { goneErrors?: readonly string[] };
type WaitUnit = 's' | 'ms' | 'epochSeconds' | 'epochMs' | 'iso8601';
export type Wait = { header: string | readonly string[]; unit: WaitUnit | 'httpDate' } | { path: Path; unit: WaitUnit };
export type Retry = { limit?: number; maxWaitMs?: number; defaultWaitMs?: number; onlyStated?: true; wait?: Wait; unless?: readonly When[] };
export type RateLimit = { when: readonly (When & { wait?: Wait })[]; defaultWaitMs?: number };
export type Http = { baseUrl: Template; host?: string | readonly string[]; bases?: Readonly<Record<string, string>>;
  headers?: Readonly<Record<string, Template>>; timeoutMs?: number; minIntervalMs?: number; retry?: Retry; rateLimit?: RateLimit; xml?: true };
export type Errors = { detail?: Path | readonly Path[]; allow?: readonly string[]; failed?: When;
  revoked?: readonly string[]; rules?: readonly { when: When; code: ProviderErrorCode; detail?: string }[] };
type Checked = { unit?: 'epochMs' | 'iso8601'; toleranceSeconds?: number; unchecked?: never };
type Dated = { unit: 'httpDate'; toleranceSeconds?: number; unchecked?: never };
type Unchecked = { unchecked: true; unit?: never; toleranceSeconds?: never };
type BodyTime = { path: Path; header?: never; part?: never } & Checked;
type Timestamp = { header: string } & (Checked | Dated) | BodyTime;
export type Webhook = (
  | { kind: 'hmac'; header: string; signed?: Template; prefix?: string; encoding?: 'base64'; hash?: 'sha1';
    secret?: 'base64' | 'hex'; part?: string; between?: ',' | ' ' | ';'; timestamp?: { header: string } & (Checked | Unchecked | Dated) | { part: string } & (Checked | Unchecked) | BodyTime }
  | { kind: 'ed25519'; header: string; signed?: Template; timestamp?: Timestamp }
  | { kind: 'publicKey'; header: string; algorithm: 'rsa-sha256' | 'rsa-sha512'; signed?: Template; timestamp?: Timestamp; keyId?: string }
  | { kind: 'jwt'; algorithm: 'hs256' | 'rs256' | 'es256'; header?: undefined; prefix?: never; detached?: never;
    bodyHash?: never; issuer?: string; toleranceSeconds?: number; keyId?: true }
  | { kind: 'jwt'; algorithm: 'hs256' | 'rs256' | 'es256'; header: string; prefix?: string; detached: true | 'raw';
    bodyHash?: never; issuer?: never; toleranceSeconds?: never; keyId?: true }
  | { kind: 'jwt'; algorithm: 'hs256' | 'rs256' | 'es256'; header: string; prefix?: string; detached?: never;
    bodyHash: { claim: Path }; issuer?: string; toleranceSeconds?: number; keyId?: true }
  // `account`: the fields of a delivery's body that name the account it is from, which joined with `:` are the id the entry's `identify` gives it.
  | { kind: 'token'; header: string } | { kind: 'standard' } | { kind: 'basic'; account?: readonly Path[] }
) & { deliveryId?: { header: string } | { body: readonly Path[]; each?: Path | true };
  challenge?: { unsigned?: true } & ({ when: When; echo: Path; text?: true; hmac?: never }
    | { when: When; echo: Path; text?: never; hmac: string }
    | { when?: When; echo: { query: string } | { header: string }; text: true; hmac?: never });
  deauthorize?: { when: When; account: Path; at?: Path } };
export type Where = { query: string } | { body: Path } | { variables: string };
type Without<K extends string> = { [P in K]?: never };
type Continuation = { more?: Path; requireMore?: never } | { more: Path; requireMore: true };
export type Paging = ({ kind: 'cursor'; next: Path; send: Where } & Continuation & Without<'first' | 'zeroBased' | 'total' | 'linkCursor'>)
  | ({ kind: 'page'; send: Where; list?: Path; more?: Path; total?: { pages: Path } | { entries: Path } } & Without<'linkCursor'>
    & ({ zeroBased?: true } & Without<'first'> | { first?: 1 } & Without<'zeroBased'>))
  | ({ kind: 'offset'; send: Where; list?: Path; more?: Path; first?: 0 | 1; total?: { pages: Path } | { entries: Path } } & Without<'zeroBased' | 'linkCursor'>)
  | ({ kind: 'last'; next: Path; send: Where; list?: Path } & Continuation & Without<'first' | 'zeroBased' | 'total' | 'linkCursor'>)
  | ({ kind: 'linkHeader'; pathPrefix?: string } | { kind: 'nextUrl'; next: Path; more?: Path; pathPrefix?: string }) & { linkCursor?: true } & Without<'first' | 'zeroBased' | 'total'>;
export type Shape = 'string' | 'integer' | 'number' | 'boolean' | 'unknown' | 'bytes' | (string & {}) | boolean
  | readonly [Shape] | { readonly [key: string]: Shape };
export type Param = { in: 'path' | 'query' | 'body' | 'form' | 'variables' | 'header'; type: Shape; required?: true; nullable?: true;
  enum?: readonly string[]; description?: string; segments?: true; firstPage?: true; whole?: true };
/** What a parameter holds when it filters by the time of a change: the text `{since}` stands for the time. */
export type SinceValue = string | { readonly [key: string]: SinceValue };
export type Operation = ({ method?: Method; path: Template } | { graphql: string }) & { docs?: string;
  kind?: 'read' | 'write' | 'delete'; params?: Readonly<Record<string, Param>>; result?: Shape; records?: Path;
  paging?: string; notFound?: 'null'; anyOf?: readonly (readonly Path[])[]; json?: true; base?: string; multipart?: true;
  /**
   * Where the provider takes a key that has it do the call once, however often it is sent: the parameter of that name, or else the header. `max` is the longest key it
   * takes, 255 characters where it states none, and `uuid` says that it takes nothing else.
   */
  once?: { name: string; max?: number; uuid?: true };
  noContent?: 'null'; since?: { param: string; unit?: 'epochSeconds' | 'epochMs' | 'date'; value?: SinceValue }; link?: Path | true };
export type Category = 'tasks' | 'docs' | 'chat' | 'code' | 'monitoring' | 'crm' | 'sales' | 'mail' | 'calendar' | 'meetings'
  | 'support' | 'marketing' | 'finance' | 'hr' | 'storage' | 'ecommerce' | 'phone' | 'design' | 'analytics' | 'search';
export type Own = { fields?: readonly Field[]; http?: Pick<Http, 'baseUrl' | 'host'>; identify?: Identify; save?: Readonly<Record<string, Value>> };
export type Entry = { id: string; name: string; docs?: string; categories?: readonly Category[];
  fields?: readonly Field[]; auth: readonly [Auth & { [K in keyof Own]?: never }, ...(Auth & Own)[]];
  /** `optional` holds sets like `sets`, asked for as `optional_scope`: the provider leaves out what an account has no access to, where a scope in `scope` stops the sign-in. */
  scopes?: { default: readonly string[]; sets?: Readonly<Record<string, readonly string[]>>; optional?: Readonly<Record<string, readonly string[]>>; requireGranted?: true }; identify?: Identify;
  save?: Readonly<Record<string, Value>>; revoke?: Revoke; http: Http; errors?: Errors; webhook?: Webhook;
  paging?: Readonly<Record<string, Paging>>; operations?: Readonly<Record<string, Operation>> };

type Scalars = { string: string; integer: number; number: number; boolean: boolean; unknown: unknown; bytes: Blob };
type OptionalKey<K> = K extends `${infer N}?` ? N : never;
export type TypeOf<S> = S extends keyof Scalars ? Scalars[S] : S extends string | boolean ? S : S extends readonly [infer E] ? TypeOf<E>[]
  : { -readonly [K in keyof S as Exclude<K, `${string}?`>]: TypeOf<S[K]> } & { -readonly [K in keyof S as OptionalKey<K>]?: TypeOf<S[K]> };
type Reserved = 'json' | 'request' | 'paginate' | 'walk';
type Unreserved<Ops> = { [K in keyof Ops]: K extends Reserved | `${Reserved}.${string}` | 'then'
  ? "json, request, paginate, walk and then are the client's own: rename this operation" : Ops[K] };
type PathParams<P> = P extends `${string}{${infer N}}${infer R}` ? N | PathParams<R> : never;
type Widened<S> = Shape extends S ? false : object extends S ? false : string extends S ? true : boolean extends S ? true
  : S extends readonly [infer E] ? Widened<E> : S extends object ? true extends { [K in keyof S]-?: Widened<S[K]> }[keyof S] ? true : false : false;
type Declared<Ops, Pagings> = { [K in keyof Ops]: (Ops[K] extends { path: infer P } ? [PathParams<P>] extends [never] ? unknown
  : { params: { [N in PathParams<P> & string]: { in: 'path'; required: true } } } : unknown)
  & (Ops[K] extends { paging: infer G } ? G extends keyof Pagings ? unknown : 'paging names no shape this entry declares' : unknown)
  & (Widened<{ [P in keyof Ops[K] & ('params' | 'result')]: P extends 'params'
    ? { [N in keyof Ops[K][P]]: Ops[K][P][N] extends { type: infer T } ? T : 'unknown' } : Ops[K][P] }> extends true
    ? 'a shape holds a `string` or `boolean`: write every shape constant it uses `as const`' : unknown) };

export function defineProvider<const D extends Entry>(
  data: D & { operations?: Unreserved<D['operations']> & Declared<D['operations'], D['paging']> }): D { return data; }

type Fields<E extends Entry> = E extends { fields?: readonly (infer F)[] } ? F : never;
type Unnamed<E extends Entry> = string extends Fields<E>['name'] ? true : false;
type Keyed<E extends Entry, K extends string, V> = Unnamed<E> extends true ? Readonly<Record<string, V>> : Readonly<Record<K, V>>;
type Saved<E extends Entry> = E extends { save: infer S } ? keyof S & string : never;
export type Secrets<E extends Entry> = Keyed<E, Extract<Fields<E>, { secret: true }>['name'], string>;
type PlainFields<E extends Entry> = Exclude<Fields<E>, { secret: true }>;
type Optional<E extends Entry> = Extract<PlainFields<E>, { optional: true }>;
export type Plain<E extends Entry> = E extends Entry ? [Optional<E>] extends [never] ? Keyed<E, PlainFields<E>['name'], string>
  : Keyed<E, Exclude<PlainFields<E>, Optional<E>>['name'], string> & Partial<Keyed<E, Optional<E>['name'], string>> : never;
type Blankable = { default: string } | { optional: true };
export type Entered<E extends Entry> = Unnamed<E> extends true ? Values : Keyed<E, Exclude<PlainFields<E>, Blankable>['name'], string>
  & Partial<Keyed<E, Extract<PlainFields<E>, Blankable>['name'], string>>;
export type Kept<E extends Entry> = E extends Entry ? Unnamed<E> extends true ? Values : Plain<E> & { readonly [K in Saved<E>]?: unknown } : never;
export type ValuesOption<V> = V extends unknown ? [keyof V] extends [never] ? { values?: Readonly<Record<string, never>> }
  : string extends keyof V ? { values?: V } : Partial<V> extends V ? { values?: V } : { values: V } : never;

type ClientAppKeyed<E extends Entry> = E['http'] extends { headers?: infer H } ? H extends Readonly<Record<string, string>> ? H[keyof H] : never : never;
type TokenAppKeyed<E extends Entry> = E['auth'][number] extends infer A ? A extends { kind: 'token'; request: { body: infer B } } ? B[keyof B] : never : never;
type AppKeyed<E extends Entry> = (E['http'] extends { headers: infer H } ? H[keyof H] : never)
  | (E['auth'][number] extends infer A ? A extends { request: { body: infer B } } ? B[keyof B]
    : A extends { headers: infer H } ? H[keyof H] : never : never);
type OAuthAppKeyed<E extends Entry> = E['auth'][number] extends infer A
  ? A extends { kind: 'oauth2'; headers?: infer H } ? H extends Readonly<Record<string, string>> ? H[keyof H] : never : never : never;
type KeyOption<U> = [U] extends ['named'] ? { appKey: string } : [U] extends ['none'] ? { appKey?: never } : { appKey?: string | undefined };
type KeyUseOf<T> = string extends T ? 'any' : [Extract<T, `${string}{appKey}${string}`>] extends [never] ? 'none' : 'named';
type ClientAppKeyUse<E extends Entry> = E extends Entry
  ? KeyUseOf<ClientAppKeyed<E>> extends infer C ? C extends 'named' | 'any' ? C
  : KeyUseOf<TokenAppKeyed<E>> extends 'named' | 'any' ? 'any' : 'none' : never : never;
type AppKeyUse<E extends Entry> = E extends Entry ? KeyUseOf<AppKeyed<E>> : never;
type OAuthAppKeyUse<E extends Entry> = E extends Entry ? KeyUseOf<OAuthAppKeyed<E>> : never;
export type ClientAppKeyOption<E extends Entry> = KeyOption<ClientAppKeyUse<E>>;
export type AppKeyOption<E extends Entry> = KeyOption<AppKeyUse<E>>;
export type OAuthAppKeyOption<E extends Entry> = KeyOption<OAuthAppKeyUse<E>>;

type Kinds<E extends Entry> = E['auth'][number]['kind'];
export type SignIn<E extends Entry, K extends Kinds<E>> = K extends unknown ? Extract<E['auth'][number], { kind: K }> extends infer S
  ? Omit<E, 'auth' | 'http' | (keyof S & ('fields' | 'identify' | 'save')) | (K extends 'oauth2' ? never : 'scopes' | 'revoke')>
    & Pick<S, keyof S & ('fields' | 'identify' | 'save')>
    & { http: S extends { http: infer H } ? Omit<E['http'], 'baseUrl' | 'host'> & Pick<H, keyof H & ('baseUrl' | 'host')> : E['http'];
      auth: readonly [Omit<S, keyof Own>] }
  : never : never;

export function signInWith<const E extends Entry, K extends Kinds<E>>(entry: E, kind: K): SignIn<E, K> {
  const auth = entry.auth.find(item => item.kind === kind);
  if (auth === undefined) throw new TypeError(`sign_in_unknown: ${entry.id} ${kind}`);
  const kept = Object.entries(entry).filter(([name]) => kind === 'oauth2' || (name !== 'scopes' && name !== 'revoke'));
  const { fields, http, identify, save, ...bare } = auth;
  const shared = Object.fromEntries(Object.entries(entry.http).filter(([name]) => name !== 'host'));
  const based = http && { http: { ...shared, baseUrl: http.baseUrl, ...http.host && { host: http.host } } };
  const own = auth === entry.auth[0] ? { auth: [auth] } : { ...fields && { fields }, ...identify && { identify }, ...save && { save }, ...based, auth: [bare] };
  return { ...Object.fromEntries(kept), ...own } as unknown as SignIn<E, K>;
}

type ScopeSetName<E extends Entry> = (keyof NonNullable<NonNullable<E['scopes']>['sets']> | keyof NonNullable<NonNullable<E['scopes']>['optional']>) & string;
export type WithScopes<E extends Entry> = E extends Entry
  ? Omit<E, 'scopes'> & { readonly scopes: Omit<NonNullable<E['scopes']>, 'default'> & { readonly default: readonly string[] } }
  : never;
export function withScopes<const E extends Entry>(entry: E, sets: readonly ScopeSetName<E>[]): WithScopes<E> {
  const { scopes }: Entry = entry;
  if (scopes?.sets === undefined && scopes?.optional === undefined) throw new TypeError(`scope_sets_missing: ${entry.id}`);
  const required = { ...scopes.sets }, optional = { ...scopes.optional };
  for (const name of sets) if (!Object.hasOwn(required, name) && !Object.hasOwn(optional, name)) throw new TypeError(`scope_set_unknown: ${entry.id} ${name}`);
  const merged = [...new Set([...scopes.default, ...sets.flatMap(name => required[name] ?? [])])], asked = [...new Set(sets.flatMap(name => optional[name] ?? []))];
  const auth = entry.auth.map(mode => {
    if (mode.kind !== 'oauth2' || asked.length === 0) return mode;
    const separator = mode.scopeSeparator ?? ' ', already = mode.authorizeParams?.optional_scope?.split(separator) ?? [];
    return { ...mode, authorizeParams: { ...mode.authorizeParams, optional_scope: [...new Set([...already, ...asked])].join(separator) } };
  });
  return { ...entry, auth, scopes: { ...scopes, default: merged } } as unknown as WithScopes<E>;
}
