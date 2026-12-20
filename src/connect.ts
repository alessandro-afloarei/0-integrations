import { identifyAccount, type Account } from './account.js';
export type { Account };
import type { AppKeyOption, Entered, Entry, Field, Kept, Plain, Secrets, Value, Values, ValuesOption } from './catalogue.js';
import { ProviderHttpError } from './errors.js';
import { appKeyOf, defaultFetch, filledBase, preflight } from './http.js';
import { authorizeUrl, clientIdOf, exchangeCode, pkcePair, requestToken, revokeGrant, type Grant, type OAuthClient } from './oauth.js';
import { callbackNames, checkHosts, exchangeParamsOf, hostPart, namedHosts, plainFields, plainValue, readPath } from './rules.js';

type Redirect<E extends Entry = Entry> = { kind: 'redirect'; url: string; codeVerifier?: string; values: Plain<E> };
type Form = { kind: 'form'; fields: readonly Field[] };
export type ConnectStart = Redirect | Form;
type ByKind<E extends Entry, OAuth, Key> = [E['auth'][0]['kind']] extends ['oauth2'] ? OAuth
  : [E['auth'][0]['kind']] extends ['key' | 'token'] ? Key : OAuth | Key;
export type Connected<E extends Entry = Entry> = E extends Entry ? {
  secret: ByKind<E, Grant, Secrets<E>>;
  values: Kept<E>;
  account: E['identify'] extends { id: Value } ? Account : Account | null;
  unverified?: true;
} : never;
type ValuesIn<E extends Entry> = E extends Entry ? ValuesOption<Entered<E>> : never;
type OAuthStart<E extends Entry = Entry> = { clientId: string; redirectUri: string; state: string } & ValuesIn<E>;
type OAuthFinish<E extends Entry = Entry> = { client: OAuthClient<E>; code: string; redirectUri: string; codeVerifier?: string | undefined;
  fetch?: typeof fetch; onRevokeFailed: (error: unknown) => void } & ValuesIn<E>
  & ([Extract<NonNullable<E['save']>[keyof NonNullable<E['save']>], `callback.${string}`>] extends [never] ? { callback?: URLSearchParams } : { callback: URLSearchParams });
type FormFinish<E extends Entry = Entry> = E extends Entry ? E['auth'][0]['kind'] extends 'oauth2' ? never
  : { secret: Secrets<E>; fetch?: typeof fetch } & ValuesIn<E> : never;

function read(field: Field, source: Values): readonly [string, string] {
  const given: unknown = Object.hasOwn(source, field.name) ? source[field.name] : undefined;
  if (given !== undefined && typeof given !== 'string') throw new TypeError(`connect_field_invalid: ${field.name}`);
  const value = given !== undefined && given.trim() !== '' ? given : field.secret ? undefined : field.optional ? '' : field.default;
  if (value === undefined) throw new TypeError(`connect_field_required: ${field.name}`);
  if (field.choices !== undefined && !field.choices.includes(value)) throw new TypeError(`connect_field_invalid: ${field.name}`);
  return [field.name, value];
}

const plainOf = (entry: Entry, given: Values): Record<string, string> => Object.fromEntries(plainFields(entry).map(field => read(field, given)));

export function startConnect<const E extends Entry>(entry: E, ...options: ByKind<E, [options: OAuthStart<E>], []>):
  Promise<E extends Entry ? ByKind<E, Redirect<E>, Form> : never>;
export async function startConnect(entry: Entry, options?: OAuthStart): Promise<ConnectStart> {
  const given = options?.values ?? {};
  checkHosts(entry, given);
  const [auth] = entry.auth;
  if (auth.kind !== 'oauth2') return { kind: 'form', fields: entry.fields ?? [] };
  if (!options) throw new TypeError('oauth_options_required');
  const { redirectUri, state } = options;
  const values = plainOf(entry, given);
  preflight(entry, values);
  const clientId = clientIdOf(entry, options.clientId);
  preflight(entry, values, clientId);
  const pkce = auth.pkce === false ? undefined : await pkcePair();
  const url = authorizeUrl(entry, { clientId, redirectUri, state, values, scopes: entry.scopes?.default ?? [], ...(pkce ? { codeChallenge: pkce.challenge } : {}) });
  return { kind: 'redirect', url: url.toString(), ...(pkce ? { codeVerifier: pkce.verifier } : {}), values };
}

export function finishConnect<const E extends Entry>(entry: E, input: ByKind<E, OAuthFinish<E>, FormFinish<E>> & AppKeyOption<E>): Promise<Connected<E>>;
export async function finishConnect(entry: Entry, input: (Omit<OAuthFinish, 'client'> & { client: { clientId: string } } | FormFinish) & { appKey?: string }): Promise<Connected> {
  const { values: given = {}, fetch: own } = input;
  checkHosts(entry, given);
  const [auth] = entry.auth;
  const fetch = own ?? defaultFetch(entry);
  if (auth.kind !== 'oauth2') {
    const [first, ...rest] = (entry.fields ?? []).filter(field => field.secret);
    if (first === undefined) throw new TypeError(`connect_secret_field_missing: ${entry.id}`);
    const values = plainOf(entry, given);
    preflight(entry, values);
    const appKey = appKeyOf(entry, input);
    const secrets: Values = 'secret' in input ? input.secret : {};
    const credential = read(first, secrets);
    const secret = Object.fromEntries([credential, ...rest.map(field => read(field, secrets))]);
    if (auth.kind === 'key') return { secret, ...await identifyAccount(entry, { fetch, token: credential[1], values, appKey }) };
    const { token, extras } = await requestToken(entry, { secret, values, fetch, appKey });
    return { secret, ...await identifyAccount(entry, { fetch, token, values, tokenAnswer: extras, appKey }) };
  }
  if (!('code' in input)) throw new TypeError('oauth_options_required');
  const { client: app, redirectUri, onRevokeFailed } = input;
  if (typeof redirectUri !== 'string' || !redirectUri.trim()) throw new TypeError(`redirect_uri_required: ${entry.id}`);
  const callback = new URLSearchParams(input.callback);
  const values = plainOf(entry, given);
  preflight(entry, values);
  const carried = Object.fromEntries(callbackNames(entry).map(name => {
    const [value = '', ...more] = callback.getAll(name);
    if (more.length > 0 || value.trim() === '') throw new ProviderHttpError('invalid_response', null, 'missing_fields');
    return [name, value];
  }));
  if (Object.keys(carried).length > 0) filledBase(entry, { ...values, ...carried });
  const clientId = clientIdOf(entry, app.clientId);
  preflight(entry, values, clientId);
  exchangeParamsOf(entry);
  const appKey = appKeyOf(entry, input);
  const { codeVerifier } = input;
  if (auth.pkce !== false && !codeVerifier?.trim()) throw new TypeError('code_verifier_required');
  const { code } = input;
  const client = (auth.clientAuth === 'none' ? { clientId } : { clientId, clientSecret: (app as Partial<OAuthClient>).clientSecret }) as OAuthClient;
  const { grant, extras } = await exchangeCode(entry, client, { code, codeVerifier, redirectUri, values, fetch, ...(appKey === undefined ? {} : { appKey }) });
  const named = Object.fromEntries(Object.entries(namedHosts(entry)).map(([name, path]) => [name, readPath({ tokenAnswer: extras }, path)]));
  try {
    if (Object.keys(named).some(name => plainValue(named, name) === undefined)) throw new ProviderHttpError('invalid_response', 200, 'missing_fields');
    filledBase(entry, { ...values, ...named }, hostPart(entry.http.baseUrl) ?? '');
    const granted = typeof extras.scope === 'string' ? new Set(extras.scope.split(auth.scopeSeparator ?? ' ')) : undefined;
    if (entry.scopes?.requireGranted && granted && !entry.scopes.default.every(scope => granted.has(scope))) throw new ProviderHttpError('rejected', null, 'scope_missing');
    return { secret: grant, ...await identifyAccount(entry, { fetch, token: grant.accessToken, values: { ...values, ...named, ...carried }, tokenAnswer: extras, clientId, appKey }) };
  } catch (error) {
    if (auth.reusesGrant) throw error;
    try { await revokeGrant(entry, { ...grant, client, values: { ...values, ...named, ...carried }, fetch, appKey }); } catch (revokeError) { onRevokeFailed(revokeError); }
    throw error;
  }
}
