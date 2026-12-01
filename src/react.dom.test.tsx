// @vitest-environment happy-dom
import { act, StrictMode, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from 'vitest';
import { Connect, ConnectionList, ProviderForm } from './react.js';
import { wordsFor, type ListedConnection, type ListedProvider } from './screen.js';

// What a person does on the screen and what they then see, in a DOM: happy-dom, with React's own root and `act`. The
// browser behaviours happy-dom does not follow are checked by markup or left to a real browser (see the docs).

/** What the tests read of the page, typed here as they use it: the package is typed without the DOM library, and
 * happy-dom's own declarations need a newer Node's types than the package's. */
type El = { id: string; textContent: string | null; innerHTML: string; value: string; disabled: boolean; getAttribute(name: string): string | null;
  hasAttribute(name: string): boolean; closest(selector: string): El | null; querySelector(selector: string): El | null;
  querySelectorAll(selector: string): Iterable<El>; appendChild(child: El): void; remove(): void; click(): void; dispatchEvent(event: object): boolean };
type Submit = { defaultPrevented: boolean; preventDefault(): void };
const page = globalThis as unknown as { document: { body: El; activeElement: El | null; createElement(tag: string): El };
  history: { replaceState(state: unknown, unused: string, url: string): void }; location: { href: string; search: string; hash: string };
  KeyboardEvent: new (type: string, init: { key: string; bubbles: boolean }) => object; FormData: new (form: El) => { entries(): Iterable<[string, unknown]> };
  addEventListener(type: 'submit', listener: (event: Submit) => void): void; removeEventListener(type: 'submit', listener: (event: Submit) => void): void;
  IS_REACT_ACT_ENVIRONMENT: boolean };
const { document, history, location } = page;
page.IS_REACT_ACT_ENVIRONMENT = true;

const BASE = '/api/integrations';
const key: ListedProvider = { id: 'kit', name: 'Kit', categories: ['crm'], kind: 'key',
  fields: [{ name: 'subdomain', title: 'Subdomain' }, { name: 'apiKey', title: 'API key', secret: true }] };
const oauth: ListedProvider = { id: 'shop', name: 'Shop', categories: ['ecommerce'], kind: 'oauth2', help: 'Shop asks for your orders.',
  fields: [{ name: 'shop', title: 'Shop' }, { name: 'region', title: 'Region', choices: ['us', 'eu'], default: 'eu' }] };
const acme: ListedConnection = { id: 'c1', provider: 'kit', kind: 'key', account: { id: 'a1', name: 'Acme' } };
const beta: ListedConnection = { id: 'c2', provider: 'kit', kind: 'key', account: { id: 'a2', name: 'Beta' } };

/** Runs a step (a render, a press, an answer) inside `act`, which returns once all it set off has reached the screen:
 * the fetch, its body, the state it sets and React's render, each a microtask that `act` flushes once given a promise. */
const settle = (step: () => void) => act(() => { step(); return Promise.resolve(); });

/** The handler as a stub fetch: each request waits until the test answers it, as the handler does (a status and its JSON
 * body), or rejects it as a network failure; so a request can be slow, refused, failed, or answered out of order. */
type Asked = { method: string; path: string; body?: unknown };
type Waiting = Asked & { answer(status: number, body?: unknown): Promise<void>; fail(): Promise<void> };
let asked: Asked[];
let waiting: Waiting[];
const fetch = (url: string, init: { method?: string; body?: string } = {}) => new Promise<Response>((resolve, reject) => {
  const request: Asked = { method: init.method ?? 'GET', path: url.slice(BASE.length), ...init.body !== undefined && { body: JSON.parse(init.body) as unknown } };
  asked.push(request);
  waiting.push({ ...request,
    answer: (status, body) => settle(() => { resolve(new Response(body === undefined ? null : JSON.stringify(body), { status })); }),
    fail: () => settle(() => { reject(new TypeError('Failed to fetch')); }) });
});
/** The request waiting at `method path`, the newest first when `newest`, taken off the queue. */
function take(method: string, path: string, { newest = false } = {}): Waiting {
  const matching = waiting.filter(request => request.method === method && request.path === path);
  const found = newest ? matching.at(-1) : matching[0];
  if (found === undefined) throw new Error(`nothing waits at ${method} ${path}`);
  waiting.splice(waiting.indexOf(found), 1);
  return found;
}
/** Answers every list read waiting, as the handler would with these lists. */
async function answerLists(providers: readonly ListedProvider[], connections: readonly ListedConnection[]) {
  for (const request of waiting.filter(({ method, path }) => method === 'GET' && (path === '/providers' || path === '/connections'))) {
    waiting.splice(waiting.indexOf(request), 1);
    await request.answer(200, request.path === '/providers' ? providers : connections);
  }
}
const sent = (method: string) => asked.filter(request => request.method === method);

let container: El;
let root: Root;
let errors: MockInstance;
async function render(node: ReactNode) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await settle(() => { root.render(node); });
}
/** The whole screen, its lists read. */
async function mount(connections: readonly ListedConnection[] = [], providers: readonly ListedProvider[] = [key, oauth]) {
  await render(<Connect base={BASE} />);
  await answerLists(providers, connections);
}

function find(selector: string, within: El = container): El {
  const found = within.querySelector(selector);
  if (found === null) throw new Error(`no ${selector}`);
  return found;
}
const all = (selector: string) => [...container.querySelectorAll(selector)];
const text = (element: El) => element.textContent ?? '';
const formOf = (provider: ListedProvider) => find(`[data-slot="provider-form"][data-provider="${provider.id}"]`);
const field = (provider: ListedProvider, name: string) => find(`[name="${name}"]`, formOf(provider));
const submitOf = (provider: ListedProvider) => find('button[type="submit"]', formOf(provider));
const buttonNamed = (name: string) => {
  const found = all('button').find(button => button.getAttribute('aria-label') === name || text(button).trim() === name);
  if (found === undefined) throw new Error(`no button named ${name}`);
  return found;
};
const press = (button: El) => settle(() => { button.click(); });
const focused = () => document.activeElement;
/** The rows' names, as the list shows them. */
const rowNames = () => all('[data-slot="connection"]').map(row => text(row).split('Disconnect')[0]);
/** The list's own alert line, not a row's. */
const listAlert = () => container.querySelector('[data-slot="connections"] > [role="alert"]');
const stateOf = (element: El) => element.getAttribute('data-state');

beforeEach(() => {
  asked = [];
  waiting = [];
  vi.stubGlobal('fetch', vi.fn(fetch));
  history.replaceState(null, '', '/settings');
  // A console error, React's act warnings among them, fails the test that raised it.
  errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(async () => {
  await settle(() => { root.unmount(); });
  container.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  expect(errors.mock.calls).toEqual([]);
});

/** Fills the key form, every field required, and presses Connect. */
async function typeAndConnect(subdomain = 'acme', apiKey = 'k-1') {
  field(key, 'subdomain').value = subdomain;
  field(key, 'apiKey').value = apiKey;
  await press(submitOf(key));
}

describe('the key form', () => {

  test('typing a key and pressing Connect sends it once, the key as a secret and the subdomain as a plain value', async () => {
    await mount();
    await typeAndConnect();
    expect(sent('POST')).toEqual([{ method: 'POST', path: '/connect/kit', body: { secret: { apiKey: 'k-1' }, values: { subdomain: 'acme' } } }]);
  });

  test('pressing Connect again while it is sent sends nothing more, and the fields cannot be changed until it answers', async () => {
    await mount();
    await typeAndConnect();
    await press(submitOf(key));
    expect(sent('POST')).toHaveLength(1);
    const fieldset = find('fieldset', formOf(key));
    // A disabled fieldset disables every control inside it (HTML); happy-dom does not apply it to `:disabled`, so the
    // controls are checked to be inside the disabled fieldset.
    expect(fieldset.disabled).toBe(true);
    expect([...formOf(key).querySelectorAll('input, select')].every(control => control.closest('fieldset') === fieldset)).toBe(true);
    expect([formOf(key).getAttribute('aria-busy'), stateOf(formOf(key))]).toEqual(['true', 'submitting']);
    await take('POST', '/connect/kit').answer(201, { connection: 'c1', account: acme.account });
    expect([fieldset.disabled, formOf(key).getAttribute('aria-busy')]).toEqual([false, null]);
  });

  test('a connect that succeeds says so in the status line, which takes focus, clears the key, and the new connection appears', async () => {
    await mount();
    await typeAndConnect();
    await take('POST', '/connect/kit').answer(201, { connection: 'c1', account: acme.account });
    const message = find('[data-slot="form-message"]', formOf(key));
    expect([message.getAttribute('role'), text(message)]).toEqual(['status', 'Kit is connected.']);
    expect(focused()).toBe(message);
    expect(field(key, 'apiKey').value).toBe('');
    expect(stateOf(formOf(key))).toBe('connected');
    // The lists are read again, once, and show the connection.
    expect(sent('GET').filter(({ path }) => path === '/connections')).toHaveLength(2);
    await answerLists([key, oauth], [acme]);
    expect(all('[data-slot="connection"]').map(text)).toEqual(['Kit · AcmeDisconnect Kit · Acme']);
  });

  test('a refusal naming a field marks that field, says why beside it, and moves focus to it; the values stay as typed', async () => {
    await mount();
    await typeAndConnect('bad host');
    await take('POST', '/connect/kit').answer(400, { error: 'connect_field_invalid', field: 'subdomain' });
    const subdomain = field(key, 'subdomain');
    const error = find('[data-slot="field-error"]', formOf(key));
    expect(subdomain.getAttribute('aria-invalid')).toBe('true');
    expect(subdomain.getAttribute('aria-describedby')?.split(' ')).toContain(error.id);
    expect(text(error)).toBe(wordsFor('connect_field_invalid', { provider: 'Kit' }));
    expect(focused()).toBe(subdomain);
    expect([subdomain.value, field(key, 'apiKey').value, text(find('[data-slot="form-message"]', formOf(key)))]).toEqual(['bad host', 'k-1', '']);
    // A refusal reads no list again.
    expect(sent('GET')).toHaveLength(2);
  });

  test('a refused key marks the key field and moves focus to it', async () => {
    await mount();
    await typeAndConnect();
    await take('POST', '/connect/kit').answer(401, { error: 'rejected' });
    expect(focused()).toBe(field(key, 'apiKey'));
    expect(text(find('[data-slot="field-error"]', formOf(key)))).toBe(wordsFor('rejected', { provider: 'Kit', kind: 'key' }));
  });

  test('a refusal of no field shows its words in the status line and moves focus there', async () => {
    await mount();
    await typeAndConnect();
    await take('POST', '/connect/kit').answer(401, { error: 'unauthenticated' });
    const message = find('[data-slot="form-message"]', formOf(key));
    expect(text(message)).toBe('Your session ended. Sign in again.');
    expect(focused()).toBe(message);
    expect(all('[aria-invalid="true"]')).toEqual([]);
  });

  test('a request that never reaches the server says so, and the form can be sent again', async () => {
    await mount();
    await typeAndConnect();
    await take('POST', '/connect/kit').fail();
    expect(text(find('[data-slot="form-message"]', formOf(key)))).toBe(wordsFor('network_failed'));
    expect(find('fieldset', formOf(key)).disabled).toBe(false);
    await press(submitOf(key));
    expect(sent('POST')).toHaveLength(2);
  });

  test('an app’s own connect that throws shows the generic failure, and the form can be sent again', async () => {
    const connect = vi.fn(() => Promise.reject(new Error('the app’s own')));
    await render(<ProviderForm state={{ base: BASE, words: {}, landed: null, connect }} provider={key} />);
    for (const name of ['subdomain', 'apiKey']) find(`[name="${name}"]`).value = 'x';
    await press(find('button[type="submit"]'));
    const message = find('[data-slot="form-message"]');
    expect([text(message), focused()]).toEqual([wordsFor('unknown'), message]);
    await press(find('button[type="submit"]'));
    expect(connect).toHaveBeenCalledTimes(2);
  });
});

describe('the OAuth 2 form', () => {
  test('pressing Connect leaves the form to the browser: no request by script, the submit not prevented, sent urlencoded, its controls named for the handler', async () => {
    await mount();
    const form = formOf(oauth);
    field(oauth, 'shop').value = 'acme';
    // Registered after React's own listener, this sees the event once React is done with it, then stops the navigation.
    const submits: boolean[] = [];
    const listener = (event: Submit) => { submits.push(event.defaultPrevented); event.preventDefault(); };
    page.addEventListener('submit', listener);
    try {
      await press(submitOf(oauth));
    } finally { page.removeEventListener('submit', listener); }
    expect(submits).toEqual([false]);
    expect(asked).toHaveLength(2);
    expect([form.getAttribute('method'), form.getAttribute('action')]).toEqual(['post', `${BASE}/connect/shop`]);
    // No `enctype` on the form or its button: the browser sends it as application/x-www-form-urlencoded, which the handler
    // reads, never as multipart.
    expect([form.hasAttribute('enctype'), find('button[type="submit"]', form).hasAttribute('formenctype')]).toEqual([false, false]);
    expect([...new page.FormData(form).entries()]).toEqual([['shop', 'acme'], ['region', 'eu']]);
    expect(find('button[type="submit"]', form).hasAttribute('name')).toBe(false);
  });
});

describe('the lists', () => {
  test('while the lists load it says Loading…, then it lists the connections and a form for each provider', async () => {
    await render(<Connect base={BASE} />);
    expect([text(find('[data-slot="connections"]')), all('[data-slot="provider-form"]').length]).toEqual(['Loading…', 0]);
    await answerLists([key, oauth], [acme]);
    expect(all('[data-slot="connection"]').map(row => row.getAttribute('data-provider'))).toEqual(['kit']);
    expect(all('[data-slot="provider-form"]').map(form => form.getAttribute('data-provider'))).toEqual(['kit', 'shop']);
  });

  test('a list that cannot be read shows why, never that nothing is connected, and no form', async () => {
    await render(<Connect base={BASE} />);
    await take('GET', '/providers').answer(401, { error: 'unauthenticated' });
    await take('GET', '/connections').answer(200, []);
    const line = find('[data-slot="connections"] p');
    expect([line.getAttribute('role'), text(line)]).toEqual(['alert', 'Your session ended. Sign in again.']);
    expect(text(container)).not.toContain(wordsFor('label:no_connections'));
    expect([find('[data-slot="connect"]').getAttribute('data-state'), all('form').length]).toEqual(['failed', 0]);
  });

  test('a read that answers late never overwrites a newer one', async () => {
    await mount();
    // Two connects, each followed by a read of the lists; the second read answers first.
    for (const account of ['Acme', 'Beta']) {
      await typeAndConnect(account.toLowerCase(), `key-${account}`);
      await take('POST', '/connect/kit').answer(201, { connection: account, account: { id: account, name: account } });
    }
    await take('GET', '/providers', { newest: true }).answer(200, [key, oauth]);
    await take('GET', '/connections', { newest: true }).answer(200, [acme, beta]);
    await answerLists([key, oauth], [acme]);
    expect(rowNames()).toEqual(['Kit · Acme', 'Kit · Beta']);
  });

  test.each([['a connection', [acme], ['Kit · Acme', 'Kit · Beta']], ['none', [], ['Kit · Beta']]] as const)(
    'with %s listed, a connect whose lists cannot be read again keeps the screen, lists the new connection, keeps its message focused, and says why',
    async (_case, listed, rows) => {
      await mount(listed);
      await typeAndConnect();
      await take('POST', '/connect/kit').answer(201, { connection: 'c2', account: beta.account });
      await take('GET', '/providers').answer(200, [key, oauth]);
      await take('GET', '/connections').fail();
      const message = find('[data-slot="form-message"]', formOf(key));
      expect([all('[data-slot="provider-form"]').length, text(message), focused()]).toEqual([2, 'Kit is connected.', message]);
      expect(rowNames()).toEqual(rows);
      expect(text(find('[data-slot="connections"] [role="alert"]'))).toBe(wordsFor('network_failed'));
      expect(text(container)).not.toContain(wordsFor('label:no_connections'));
      // The same account connected again, then a read that succeeds: still one row for it.
      await typeAndConnect('beta', 'k-2');
      await take('POST', '/connect/kit').answer(201, { connection: 'c2', account: beta.account });
      expect(rowNames()).toEqual(rows);
      await answerLists([key, oauth], [...listed, beta]);
      expect([rowNames(), listAlert() && text(listAlert() as El)]).toEqual([rows, '']);
    });

  test('a reconnect of a listed connection whose lists cannot be read again leaves its row where it was, with the name it had', async () => {
    await mount([acme, beta]);
    await typeAndConnect();
    await take('POST', '/connect/kit').answer(201, { connection: 'c1', account: { id: 'a1', name: 'Acme Renamed' } });
    await take('GET', '/providers').answer(200, [key, oauth]);
    await take('GET', '/connections').fail();
    expect(rowNames()).toEqual(['Kit · Acme', 'Kit · Beta']);
  });

  test('a connect answered after its row was disconnected does not bring the row back', async () => {
    await mount([beta]);
    await typeAndConnect('beta', 'k-2');
    await press(buttonNamed('Disconnect Kit · Beta'));
    await press(buttonNamed('Disconnect Kit · Beta'));
    await take('DELETE', '/connections/c2').answer(204);
    await take('POST', '/connect/kit').answer(201, { connection: 'c2', account: beta.account });
    expect(rowNames()).toEqual([]);
  });

  test('a new connection a read listed before its connect answered is listed once', async () => {
    await mount([acme]);
    await typeAndConnect('beta', 'k-2');
    await press(buttonNamed('Disconnect Kit · Acme'));
    await press(buttonNamed('Disconnect Kit · Acme'));
    await take('DELETE', '/connections/c1').answer(204);
    await answerLists([key, oauth], [beta]);
    await take('POST', '/connect/kit').answer(201, { connection: 'c2', account: beta.account });
    expect(rowNames()).toEqual(['Kit · Beta']);
  });

  test('under StrictMode, the first mount’s lists, answering after the second’s with older rows, never replace them', async () => {
    await render(<StrictMode><Connect base={BASE} /></StrictMode>);
    expect(sent('GET')).toHaveLength(4);
    await take('GET', '/providers', { newest: true }).answer(200, [key, oauth]);
    await take('GET', '/connections', { newest: true }).answer(200, [acme, beta]);
    await answerLists([key, oauth], [acme]);
    expect(rowNames()).toEqual(['Kit · Acme', 'Kit · Beta']);
  });

  test('after a failed re-read, a read that succeeds shows its own rows, not the connect’s, and takes the failure words away', async () => {
    await mount([acme]);
    await typeAndConnect();
    await take('POST', '/connect/kit').answer(201, { connection: 'c2', account: beta.account });
    await take('GET', '/providers').answer(200, [key, oauth]);
    await take('GET', '/connections').fail();
    expect([rowNames(), text(find('[data-slot="connections"] [role="alert"]'))]).toEqual([['Kit · Acme', 'Kit · Beta'], wordsFor('network_failed')]);
    await typeAndConnect('acme', 'k-2');
    await take('POST', '/connect/kit').answer(201, { connection: 'c2', account: beta.account });
    await answerLists([key, oauth], [acme, { ...beta, account: { id: 'a2', name: 'Beta Inc' } }]);
    expect([rowNames(), listAlert() && text(listAlert() as El)]).toEqual([['Kit · Acme', 'Kit · Beta Inc'], '']);
  });

  test('the list’s alert line is there, empty, once the lists are read, so a failure fills it and a read that succeeds empties it, one node throughout', async () => {
    await render(<Connect base={BASE} />);
    expect(listAlert()).toBe(null);
    await answerLists([key, oauth], [acme]);
    const alert = listAlert();
    expect(alert && [text(alert), alert.getAttribute('role')]).toEqual(['', 'alert']);
    await typeAndConnect();
    await take('POST', '/connect/kit').answer(201, { connection: 'c2', account: beta.account });
    await take('GET', '/providers').answer(200, [key, oauth]);
    await take('GET', '/connections').fail();
    expect([listAlert(), alert && text(alert)]).toEqual([alert, wordsFor('network_failed')]);
    await press(buttonNamed('Disconnect Kit · Beta'));
    await press(buttonNamed('Disconnect Kit · Beta'));
    await take('DELETE', '/connections/c2').answer(204);
    await answerLists([key, oauth], [acme]);
    expect([listAlert(), alert && text(alert), all('[data-slot="connections"] > [role="alert"]').length]).toEqual([alert, '', 1]);
  });

  test('a connect answered once the screen is gone reads the lists no more', async () => {
    await mount();
    await typeAndConnect();
    await settle(() => { root.unmount(); });
    await take('POST', '/connect/kit').answer(201, { connection: 'c1', account: acme.account });
    expect(sent('GET')).toHaveLength(2);
  });
});

describe('the landing', () => {
  const replaces = () => vi.spyOn(history, 'replaceState');

  test.each([
    ['a connect', '?tab=apps&provider=shop&connected=c1', 'status', 'Shop is connected.', '?tab=apps'],
    ['a refusal', '?provider=shop&error=denied&tab=apps', 'alert', 'Shop didn’t grant access.', '?tab=apps'],
    ['a refusal naming a field', '?provider=shop&error=connect_field_invalid&field=shop', 'alert', wordsFor('connect_field_invalid', { provider: 'Shop' }), ''],
  ])('coming back from %s shows its message once, focused, and cleans the URL keeping the app’s own query', async (_case, query, role, words, kept) => {
    history.replaceState(null, '', `/settings${query}#top`);
    const replaced = replaces();
    await render(<Connect base={BASE} />);
    expect(all('[data-slot="landing"]')).toEqual([]);
    await answerLists([key, oauth], []);
    const [landing, ...more] = all('[data-slot="landing"]');
    expect([more.length, landing?.getAttribute('role'), landing && text(landing)]).toEqual([0, role, words]);
    expect(focused()).toBe(landing);
    expect(replaced.mock.calls).toEqual([[null, '', `http://localhost:3000/settings${kept}#top`]]);
    expect([location.search, location.hash]).toEqual([kept, '#top']);
    if (query.includes('field=')) expect(field(oauth, 'shop').getAttribute('aria-invalid')).toBe('true');
  });

  test('under StrictMode the landing is read, shown and cleaned once', async () => {
    history.replaceState(null, '', '/settings?tab=apps&provider=shop&connected=c1');
    const replaced = replaces();
    await render(<StrictMode><Connect base={BASE} /></StrictMode>);
    await answerLists([key, oauth], []);
    expect([all('[data-slot="landing"]').length, replaced.mock.calls.length, location.search]).toEqual([1, 1, '?tab=apps']);
    expect(focused()).toBe(find('[data-slot="landing"]'));
  });

  test('a page that is no landing keeps its URL and shows no message', async () => {
    history.replaceState(null, '', '/settings?tab=apps&provider=shop');
    const replaced = replaces();
    await mount();
    expect([replaced.mock.calls.length, location.href, all('[data-slot="landing"]').length]).toEqual([0, 'http://localhost:3000/settings?tab=apps&provider=shop', 0]);
  });
});

describe('disconnect', () => {
  const rowOf = (connection: ListedConnection) => {
    const found = all('[data-slot="connection"]').find(row => text(row).startsWith(`Kit · ${connection.account?.name ?? ''}`));
    if (found === undefined) throw new Error(`no row for ${connection.id}`);
    return found;
  };
  const escape = () => settle(() => { focused()?.dispatchEvent(new page.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });

  test('the first press asks to confirm, in the row, and moves focus into the question', async () => {
    await mount([acme]);
    await press(buttonNamed('Disconnect Kit · Acme'));
    expect(text(find('[data-slot="confirm"]'))).toBe('Disconnect Kit · Acme? This app loses its access.');
    expect(stateOf(rowOf(acme))).toBe('confirming');
    expect(focused()).toBe(buttonNamed('Disconnect Kit · Acme'));
    expect(focused()?.closest('[data-slot="connection"]')).toBe(rowOf(acme));
    expect(sent('DELETE')).toEqual([]);
  });

  test.each([['Escape', escape], ['Keep', () => press(buttonNamed('Keep Kit · Acme'))]])(
    '%s cancels, sends nothing and gives focus back to the row’s button', async (_how, cancel) => {
      await mount([acme]);
      await press(buttonNamed('Disconnect Kit · Acme'));
      await cancel();
      expect(all('[data-slot="confirm"]')).toEqual([]);
      expect(stateOf(rowOf(acme))).toBe('idle');
      expect(focused()).toBe(buttonNamed('Disconnect Kit · Acme'));
      expect(focused()?.textContent?.trim()).toBe('Disconnect Kit · Acme');
      expect(sent('DELETE')).toEqual([]);
    });

  test('Escape while the DELETE runs changes nothing: the question stays, nothing more is sent, and the answer removes the row', async () => {
    await mount([acme, beta]);
    await press(buttonNamed('Disconnect Kit · Acme'));
    await press(buttonNamed('Disconnect Kit · Acme'));
    await settle(() => { find('[data-slot="confirm"]', rowOf(acme)).dispatchEvent(new page.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
    expect([stateOf(rowOf(acme)), all('[data-slot="confirm"]').length, sent('DELETE').length]).toEqual(['removing', 1, 1]);
    await take('DELETE', '/connections/c1').answer(204);
    expect(rowNames()).toEqual(['Kit · Beta']);
  });

  test('confirming sends one DELETE; while it runs the pressed button keeps focus, marked aria-disabled, and Keep is disabled; once gone the row leaves at once and focus is on the list', async () => {
    await mount([acme, beta]);
    await press(buttonNamed('Disconnect Kit · Acme'));
    const yes = buttonNamed('Disconnect Kit · Acme');
    await press(yes);
    // Not `disabled`, which would send focus to the page for the whole request (HTML's focus fix-up): a second press
    // reaches the button and sends nothing.
    expect([yes.getAttribute('aria-disabled'), yes.disabled, focused()]).toEqual(['true', false, yes]);
    await press(yes);
    expect(sent('DELETE')).toEqual([{ method: 'DELETE', path: '/connections/c1' }]);
    expect([buttonNamed('Keep Kit · Acme').disabled, rowOf(acme).getAttribute('aria-busy')]).toEqual([true, 'true']);
    await take('DELETE', '/connections/c1').answer(204);
    // Off the list before the lists are read again.
    expect(all('[data-slot="connection"]').map(row => row.getAttribute('data-provider'))).toEqual(['kit']);
    expect(text(find('[data-slot="connection"]'))).toContain('Beta');
    const list = find('[data-slot="connections"]');
    expect([focused(), list.getAttribute('tabindex')]).toEqual([list, '-1']);
    await answerLists([key, oauth], [beta]);
    expect(focused()).toBe(list);
  });

  test('a disconnect whose lists cannot be read again keeps the other rows and the forms, focus on the list, and says why', async () => {
    await mount([acme, beta]);
    await press(buttonNamed('Disconnect Kit · Acme'));
    await press(buttonNamed('Disconnect Kit · Acme'));
    await take('DELETE', '/connections/c1').answer(204);
    await take('GET', '/providers').answer(503, { error: 'unavailable' });
    await take('GET', '/connections').answer(200, [beta]);
    const list = find('[data-slot="connections"]');
    expect(rowNames()).toEqual(['Kit · Beta']);
    expect([all('[data-slot="provider-form"]').length, focused()]).toEqual([2, list]);
    expect(text(find('[role="alert"]', list))).toBe(wordsFor('unavailable'));
  });

  test('a failure line still shown when the last row is disconnected stays the same line, so it is not announced again', async () => {
    await mount();
    await typeAndConnect();
    await take('POST', '/connect/kit').answer(201, { connection: 'c2', account: beta.account });
    await take('GET', '/providers').answer(200, [key, oauth]);
    await take('GET', '/connections').fail();
    const alert = listAlert();
    await press(buttonNamed('Disconnect Kit · Beta'));
    await press(buttonNamed('Disconnect Kit · Beta'));
    await take('DELETE', '/connections/c2').answer(204);
    expect([rowNames(), all('[data-slot="connections"] [role="alert"]').length, alert && text(alert)]).toEqual([[], 1, wordsFor('network_failed')]);
    expect(listAlert()).toBe(alert);
  });

  test('disconnecting the last connection leaves focus on the list, which then says nothing is connected', async () => {
    await mount([acme]);
    await press(buttonNamed('Disconnect Kit · Acme'));
    await press(buttonNamed('Disconnect Kit · Acme'));
    await take('DELETE', '/connections/c1').answer(204);
    await answerLists([key, oauth], []);
    const list = find('[data-slot="connections"]');
    expect([focused(), text(list)]).toEqual([list, wordsFor('label:no_connections')]);
  });

  test.each([
    ['a refusal', (request: Waiting) => request.answer(502, { error: 'unavailable' }), wordsFor('unavailable', { provider: 'Kit' })],
    ['a request that never reaches the server', (request: Waiting) => request.fail(), wordsFor('network_failed')],
  ])('%s gives the row its button back, focused, with the reason', async (_case, refuse, words) => {
    await mount([acme]);
    await press(buttonNamed('Disconnect Kit · Acme'));
    await press(buttonNamed('Disconnect Kit · Acme'));
    await refuse(take('DELETE', '/connections/c1'));
    const error = find('[data-slot="connection-error"]');
    expect([error.getAttribute('role'), text(error)]).toEqual(['alert', words]);
    expect([stateOf(rowOf(acme)), all('[data-slot="confirm"]').length]).toEqual(['idle', 0]);
    expect(focused()).toBe(buttonNamed('Disconnect Kit · Acme'));
    expect(sent('GET')).toHaveLength(2);
  });

  test('an app’s own disconnect that throws gives the row its button back with the generic failure', async () => {
    const disconnect = vi.fn(() => Promise.reject(new Error('the app’s own')));
    await render(<ConnectionList state={{ status: 'ready', words: {}, providers: [key], connections: [acme], disconnect }} />);
    await press(buttonNamed('Disconnect Kit · Acme'));
    await press(buttonNamed('Disconnect Kit · Acme'));
    expect([text(find('[data-slot="connection-error"]')), focused()]).toEqual([wordsFor('unknown'), buttonNamed('Disconnect Kit · Acme')]);
  });

  test('two rows that read the same each disconnect their own connection', async () => {
    const one: ListedConnection = { id: 'c1', provider: 'kit', kind: 'key', account: null };
    const two: ListedConnection = { id: 'c2', provider: 'kit', kind: 'key', account: null };
    await mount([one, two]);
    await press(buttonNamed('Disconnect Kit · 2'));
    await press(buttonNamed('Disconnect Kit · 2'));
    expect(sent('DELETE')).toEqual([{ method: 'DELETE', path: '/connections/c2' }]);
    expect(all('[data-slot="connection"]').map(row => row.getAttribute('data-state'))).toEqual(['idle', 'removing']);
    await take('DELETE', '/connections/c2').answer(204);
    expect(all('[data-slot="connection"]').map(row => text(row))).toEqual(['KitDisconnect Kit']);
  });
});
