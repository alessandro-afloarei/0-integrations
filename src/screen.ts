import type { Field } from './catalogue.js';
import type { ListedConnection, ListedProvider } from './handler.js';

export type { ListedConnection, ListedProvider } from './handler.js';
/** A refusal, by its code: the handler's, `network_failed` when no answer came, `answer_invalid` for an answer that is not
 * the handler's (a 500 with no body, a page that is no JSON); `field`, the field a person fills that it is about. */
type Refused = { error: string; field?: string };
/** The handler's own parameters on a landing. */
const OWN = ['connected', 'error', 'provider', 'field'] as const;
/** What a landing on the app's page says: a connect's id, or an error's code, the field it names, and the entry. */
type Landing = Partial<Record<typeof OWN[number], string>>;
const isText = (value: unknown) => typeof value === 'string';

/** One request to the handler, never following a redirect: its JSON when `done` says it is the function's success (a
 * 204's is null), else its refusal; never a throw. */
async function ask<T>(url: string, init: RequestInit, fetch: typeof globalThis.fetch, done: (body: unknown, status: number) => boolean): Promise<T | Refused> {
  let answer: Response;
  try { answer = await fetch(url, { ...init, redirect: 'manual' }); } catch { return { error: 'network_failed' }; }
  const body: unknown = answer.status === 204 ? null : await answer.json().catch(() => undefined);
  if (answer.ok) return done(body, answer.status) ? body as T : { error: 'answer_invalid' };
  const { error, field } = (answer.status >= 400 ? body ?? {} : {}) as Record<string, unknown>;
  return isText(error) ? { error, ...isText(field) && { field } } : { error: 'answer_invalid' };
}

/** Where a connect posts: a key connect's JSON, and an OAuth 2 start's form, the `action` a browser submits. */
export const connectPath = (base: string, provider: Pick<ListedProvider, 'id'>) => `${base}/connect/${encodeURIComponent(provider.id)}`;

/** The providers the app offers, in its config's order. */
export const listProviders = (base: string, fetch = globalThis.fetch) => ask<ListedProvider[]>(`${base}/providers`, {}, fetch, Array.isArray);

/** The person's connections, oldest first. */
export const listConnections = (base: string, fetch = globalThis.fetch) => ask<ListedConnection[]>(`${base}/connections`, {}, fetch, Array.isArray);

/** A key or token connect from a form's values by field name: each listed field's value sent as a secret or a plain value
 * by its own mark, any other name left out. */
export function connectKey(base: string, provider: ListedProvider, data: Readonly<Record<string, string>>, fetch = globalThis.fetch) {
  const part = (secret: boolean) => Object.fromEntries(provider.fields.filter(field => (field.secret === true) === secret && Object.hasOwn(data, field.name))
    .map(({ name }) => [name, data[name]]));
  return ask<{ connection: string; account: ListedConnection['account'] }>(connectPath(base, provider),
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ secret: part(true), values: part(false) }) }, fetch,
    body => isText((body as { connection?: unknown } | null | undefined)?.connection));
}

/** Deletes a connection, revoking its grant where the entry declares a revoke. */
export async function disconnect(base: string, id: string, fetch = globalThis.fetch): Promise<{ gone: true } | Refused> {
  const done = await ask<null>(`${base}/connections/${encodeURIComponent(id)}`, { method: 'DELETE' }, fetch, (_, status) => status === 204);
  return done ?? { gone: true };
}

/** A landing's outcome, from the page's absolute URL (`location.href`), and that URL without the handler's parameters, the
 * app's own kept as they were (for `history.replaceState`); null when the URL is no landing: a landing names its entry
 * and one outcome, `connected` or `error`. */
export function readLanding(href: string | URL): (Landing & { url: string }) | null {
  const url = new URL(href);
  const { searchParams } = url;
  if (!searchParams.has('provider') || searchParams.has('connected') === searchParams.has('error')) return null;
  const landing: Landing = Object.fromEntries(OWN.filter(name => searchParams.has(name)).map(name => [name, searchParams.get(name)]));
  url.search = url.search.slice(1).split('&').filter(pair => !OWN.some(name => new URLSearchParams(pair).has(name))).join('&');
  return { ...landing, url: url.href };
}

/** What an input needs from a listed field: a secret's password, a choice's select with its options, else text; required
 * unless a blank may be sent (a secret never: a blank one is refused); what a blank takes, as a select's chosen value or a
 * text field's placeholder. A choice with no default opens on an empty first option, the blank, so a required one is
 * chosen by the person, never sent as its first. */
export function controlOf({ name, secret, choices, default: given, optional }: Field) {
  const required = secret === true || (optional !== true && given === undefined);
  if (choices && !secret) return { name, type: 'select' as const, required, options: given === undefined ? ['', ...choices] : choices, ...given !== undefined && { selected: given } };
  return { name, type: secret ? 'password' as const : 'text' as const, required, ...!secret && given !== undefined && { placeholder: given } };
}

const AGAIN = 'Something went wrong. Reload the page and try again.';
const LATER = '{provider} didn’t answer as expected. Try again later.';
/** The words a person reads, by code; `<code>.<kind>` for one sign-in kind's own; `unknown` for a code with none; `label:…`
 * for a screen's own lines. */
export const WORDS: Readonly<Record<string, string>> = {
  connected: '{provider} is connected.',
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
  unauthenticated: 'Your session ended. Sign in again.',
  origin_refused: 'This request came from another site and was refused.',
  provider_unknown: 'This service isn’t offered here.',
  connection_unknown: 'This connection is already gone.',
  network_failed: 'Couldn’t reach the server. Try again in a moment.',
  // A screen's own lines, keyed apart from every code.
  'label:loading': 'Loading…',
  'label:connect': 'Connect {provider}',
  'label:no_connections': 'Nothing is connected yet.',
  'label:disconnect': 'Disconnect {provider}',
  'label:disconnect_confirm': 'Disconnect {provider}? This app loses its access.',
  'label:disconnect_yes': 'Disconnect',
  'label:disconnect_keep': 'Keep',
  // A confirmation's buttons as a screen reader names them, so two rows' confirmations tell apart.
  'label:disconnect_yes_named': 'Disconnect {provider}',
  'label:disconnect_keep_named': 'Keep {provider}',
  // The screen's own mistakes, never the person's.
  body_too_large: AGAIN, json_required: AGAIN, form_required: AGAIN, invalid_json: AGAIN, route_unknown: AGAIN, answer_invalid: AGAIN,
  unknown: AGAIN,
};

/** A code's words, an app's own table over `WORDS`, the provider's name where a line names it as the entry spells it ("the
 * service" without one, a capital where it starts the line). */
export function wordsFor(code: string, { provider, kind, words = {} }: { provider?: string | undefined; kind?: string | undefined; words?: Readonly<Record<string, string>> } = {}) {
  const table = { ...WORDS, ...words };
  const pick = (key: string) => (Object.hasOwn(table, key) ? table[key] : undefined);
  return (pick(`${code}.${kind ?? ''}`) ?? pick(code) ?? pick('unknown') ?? AGAIN)
    .replace(/^\{provider\}/u, () => provider ?? 'The service').replaceAll('{provider}', () => provider ?? 'the service');
}
