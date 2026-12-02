import type { ProviderErrorCode } from './errors.js';

/** A string with `{name}` placeholders. Which names it may use depends on where it is read: see the design. */
export type Template = string;
/** A dotted path into an answer (`data.user.id`, `errors.0.code`); at each level the whole rest is tried as one key first. */
export type Path = string;
export type Method = 'GET' | 'HEAD' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
/** A connection's plain values: JSON only. */
export type Values = Readonly<Record<string, unknown>>;
/** Every stated part must hold. `status: 'error'` is any answer outside 2xx. One of `header` or `path`, never both,
 * selects the value compared; a comparison (`equals`, `in`, `startsWith`, `contains`) needs one of them, and with no
 * comparison the value only has to be there. `detail` tests the provider's own code. */
export type When = { status?: number | 'error'; header?: string; path?: Path; detail?: string | true;
  equals?: string | number | boolean; in?: readonly string[]; startsWith?: string; contains?: string };
/** What a person enters. `choices` lists every value a plain field accepts; `default` fills it when left blank. */
export type Field = { name: string; title: string; secret?: true; default?: string; help?: string; choices?: readonly string[];
  /** May be left blank: its whole-value header is then not sent. */
  optional?: true;
  /** The app's own OAuth 2 client registration (its data centre, its environment): the app sets it, never the person. */
  app?: true;
  /** On a field whose choice fills a URL's whole host: other whole hosts that choice fills, each choice's under it. */
  hosts?: Readonly<Record<string, Readonly<Record<string, string>>>> };
/** How the credential travels. None: `authorization: Bearer {token}`. A header: its `value` filled (Discord's
 * `Bot {token}`), else the bare `{token}`. `query`: each parameter's template, set on the URL of every request and
 * redirect hop. `sigv4`, on a key sign-in alone: every request signed with AWS Signature Version 4, the secret field
 * the secret access key, `accessKey` the plain field of its id, `region` a literal or one plain field. */
export type Send = { header: string; value?: Template } | { basic: readonly [Template, Template] }
  | { query: Readonly<Record<string, Template>> } | { sigv4: { accessKey: Template; region: Template; service: 's3' } };
/** One request that turns what the person entered into a short-lived token: client credentials, or a session sign-in.
 * Its body is a flat record of templates, sent as a form or, with `json`, as JSON; `token` is the token's path in the
 * answer (`access_token` by default), and a root `expires_in` (seconds) is its life. */
export type TokenRequest = { url: Template; body: Readonly<Record<string, Template>>; json?: true;
  basic?: readonly [Template, Template]; token?: Path };
/** `oauth2.refreshUrl`: where a refresh posts (else `tokenUrl`). `json`: the token endpoint, its refresh and an RFC 7009
 * revoke take the parameters as one JSON object instead of a form. `clientAuth`: the client's id and secret go in the
 * body, unless `'basic'` sends them by HTTP Basic, form-encoded first, or `'basicRaw'` as given; `'none'` is a public
 * client, its id alone in the body and PKCE required. `token`: one declared request gives the token. */
export type Auth =
  | { kind: 'key'; send?: Send; help?: never }
  | { kind: 'oauth2'; authorizeUrl: string; tokenUrl: string; refreshUrl?: string; json?: true; pkce?: false;
    clientAuth?: 'basic' | 'basicRaw' | 'none'; scopeSeparator?: ','; authorizeParams?: Readonly<Record<string, string>>;
    tokenTypes?: readonly string[]; failed?: When; reusesGrant?: true;
    /** A line a person reads before consenting: what the grant reaches beyond what the entry declares, or who may authorize. */
    help?: string; exchangeParams?: Readonly<Record<string, string>>;
    /** How the access token goes on a call: a header (its `value` filled) or HTTP Basic; Bearer when left out. Never in
     * the query, beside either or alone. */
    send?: Exclude<Send, { query: unknown } | { sigv4: unknown }> & { query?: never; sigv4?: never };
    /** Authorize parameters its token requests send again: `scope` on the exchange and the refresh, `redirect_uri` on the refresh. */
    repeat?: readonly ('scope' | 'redirect_uri')[] }
  | { kind: 'token'; request: TokenRequest; send?: Exclude<Send, { sigv4: unknown }>; help?: never };
/** A declared request. `base` names one of `http.bases` to send it to instead of the entry's own base; `json` sends `{}`
 * as its JSON body. */
export type Call = { method?: Method; path?: Template; query?: Readonly<Record<string, string>>; graphql?: string; base?: string; json?: true };
/** A path, the first present of several paths, or a template (a string with braces) over the same lookup. */
export type Value = Path | readonly Path[];
export type Identify = { request?: Call; id?: Value; name?: Value; lowercase?: true;
  /** Answers that mean a bad credential whatever their status; `detail` is the detail the error reports. */
  rejectWhen?: readonly (Omit<When, 'detail'> & { detail?: string })[] };
/** `url`: RFC 7009's revoke. `request`: a call carrying the access token. `client`: one request the app's OAuth client
 * signs, a form (JSON with `json`) by POST or DELETE, its templates naming `{token}` (the grant's `token`: a list is read
 * as an RFC 7009 revoke's is, the first kind the grant holds), `{clientId}`, `{clientSecret}` and the plain fields; its
 * `basic` sends two templates by HTTP Basic as given, and `clientAuth: 'basic'` the client's id and secret, form-encoded
 * first (RFC 6749 §2.3.1), as a token request's `clientAuth: 'basic'` does. */
export type Revoke = ({ url: string; token: readonly ('refresh' | 'access')[] } | { request: Call }
  | { client: { url: Template; method?: 'DELETE'; token: 'access' | 'refresh' | readonly ('refresh' | 'access')[];
    body: Readonly<Record<string, Template>>; json?: true; basic?: readonly [Template, Template]; clientAuth?: 'basic' } })
  & { goneErrors?: readonly string[] };
/** A wait an answer states: a header's positive decimal number (of several, the longest present) or a body's number, a
 * duration (`s`, `ms`) or an instant (`epochSeconds`, `epochMs`); or an ISO 8601 instant with its zone (`iso8601`); or a
 * header's HTTP-date (`httpDate`), read as `Retry-After` is. */
type WaitUnit = 's' | 'ms' | 'epochSeconds' | 'epochMs' | 'iso8601';
export type Wait = { header: string | readonly string[]; unit: WaitUnit | 'httpDate' } | { path: Path; unit: WaitUnit };
/** `onlyStated`: an answer that states no wait, and a network failure, are not retried. `unless`: answers never retried,
 * whatever their status; one holds and the answer is classified at once. */
export type Retry = { limit?: number; maxWaitMs?: number; defaultWaitMs?: number; onlyStated?: true; wait?: Wait;
  unless?: readonly When[] };
export type RateLimit = { when: readonly (When & { wait?: Wait })[]; defaultWaitMs?: number };
export type Http = { baseUrl: Template;
  /** The hosts a templated URL of the entry may have (the base's, an OAuth 2 URL's, a token request's): a name, `*.` and
   * a domain, a list of those (one must match), or `*` (any) alone. */
  host?: string | readonly string[]; bases?: Readonly<Record<string, string>>;
  /** Sent on every call. Each value is a template over the plain fields, the `save` keys and, on OAuth 2, the app's
   * `{clientId}`; a header naming a saved value is left out of identify's request and of a token request. */
  headers?: Readonly<Record<string, Template>>;
  timeoutMs?: number; minIntervalMs?: number; retry?: Retry; rateLimit?: RateLimit;
  /** Every answer of this entry, an error body included, is XML, each leaf read as text. */
  xml?: true };
export type Errors = { detail?: Path | readonly Path[]; allow?: readonly string[]; failed?: When;
  revoked?: readonly string[]; rules?: readonly { when: When; code: ProviderErrorCode; detail?: string }[] };
type Checked = { unit?: 'epochMs' | 'iso8601'; toleranceSeconds?: number; unchecked?: never };
/** A header's HTTP-date, read as `Retry-After` is: never a body time or a piece of a list. */
type Dated = { unit: 'httpDate'; toleranceSeconds?: number; unchecked?: never };
/** Signed as received and read as epoch digits, its age never compared. */
type Unchecked = { unchecked: true; unit?: never; toleranceSeconds?: never };
/** Read from the signed body after the signature matches: a JSON number for an epoch unit, a string for `iso8601`. */
type BodyTime = { path: Path; header?: never; part?: never } & Checked;
type Timestamp = { header: string } & (Checked | Dated) | BodyTime;
/** How a delivery is signed. `hmac`: `hash: 'sha1'` is HMAC-SHA1 (else SHA-256); `secret`: the key is the secret's
 * exact `base64` or `hex` decoding (else its bytes); `part`: the header is a list of `name=value` pieces split on
 * `between` (`,` by default), each piece named `part` a signature, any of which may match; `timestamp.part` reads the
 * timestamp from the same list, `timestamp.path` from the signed body; `between` without `part`: every piece is a
 * signature. `ed25519`: the header is the hex signature of `signed`, the secret the provider's public key in hex.
 * `publicKey`: the header is the base64 RSA signature of `signed` (PKCS #1 v1.5, `algorithm`'s hash), the secret the
 * provider's public key as SPKI PEM or, with `keyId`, the key set the app fetched, the header naming the key's `kid`.
 * `token`: the header is the secret itself. `basic`: `authorization` is HTTP Basic of the secret, `user:password`.
 * `standard`: Standard Webhooks, the secret base64 after an optional `whsec_`. `deliveryId` is what an app dedupes on:
 * with `each`, the delivery is a list of events (at that path, or the body itself with `true`), each deduped on its own
 * `body` paths.
 * `challenge`: a handshake, its value read at `echo` (a body path where `when` holds, a query parameter or a request
 * header), answered `{ [echo]: <the value> }`, or with `text` the value alone (a query or a header only as `text`;
 * Slack's `url_verification`, Discord's PING, Nylas' GET, Front's `x-front-challenge`); `unsigned`: the handshake
 * carries no signature. */
export type Webhook = (
  | { kind: 'hmac'; header: string; signed?: Template; prefix?: string; encoding?: 'base64'; hash?: 'sha1';
    secret?: 'base64' | 'hex'; part?: string; between?: ',' | ' ' | ';'; timestamp?: { header: string } & (Checked | Unchecked | Dated) | { part: string } & (Checked | Unchecked) | BodyTime }
  | { kind: 'ed25519'; header: string; signed?: Template; timestamp?: Timestamp }
  | { kind: 'publicKey'; header: string; algorithm: 'rsa-sha256' | 'rsa-sha512'; signed?: Template; timestamp?: Timestamp; keyId?: string }
  | { kind: 'token'; header: string }
  | { kind: 'standard' }
  | { kind: 'basic' }
) & { deliveryId?: { header: string } | { body: readonly Path[]; each?: Path | true };
  challenge?: { unsigned?: true } & ({ when: When; echo: Path; text?: true }
    | { when?: When; echo: { query: string } | { header: string }; text: true }) };
/** Where a walk writes its next value: a query parameter, a path in a JSON body, or a GraphQL variable. */
export type Where = { query: string } | { body: Path } | { variables: string };
/** `page`: no number first, then 2, 3 (`zeroBased`: 1, 2) in `send`'s place, until `more` is falsy, `list` (the
 * answer when absent) is empty, or the pages or entries read (a skipped record counted) reach each answer's `total`; a
 * missing or non-list `list`, or a `total` that is no non-negative safe integer, or an empty page before it, is
 * `invalid_response`; with `total`, a missing or null `list` is an empty page; with `first`, the first request sends
 * it. `offset`: as `page`, `total` and `first` included, the next value the offset sent (0 when none was) plus the
 * entries in `list`. `last`: as `page`, the next value read at `next` in the list's last record, by the cursor's
 * rules. `linkHeader`, `nextUrl`: the `Link` header's `rel="next"`, or the value at `next`, read on the base's origin
 * when a path, and kept under the base's path and `pathPrefix`; with `more` (`nextUrl` only), as on `cursor`;
 * `linkCursor: true`: the provider's own page shows the link carries a cursor, a position that stays valid while
 * records change, and never a page number or an offset. */
export type Paging = ({ kind: 'cursor'; next: Path; more?: Path; send: Where } & Without<'first' | 'zeroBased' | 'total' | 'linkCursor'>)
  | ({ kind: 'page'; send: Where; list?: Path; more?: Path; total?: { pages: Path } | { entries: Path } } & Without<'linkCursor'>
    & ({ zeroBased?: true } & Without<'first'> | { first?: 1 } & Without<'zeroBased'>))
  | ({ kind: 'offset'; send: Where; list?: Path; more?: Path; first?: 0 | 1; total?: { pages: Path } | { entries: Path } } & Without<'zeroBased' | 'linkCursor'>)
  | ({ kind: 'last'; next: Path; send: Where; list?: Path; more?: Path } & Without<'first' | 'zeroBased' | 'total' | 'linkCursor'>)
  | ({ kind: 'linkHeader'; pathPrefix?: string } | { kind: 'nextUrl'; next: Path; more?: Path;
  /** A whole directory after the base's path, starting and ending with `/` (`/me/`). */
  pathPrefix?: string }) & { linkCursor?: true } & Without<'first' | 'zeroBased' | 'total'>;
/** Keys a paging kind never reads, so no entry declares one there. */
type Without<K extends string> = { [P in K]?: never };
/** A value's declared type: a type name, a literal (`true`, `false`, or another string: only that value), a list or an
 * object. In an object, a key ending in `?` may be missing or null, and is read as absent. `'bytes'` is a file's bytes:
 * a download's whole `result`, answered as the platform `Response`, its body unread; as an argument, a `Blob`. */
export type Shape = 'string' | 'integer' | 'number' | 'boolean' | 'unknown' | 'bytes' | (string & {}) | boolean
  | readonly [Shape] | { readonly [key: string]: Shape };
/** An operation's argument and where it is sent: `body` in a JSON object, `form` in a form-encoded body (never beside a
 * `body` one), `header` as the request header of its name; `nullable` lets it be sent as JSON `null`; `segments`: a
 * `path` value of several `/`-joined segments, each encoded; `firstPage`: a paged `query` or `body` one sent on a walk's
 * first request only. */
export type Param = { in: 'path' | 'query' | 'body' | 'form' | 'variables' | 'header'; type: Shape; required?: true; nullable?: true;
  enum?: readonly string[]; description?: string; segments?: true; firstPage?: true };
/** A named read or write. `kind` defaults from the method; `paging` names an entry's shape, `records` the list in a page;
 * `json` sends a JSON body with no body parameter: `{}`; `base` names one of `http.bases`, a fixed URL, to send it to
 * instead of the entry's own base; `multipart` sends its `form` parameters as `multipart/form-data` parts, in order.
 * `anyOf`: sets of argument paths (`email`, `contact.email`), of which a call gives every one of at least one set. */
export type Operation = ({ method?: Method; path: Template } | { graphql: string }) & { docs?: string;
  kind?: 'read' | 'write' | 'delete'; params?: Readonly<Record<string, Param>>; result?: Shape; records?: Path;
  paging?: string; notFound?: 'null'; anyOf?: readonly (readonly Path[])[]; json?: true; base?: string; multipart?: true;
  /** The page answers 204 with no body when there is nothing: `null` unpaged; in a walk, its end. */
  noContent?: 'null';
  /** A paged list the provider bounds by its own record of each change: `param`, one of the operation's optional
   * `string` `query` or `body` parameters, limits the list to records modified after (or since, or at or after) an ISO
   * 8601 UTC instant. A walk that reaches the end hands back a value whose next pass sends, there, a second before the
   * provider's clock as this pass started. Only on a `cursor` or `last` list whose continuation (the engine's cursor, or
   * the last record's value) keeps a unique position while records change, or a link list marked `linkCursor: true`,
   * where a `query` bound goes on the first page only and the link is followed as given (a `body` one on every page);
   * the bound relies on the provider's `Date` header being the clock it stamps changes with. */
  since?: { param: string };
  /** With `result: 'bytes'`: the 2xx is JSON naming the file's link at this path (`true`: the whole answer), which the
   * engine fetches bare, as a download's hop away. The link never reaches the caller. */
  link?: Path | true };
/** What a provider is for: a closed list of 20; a new value arrives with the first entry that needs it. */
export type Category = 'tasks' | 'docs' | 'chat' | 'code' | 'monitoring' | 'crm' | 'sales' | 'mail' | 'calendar' | 'meetings'
  | 'support' | 'marketing' | 'finance' | 'hr' | 'storage' | 'ecommerce' | 'phone' | 'design' | 'analytics' | 'search';
/** What a sign-in after the first may declare in place of the entry's; the first's part is the entry's top level. */
export type Own = { fields?: readonly Field[]; http?: Pick<Http, 'baseUrl' | 'host'>; identify?: Identify;
  /** In place of the entry's `save`; `{}` keeps nothing. */
  save?: Readonly<Record<string, Value>> };
/** What an entry declares. Only `id`, `name`, `auth` and `http.baseUrl` are required. `categories`: the first is the main one.
 * `save` keeps a value read as `identify` reads one, or one the OAuth 2 callback carries (`realmId: 'callback.realmId'`). */
export type Entry = { id: string; name: string; docs?: string; categories?: readonly Category[];
  fields?: readonly Field[]; auth: readonly [Auth & { [K in keyof Own]?: never }, ...(Auth & Own)[]];
  scopes?: { default: readonly string[]; requireGranted?: true }; identify?: Identify;
  save?: Readonly<Record<string, Value>>; revoke?: Revoke; http: Http; errors?: Errors; webhook?: Webhook;
  paging?: Readonly<Record<string, Paging>>; operations?: Readonly<Record<string, Operation>> };

/** The scalar each shape name stands for. */
type Scalars = { string: string; integer: number; number: number; boolean: boolean; unknown: unknown; bytes: Blob };
/** An optional shape key without its `?`; never for a required one. */
type OptionalKey<K> = K extends `${infer N}?` ? N : never;
/** The TypeScript type a shape declares: a `key?` is optional, never null (a null is read as absent). */
export type TypeOf<S> = S extends keyof Scalars ? Scalars[S] : S extends string | boolean ? S : S extends readonly [infer E] ? TypeOf<E>[]
  : { -readonly [K in keyof S as Exclude<K, `${string}?`>]: TypeOf<S[K]> } & { -readonly [K in keyof S as OptionalKey<K>]?: TypeOf<S[K]> };
/** The client's own calls: an operation id whose first segment EQUALS one is refused (`'requests.create'` is fine), and
 * so is `then` itself, which would make the client a thenable. `clashing` in rules.ts is the run time's copy. */
type Reserved = 'json' | 'request' | 'paginate' | 'walk';
type Unreserved<Ops> = { [K in keyof Ops]: K extends Reserved | `${Reserved}.${string}` | 'then'
  ? "json, request, paginate, walk and then are the client's own: rename this operation" : Ops[K] };
/** The `{name}`s of a path template. */
type PathParams<P> = P extends `${string}{${infer N}}${infer R}` ? N | PathParams<R> : never;
/** Whether a shape (each member of a union) holds a widened `string` or `boolean`: a constant written without `as const`. */
type Widened<S> = Shape extends S ? false : object extends S ? false : string extends S ? true : boolean extends S ? true
  : S extends readonly [infer E] ? Widened<E> : S extends object ? true extends { [K in keyof S]-?: Widened<S[K]> }[keyof S] ? true : false : false;
/** Each `{name}` of an operation's path is a required `path` parameter, its `paging` a shape the entry declares, and no
 * parameter's `type` or `result` holds a widened shape. */
type Declared<Ops, Pagings> = { [K in keyof Ops]: (Ops[K] extends { path: infer P } ? [PathParams<P>] extends [never] ? unknown
  : { params: { [N in PathParams<P> & string]: { in: 'path'; required: true } } } : unknown)
  & (Ops[K] extends { paging: infer G } ? G extends keyof Pagings ? unknown : 'paging names no shape this entry declares' : unknown)
  & (Widened<{ [P in keyof Ops[K] & ('params' | 'result')]: P extends 'params'
    ? { [N in keyof Ops[K][P]]: Ops[K][P][N] extends { type: infer T } ? T : 'unknown' } : Ops[K][P] }> extends true
    ? 'a shape holds a `string` or `boolean`: write every shape constant it uses `as const`' : unknown) };

/** One provider, as plain data. The literal's type is kept, so a client's types are inferred from it. */
export function defineProvider<const D extends Entry>(
  data: D & { operations?: Unreserved<D['operations']> & Declared<D['operations'], D['paging']> }): D { return data; }

/** The entry's declared fields, one union member each; none for an entry that declares none. */
type Fields<E extends Entry> = E extends { fields?: readonly (infer F)[] } ? F : never;
/** Whether the types do not know the entry's field names (a widened `Entry`, or fields typed `readonly Field[]`). */
type Unnamed<E extends Entry> = string extends Fields<E>['name'] ? true : false;
/** A record keyed by `K`, or by any string when the entry's field names are unknown. */
type Keyed<E extends Entry, K extends string, V> = Unnamed<E> extends true ? Readonly<Record<string, V>> : Readonly<Record<K, V>>;
/** The names `save` keeps, when the entry declares any. */
type Saved<E extends Entry> = E extends { save: infer S } ? keyof S & string : never;
/** A form entry's secret fields, and its plain fields, by name. */
export type Secrets<E extends Entry> = Keyed<E, Extract<Fields<E>, { secret: true }>['name'], string>;
type PlainFields<E extends Entry> = Exclude<Fields<E>, { secret: true }>;
type Optional<E extends Entry> = Extract<PlainFields<E>, { optional: true }>;
/** An optional field's key may be left out, so a call on an entry whose plain fields are all optional takes no `values`. */
export type Plain<E extends Entry> = E extends Entry ? [Optional<E>] extends [never] ? Keyed<E, PlainFields<E>['name'], string>
  : Keyed<E, Exclude<PlainFields<E>, Optional<E>>['name'], string> & Partial<Keyed<E, Optional<E>['name'], string>> : never;
/** The plain values a finish takes: a field with a default, or an optional one, may be left out. */
type Blankable = { default: string } | { optional: true };
export type Entered<E extends Entry> = Unnamed<E> extends true ? Values : Keyed<E, Exclude<PlainFields<E>, Blankable>['name'], string>
  & Partial<Keyed<E, Extract<PlainFields<E>, Blankable>['name'], string>>;
export type Kept<E extends Entry> = E extends Entry ? Unnamed<E> extends true ? Values : Plain<E> & { readonly [K in Saved<E>]?: unknown } : never;
/** `values` as an input takes them: required when one is, optional when none is or the names are unknown, else empty. */
export type ValuesOption<V> = V extends unknown ? [keyof V] extends [never] ? { values?: Readonly<Record<string, never>> }
  : string extends keyof V ? { values?: V } : Partial<V> extends V ? { values?: V } : { values: V } : never;

/** The templates that may name `{appKey}`: the `http.headers` values and a `token` request's body values. */
type AppKeyed<E extends Entry> = (E['http'] extends { headers: infer H } ? H[keyof H] : never)
  | (E['auth'][number] extends infer A ? A extends { request: { body: infer B } } ? B[keyof B] : never : never);
/** `appKey`, the app's own key: required where each entry's templates name `{appKey}`, refused where none does, and
 * optional where the types cannot tell (an entry typed `Entry`, a union whose members differ: `KeyUse`, member by member). */
export type AppKeyOption<E extends Entry> = [KeyUse<E>] extends ['named'] ? { appKey: string } : [KeyUse<E>] extends ['none'] ? { appKey?: never }
  : { appKey?: string | undefined };
type KeyUse<E extends Entry> = E extends Entry ? string extends AppKeyed<E> ? 'any'
  : [Extract<AppKeyed<E>, `${string}{appKey}${string}`>] extends [never] ? 'none' : 'named' : never;

type Kinds<E extends Entry> = E['auth'][number]['kind'];
/** An entry narrowed to one sign-in: `scopes` and `revoke` belong to OAuth 2 alone, so a key or token sign-in drops them,
 * and a later sign-in's own `fields`, `identify`, `save` and `http` base and host stand in place of the entry's. A union of kinds
 * gives a union of narrowings, each with what its sign-in has. */
export type SignIn<E extends Entry, K extends Kinds<E>> = K extends unknown ? Extract<E['auth'][number], { kind: K }> extends infer S
  ? Omit<E, 'auth' | 'http' | (keyof S & ('fields' | 'identify' | 'save')) | (K extends 'oauth2' ? never : 'scopes' | 'revoke')>
    & Pick<S, keyof S & ('fields' | 'identify' | 'save')>
    & { http: S extends { http: infer H } ? Omit<E['http'], 'baseUrl' | 'host'> & Pick<H, keyof H & ('baseUrl' | 'host')> : E['http'];
      auth: readonly [Omit<S, keyof Own>] }
  : never : never;

/** The entry with `auth` narrowed to its sign-in of that kind; every engine function reads the first sign-in. A later
 * sign-in's own part replaces the entry's; the first's is left in place, for `checkHosts` to refuse. */
export function signInWith<const E extends Entry, K extends Kinds<E>>(entry: E, kind: K): SignIn<E, K> {
  const auth = entry.auth.find(item => item.kind === kind);
  if (auth === undefined) throw new TypeError(`sign_in_unknown: ${entry.id} ${kind}`);
  const kept = Object.entries(entry).filter(([name]) => kind === 'oauth2' || (name !== 'scopes' && name !== 'revoke'));
  const { fields, http, identify, save, ...bare } = auth;
  // An own `http` gives only a base and its host pattern; the entry's headers, bases and retry stay.
  const shared = Object.fromEntries(Object.entries(entry.http).filter(([name]) => name !== 'host'));
  const based = http && { http: { ...shared, baseUrl: http.baseUrl, ...http.host && { host: http.host } } };
  const own = auth === entry.auth[0] ? { auth: [auth] } : { ...fields && { fields }, ...identify && { identify }, ...save && { save }, ...based, auth: [bare] };
  return { ...Object.fromEntries(kept), ...own } as unknown as SignIn<E, K>;
}
