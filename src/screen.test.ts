import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { signInWith, type Field } from './catalogue.js';
import { catalogueEntries } from './kit.test-support.js';
import { connectKey, connectPath, controlOf, disconnect, listConnections, listProviders, readLanding, WORDS, wordsFor, type ListedProvider } from './screen.js';

const BASE = '/api/integrations';
/** A fetch that answers once as given (a status and a body, or a whole answer), or throws for `'down'`, keeping what
 * it was asked. */
function stub(status: number | 'down' | (() => Response), body?: unknown) {
  const asked: { url: string; init: RequestInit }[] = [];
  const fetch: typeof globalThis.fetch = (url, init = {}) => {
    asked.push({ url: url as string, init }); // the screen sends a URL's text
    if (status === 'down') return Promise.reject(new TypeError('Failed to fetch'));
    if (typeof status === 'function') return Promise.resolve(status());
    return Promise.resolve(new Response(body === undefined ? null : typeof body === 'string' ? body : JSON.stringify(body), { status }));
  };
  return { fetch, asked };
}
const provider = (fields: readonly Field[], id = 'kit'): ListedProvider => ({ id, name: 'Kit', categories: [], kind: 'key', fields });

/** Every way the handler, or no handler, can answer a request that is refused: each to what the screen answers. */
const REFUSALS: [string, Parameters<typeof stub>[0], unknown, unknown][] = [
  ['a field named', 400, { error: 'connect_field_required', field: 'apiKey' }, { error: 'connect_field_required', field: 'apiKey' }],
  ['a code alone', 400, { error: 'base_value_invalid' }, { error: 'base_value_invalid' }],
  ['the key refused', 401, { error: 'rejected' }, { error: 'rejected' }],
  ['no session', 401, { error: 'unauthenticated' }, { error: 'unauthenticated' }],
  ['another origin', 403, { error: 'origin_refused' }, { error: 'origin_refused' }],
  ['not found', 404, { error: 'not_found' }, { error: 'not_found' }],
  ['busy', 429, { error: 'rate_limited' }, { error: 'rate_limited' }],
  ['the provider down', 502, { error: 'unavailable' }, { error: 'unavailable' }],
  ['more than a code and a field', 400, { error: 'connect_field_invalid', field: 'region', detail: 'kit-secret' }, { error: 'connect_field_invalid', field: 'region' }],
  ['a field that is no text', 400, { error: 'connect_field_invalid', field: 7 }, { error: 'connect_field_invalid' }],
  ['an answer that is no JSON', 502, '<html>Bad gateway</html>', { error: 'answer_invalid' }],
  ['a success that is no JSON', 200, '<html>Sign in</html>', { error: 'answer_invalid' }],
  ['a 500 with no body', 500, undefined, { error: 'answer_invalid' }],
  ['JSON with no code', 500, { message: 'kit' }, { error: 'answer_invalid' }],
  ['a network failure', 'down', undefined, { error: 'network_failed' }],
  // A redirect is never followed, so a body holding a secret is never sent on: a browser's opaque redirect (status 0, no
  // body) and a server's own alike, whatever its body says.
  ['a browser\'s opaque redirect', () => Response.error(), undefined, { error: 'answer_invalid' }],
  ['a 307', () => new Response(JSON.stringify({ error: 'rejected' }), { status: 307, headers: { location: 'https://evil.test/' } }), undefined, { error: 'answer_invalid' }],
  ['a 308', () => new Response(null, { status: 308, headers: { location: '/login' } }), undefined, { error: 'answer_invalid' }],
];
/** A 2xx that is no success of the function's own shape: answered as no answer of the handler's. */
const NOT_SUCCESSES: [string, unknown][] = [['null', null], ['a string', '"ok"'], ['true', true], ['a number', 1], ['no body', undefined],
  ['an object with a code', { error: 'denied' }]];
const invalid = { error: 'answer_invalid' };

describe.each([['listProviders', listProviders, 'providers'], ['listConnections', listConnections, 'connections']] as const)('%s', (_name, list, path) => {
  test('reads the list by GET', async () => {
    const { fetch, asked } = stub(200, [{ id: 'kit' }]);
    expect(await list(BASE, fetch)).toEqual([{ id: 'kit' }]);
    expect(asked).toEqual([{ url: `${BASE}/${path}`, init: { redirect: 'manual' } }]);
  });
  test.each(REFUSALS)('answers %s as its refusal, never a throw', async (_case, status, body, expected) => {
    expect(await list(BASE, stub(status, body).fetch)).toEqual(expected);
  });
  test.each([...NOT_SUCCESSES, ['an object where a list is due', { user: null }]])('answers a 200 of %s as no list', async (_case, body) => {
    expect(await list(BASE, stub(200, body).fetch)).toEqual(invalid);
  });
});

describe('connectKey', () => {
  const secret: Field = { name: 'apiKey', title: 'API key', secret: true };
  const host: Field = { name: 'host', title: 'Host', default: 'kit.test' };
  const region: Field = { name: 'region', title: 'Region', choices: ['eu', 'us'] };
  const note: Field = { name: 'note', title: 'Note', optional: true };
  const sent = async (fields: readonly Field[], data: Record<string, string>) => {
    const { fetch, asked } = stub(201, { connection: 'c1', account: null });
    expect(await connectKey(BASE, provider(fields), data, fetch)).toEqual({ connection: 'c1', account: null });
    const [{ url, init } = { url: '', init: {} }] = asked;
    return { url, method: init.method, type: new Headers(init.headers).get('content-type'), body: JSON.parse(init.body as string) as unknown };
  };
  test.each<[string, Field[], Record<string, string>, unknown]>([
    ['only a secret', [secret], { apiKey: 'k' }, { secret: { apiKey: 'k' }, values: {} }],
    ['only plain fields', [host, region], { host: 'h.test', region: 'us' }, { secret: {}, values: { host: 'h.test', region: 'us' } }],
    ['both', [secret, host], { apiKey: 'k', host: 'h.test' }, { secret: { apiKey: 'k' }, values: { host: 'h.test' } }],
    ['an optional field left empty', [secret, note], { apiKey: 'k', note: '' }, { secret: { apiKey: 'k' }, values: { note: '' } }],
    ['a choice', [region], { region: 'eu' }, { secret: {}, values: { region: 'eu' } }],
    ['a name no field lists, and a field not given', [secret, host], { apiKey: 'k', other: 'x' }, { secret: { apiKey: 'k' }, values: {} }],
  ])('posts %s as JSON, each field by its own mark', async (_case, fields, data, body) => {
    expect(await sent(fields, data)).toEqual({ url: `${BASE}/connect/kit`, method: 'POST', type: 'application/json', body });
  });
  test.each(REFUSALS)('answers %s as its refusal, never a throw', async (_case, status, body, expected) => {
    expect(await connectKey(BASE, provider([secret]), { apiKey: 'k' }, stub(status, body).fetch)).toEqual(expected);
  });
  test.each([...NOT_SUCCESSES, ['an object of another shape', { ok: true }], ['a connection that is no text', { connection: 7, account: null }],
    ['a list where an object is due', [{ connection: 'c1', account: null }]]])('answers a 201 of %s as no connect', async (_case, body) => {
    expect(await connectKey(BASE, provider([secret]), { apiKey: 'k' }, stub(201, body).fetch)).toEqual(invalid);
  });
  test('never follows a redirect', async () => {
    const { fetch, asked } = stub(201, { connection: 'c1', account: null });
    await connectKey(BASE, provider([secret]), { apiKey: 'k' }, fetch);
    expect(asked.map(({ init }) => init.redirect)).toEqual(['manual']);
  });
  test("posts to the entry's own path, its id encoded", () => {
    expect(connectPath('https://app.test/x', provider([], 'a/b c'))).toBe('https://app.test/x/connect/a%2Fb%20c');
  });
});

describe('disconnect', () => {
  test('answers a 204 as gone, by DELETE on the connection', async () => {
    const { fetch, asked } = stub(204);
    expect(await disconnect(BASE, 'c 1', fetch)).toEqual({ gone: true });
    expect(asked).toEqual([{ url: `${BASE}/connections/c%201`, init: { method: 'DELETE', redirect: 'manual' } }]);
  });
  test.each([...NOT_SUCCESSES, ['an object', { redirect: '/login' }], ['an empty object', {}], ['a list', []]])('answers a 200 of %s as not gone', async (_case, body) => {
    expect(await disconnect(BASE, 'c1', stub(200, body).fetch)).toEqual(invalid);
  });
  test.each([...REFUSALS, ['a connection already gone', 404, { error: 'connection_unknown' }, { error: 'connection_unknown' }]] as const)(
    'answers %s as its refusal, never a throw', async (_case, status, body, expected) => {
      expect(await disconnect(BASE, 'c1', stub(status, body).fetch)).toEqual(expected);
    });
});

describe('readLanding', () => {
  const page = 'https://app.test/settings';
  test.each([
    ['a connect', `${page}?connected=c1&provider=kit`, { connected: 'c1', provider: 'kit' }, page],
    ['an error', `${page}?error=denied&provider=kit`, { error: 'denied', provider: 'kit' }, page],
    ['an error naming its field', `${page}?error=connect_field_invalid&provider=kit&field=region`,
      { error: 'connect_field_invalid', provider: 'kit', field: 'region' }, page],
    ['the app\'s own query, kept in order as written', `${page}?tab=a&x=b%20c&connected=c1&flag&provider=kit&z=1+2`,
      { connected: 'c1', provider: 'kit' }, `${page}?tab=a&x=b%20c&flag&z=1+2`],
    ['a fragment', `${page}?a=1&error=denied&provider=kit#top`, { error: 'denied', provider: 'kit' }, `${page}?a=1#top`],
    ['a parameter repeated, the first read and every one removed', `${page}?error=denied&error=x&provider=kit&provider=y`,
      { error: 'denied', provider: 'kit' }, page],
    ['a name encoded', `${page}?%63onnected=c1&provider=kit`, { connected: 'c1', provider: 'kit' }, page],
  ])('reads %s, and the URL without the handler\'s parameters', (_case, href, landing, url) => {
    expect(readLanding(href)).toEqual({ ...landing, url });
    expect(readLanding(new URL(href))).toEqual({ ...landing, url });
  });
  // A landing names its entry and one outcome: an app's own `?error=` on its page is the app's, and left as it is.
  test.each([page, `${page}?tab=a`, `${page}?provider=kit&field=region`, `${page}#connected=c1`, `${page}?error=session_expired`,
    `${page}?connected=c1`, `${page}?connected=c1&error=denied&provider=kit`])('%s is no landing', href => {
    expect(readLanding(href)).toBeNull();
  });
});

describe('controlOf', async () => {
  const region = { name: 'region', title: 'Region', choices: ['eu', 'us'] } as const;
  test.each<[string, Field, unknown]>([
    ['a secret', { name: 'apiKey', title: 'API key', secret: true }, { name: 'apiKey', type: 'password', required: true }],
    ['a plain field', { name: 'subdomain', title: 'Subdomain' }, { name: 'subdomain', type: 'text', required: true }],
    ['an optional field', { name: 'note', title: 'Note', optional: true }, { name: 'note', type: 'text', required: false }],
    ['a field with a default', { name: 'host', title: 'Host', default: 'api.kit.test' }, { name: 'host', type: 'text', required: false, placeholder: 'api.kit.test' }],
    // No default: an empty first option, so a required choice is chosen, never sent as the first.
    ['a choice', region, { name: 'region', type: 'select', required: true, options: ['', 'eu', 'us'] }],
    ['an optional choice', { ...region, optional: true }, { name: 'region', type: 'select', required: false, options: ['', 'eu', 'us'] }],
    ['a choice with a default', { ...region, default: 'us' }, { name: 'region', type: 'select', required: false, options: ['eu', 'us'], selected: 'us' }],
  ])('draws %s', (_case, field, control) => {
    expect(controlOf(field)).toEqual(control);
  });

  // Every field of every sign-in in the catalogue, grouped by which of its marks it carries: one case for each kind.
  const fields = (await catalogueEntries()).flatMap(([, entry]) => entry.auth.flatMap(({ kind }) => signInWith(entry, kind).fields ?? []));
  const marks = (field: Field) => (['secret', 'choices', 'default', 'optional'] as const).filter(mark => field[mark] !== undefined).join('+') || 'plain';
  const kinds = [...new Map(fields.map(field => [marks(field), field]))];
  test('the catalogue has fields of several kinds', () => {
    expect([kinds.length > 3, kinds.map(([kind]) => kind)]).toEqual([true, expect.arrayContaining(['secret', 'plain', 'choices', 'default'])]);
  });
  // Every kind the catalogue has, by the same rule: a consistency check over the cases above.
  test.each(kinds)('draws a field marked %s', (_kind, field) => {
    const required = field.secret === true || (field.optional === undefined && field.default === undefined);
    const expected = field.secret ? { type: 'password' }
      : field.choices ? { type: 'select', options: field.default === undefined ? ['', ...field.choices] : field.choices, selected: field.default }
      : { type: 'text', placeholder: field.default };
    expect(controlOf(field)).toEqual({ name: field.name, required, ...expected });
  });
});

describe('wordsFor', () => {
  // Every code the handler answers or lands on a route a person's page reaches, read from its source: what it answers,
  // what it lands, the refusals of a person's input and the provider's codes. The webhook route answers a provider, and
  // the operation codes come only from the app's own call route.
  const source = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8');
  const handler = source('./handler.ts');
  const quoted = (text = '') => [...text.matchAll(/'([a-z_]+)'/gu)].map(([, code = '']) => code);
  const answered = [...handler.matchAll(/error: '([a-z_]+)'|'error', '([a-z_]+)'/gu)].map(([, a, b]) => a ?? b ?? '');
  const refusals = quoted(/const REFUSALS = new Set\(\[([^\]]*)\]/u.exec(handler)?.[1]);
  const provider = quoted(/type ProviderErrorCode = ([^;]*);/u.exec(source('./errors.ts'))?.[1]);
  const notAPerson = ['webhook_unknown', 'delivery_in_progress', 'param_missing', 'param_invalid', 'param_group_missing'];
  const codes = [...new Set([...answered, ...refusals, ...provider, 'network_failed', 'answer_invalid'])].filter(code => !notAPerson.includes(code));

  test('the codes are read from the source', () => {
    expect([answered.length > 10, refusals.length, provider.length]).toEqual([true, 9, 6]);
    expect(codes).toEqual(expect.arrayContaining(['state_mismatch', 'denied', 'connection_unknown', 'connect_field_required', 'rejected']));
  });
  test.each(codes)('%s has its own words', code => { expect(Object.hasOwn(WORDS, code)).toBe(true); });
  test('every line of the table is for one of those codes, one kind of sign-in, a connect, or a code with none', () => {
    const kinds = ['key', 'oauth2', 'token'];
    expect(Object.keys(WORDS).filter(key => ![...codes, 'connected', 'unknown', ...LABELS].includes(key)
      && !(kinds.includes(key.split('.')[1] ?? '') && codes.includes(key.split('.')[0] ?? '')))).toEqual([]);
  });
  // The lines a screen draws of its own, keyed apart from every code: no code holds a colon.
  const LABELS = ['label:loading', 'label:connect', 'label:no_connections', 'label:disconnect', 'label:disconnect_confirm', 'label:disconnect_yes', 'label:disconnect_keep'];
  test('a screen\'s own labels are in the one table, keyed apart from the codes, and an app\'s table replaces them', () => {
    expect([LABELS.filter(label => !Object.hasOwn(WORDS, label)), codes.filter(code => code.includes(':'))]).toEqual([[], []]);
    expect([wordsFor('label:connect', { provider: 'Kit' }), wordsFor('label:disconnect_confirm', { provider: 'Kit' }), wordsFor('label:no_connections'),
      wordsFor('label:connect', { provider: 'Kit', kind: 'oauth2', words: { 'label:connect.oauth2': 'Mit {provider} anmelden' } })])
      .toEqual(['Connect Kit', 'Disconnect Kit? This app loses its access.', 'Nothing is connected yet.', 'Mit Kit anmelden']);
  });
  test("fills in the provider's name, the service without one, its first letter a capital only where it starts the line", () => {
    expect([wordsFor('rate_limited', { provider: 'Kit' }), wordsFor('rate_limited'), wordsFor('connect_field_invalid'), wordsFor('denied', { provider: 'K$&t' })])
      .toEqual(['Kit is busy. Try again later.', 'The service is busy. Try again later.', 'This value isn’t one the service accepts.', 'K$&t didn’t grant access.']);
  });
  test('a provider\'s name is never re-spelled: every line that names one holds it as the catalogue spells it', async () => {
    const names = (await catalogueEntries()).map(([, entry]) => entry.name);
    const naming = Object.keys(WORDS).filter(key => WORDS[key]?.includes('{provider}'));
    const respelled = names.flatMap(name => naming.map(key => [key.split('.')[0] ?? '', key.split('.')[1]] as const)
      .filter(([code, kind]) => !wordsFor(code, { provider: name, kind }).includes(name)).map(([code]) => `${name}: ${code}`));
    expect([names.length, naming.length > 10, respelled]).toEqual([362, true, []]);
  });
  test('the words say what happened, and tell a person only what is right for every case', () => {
    expect(['base_value_invalid', 'user_mismatch', 'denied', 'network_failed'].map(code => wordsFor(code, { provider: 'Kit' }))).toEqual([
      'This value can’t be used in Kit’s address.', 'You’re signed in as a different person than when you started. Start again.',
      'Kit didn’t grant access.', 'Couldn’t reach the server. Try again in a moment.']);
  });
  test('a refusal of credentials has a line that fits every sign-in kind of the catalogue, and one that names none', async () => {
    const kinds = [...new Set((await catalogueEntries()).flatMap(([, entry]) => entry.auth.map(({ kind }) => kind)))].sort();
    expect([undefined, ...kinds].map(kind => [kind, wordsFor('rejected', { provider: 'Kit', kind })])).toEqual([
      [undefined, 'Kit refused these credentials. Check them and try again.'],
      ['key', 'Kit refused this key or token. Check it and try again.'],
      ['oauth2', 'Kit refused the sign-in.'],
      ['token', 'Kit refused these credentials. Check them and try again.']]);
  });
  test("an app's own table over the library's, its lines as written", () => {
    const words = { denied: '{provider}: abgebrochen.', unknown: 'Fehler.', rate_limited: 'bitte warten, {provider} ist beschäftigt.' };
    expect([wordsFor('denied', { provider: 'Kit', words }), wordsFor('rejected', { words }), wordsFor('kit_new_code', { words }), wordsFor('rate_limited', { provider: 'kit', words })])
      .toEqual(['Kit: abgebrochen.', 'The service refused these credentials. Check them and try again.', 'Fehler.', 'bitte warten, kit ist beschäftigt.']);
  });
  test.each(['kit_new_code', 'constructor', '__proto__', ''])('%j answers the generic line, never the code', code => {
    expect(wordsFor(code)).toBe('Something went wrong. Reload the page and try again.');
  });
});
