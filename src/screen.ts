import type { Field } from './catalogue.js';
import type { ListedConnection, ListedProvider } from './handler.js';

export type { ListedConnection, ListedProvider } from './handler.js';
export type Refused = { error: string; field?: string };
export type Words = Readonly<Record<string, string>>;
const OWN = ['connected', 'error', 'provider', 'field'] as const;
type Landing = Partial<Record<typeof OWN[number], string>>;
const isText = (value: unknown) => typeof value === 'string';

/** @internal */
export async function ask<T>(url: string, init: RequestInit, fetch: typeof globalThis.fetch, done: (body: unknown, status: number) => boolean): Promise<T | Refused> {
  let answer: Response;
  try { answer = await fetch(url, { ...init, redirect: 'manual' }); } catch { return { error: 'network_failed' }; }
  const body: unknown = answer.status === 204 ? null : await answer.json().catch(() => undefined);
  if (answer.ok) return done(body, answer.status) ? body as T : { error: 'answer_invalid' };
  const { error, field } = (answer.status >= 400 ? body ?? {} : {}) as Record<string, unknown>;
  return isText(error) ? { error, ...isText(field) && { field } } : { error: 'answer_invalid' };
}

/** @internal */
export const root = (base: string) => base.replace(/\/+$/u, '');
export const connectPath = (base: string, provider: Pick<ListedProvider, 'id'>, reconnect?: string) =>
  `${root(base)}/connect/${encodeURIComponent(provider.id)}${reconnect === undefined ? '' : `?reconnect=${encodeURIComponent(reconnect)}`}`;
export const listProviders = (base: string, fetch = globalThis.fetch) => ask<ListedProvider[]>(`${root(base)}/providers`, {}, fetch, Array.isArray);
export const listConnections = (base: string, fetch = globalThis.fetch) => ask<ListedConnection[]>(`${root(base)}/connections`, {}, fetch, Array.isArray);

export function connectKey(base: string, provider: ListedProvider, data: Readonly<Record<string, string>>, fetch = globalThis.fetch) {
  const part = (secret: boolean) => Object.fromEntries(provider.fields.filter(field => (field.secret === true) === secret && Object.hasOwn(data, field.name))
    .map(({ name }) => [name, data[name]]));
  return ask<{ connection: string; account: ListedConnection['account']; unverified?: true }>(connectPath(base, provider),
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ secret: part(true), values: part(false) }) }, fetch,
    body => isText((body as { connection?: unknown } | null | undefined)?.connection));
}

export async function disconnect(base: string, id: string, fetch = globalThis.fetch): Promise<{ gone: true } | Refused> {
  return await ask<null>(`${root(base)}/connections/${encodeURIComponent(id)}`, { method: 'DELETE' }, fetch, (_, status) => status === 204) ?? { gone: true };
}

export function readLanding(href: string | URL): (Landing & { url: string }) | null {
  const url = new URL(href);
  const { searchParams } = url;
  if (!searchParams.has('provider') || searchParams.has('connected') === searchParams.has('error')) return null;
  const landing: Landing = Object.fromEntries(OWN.filter(name => searchParams.has(name)).map(name => [name, searchParams.get(name)]));
  url.search = url.search.slice(1).split('&').filter(pair => !OWN.some(name => new URLSearchParams(pair).has(name))).join('&');
  return { ...landing, url: url.href };
}

export function controlOf({ name, secret, choices, default: given, optional }: Field) {
  const required = secret === true || (optional !== true && given === undefined);
  if (choices && !secret) return { name, type: 'select' as const, required, options: given === undefined ? ['', ...choices] : choices, ...given !== undefined && { selected: given } };
  return { name, type: secret ? 'password' as const : 'text' as const, required, ...!secret && given !== undefined && { placeholder: given } };
}

const AGAIN = 'Something went wrong. Reload the page and try again.';
const LATER = '{provider} didn’t answer as expected. Try again later.';
export const WORDS: Readonly<Record<string, string>> = {
  connected: '{provider} is connected.',
  saved: '{provider} key saved. The provider has not verified it.',
  'label:unverified': 'Key not verified',
  connect_field_required: 'Fill in this field.',
  connect_field_invalid: 'This value isn’t one {provider} accepts.',
  value_undeclared: 'The form sent a value {provider} doesn’t take. Reload the page and try again.',
  base_value_invalid: 'This value can’t be used in {provider}’s address.',
  base_host_refused: 'This address isn’t one {provider} allows.',
  header_value_invalid: 'This value has a character {provider} can’t take, such as a line break.',
  rejected: '{provider} refused these credentials. Check them and try again.',
  'rejected.key': '{provider} refused this key or token. Check it and try again.',
  'rejected.oauth2': '{provider} refused the sign-in.',
  rate_limited: '{provider} is busy. Try again later.',
  not_found: '{provider} couldn’t find the account.',
  unavailable: LATER, request_failed: LATER, invalid_response: LATER,
  denied: '{provider} didn’t grant access.',
  state_mismatch: 'This sign-in expired or was started in another tab. Start again.',
  user_mismatch: 'You’re signed in as a different person than when you started. Start again.',
  account_mismatch: 'You signed in to a different {provider} account. Sign in to the original account to reconnect.',
  unauthenticated: 'Your session ended. Sign in again.',
  origin_refused: 'This request came from another site and was refused.',
  provider_unknown: 'This service isn’t offered here.',
  connection_unknown: 'This connection is already gone.',
  connection_changed: 'This connection changed. Refresh the list before disconnecting it.',
  network_failed: 'Couldn’t reach the server. Try again in a moment.',
  'label:loading': 'Loading…',
  'label:connect': 'Connect {provider}',
  'label:no_connections': 'Nothing is connected yet.',
  'label:disconnect': 'Disconnect {provider}',
  'label:disconnect_confirm': 'Disconnect {provider}? This app loses its access.',
  'label:disconnect_yes': 'Disconnect',
  'label:disconnect_keep': 'Keep',
  'label:disconnect_yes_named': 'Disconnect {provider}',
  'label:disconnect_keep_named': 'Keep {provider}',
  'label:needs_reauth': 'Needs reconnection',
  'label:reconnect': 'Reconnect {provider}',
  body_too_large: AGAIN, json_required: AGAIN, form_required: AGAIN, invalid_json: AGAIN, route_unknown: AGAIN, answer_invalid: AGAIN, unknown: AGAIN,
};

export function wordsFor(code: string, { provider, kind, words = {} }: { provider?: string | undefined; kind?: string | undefined; words?: Readonly<Record<string, string>> } = {}) {
  const table = { ...WORDS, ...words };
  const pick = (key: string) => (Object.hasOwn(table, key) ? table[key] : undefined);
  return (pick(`${code}.${kind ?? ''}`) ?? pick(code) ?? pick('unknown') ?? AGAIN)
    .replace(/^\{provider\}/u, () => provider ?? 'The service').replaceAll('{provider}', () => provider ?? 'the service');
}
