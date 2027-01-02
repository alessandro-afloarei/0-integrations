// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { WatchedConnection, WatchedProblem } from './operations.js';
import { OPERATION_WORDS, Operations } from './react-operations.js';

type El = { textContent: string | null; value: string; click(): void; remove(): void; getAttribute(name: string): string | null; querySelector(s: string): El | null; querySelectorAll(s: string): Iterable<El>; dispatchEvent(e: object): boolean };
const page = globalThis as unknown as { document: { body: { appendChild(el: El): void }; createElement(tag: string): El }; Event: new (type: string, init?: { bubbles?: boolean; cancelable?: boolean }) => object; IS_REACT_ACT_ENVIRONMENT: boolean };
page.IS_REACT_ACT_ENVIRONMENT = true;

const connection: WatchedConnection = { id: 'c/1', tenantId: 'acme', ownerId: 'ana', provider: 'crm', providerName: 'The CRM', kind: 'key', account: { id: 'a1', name: 'Main' }, status: 'active' };
const problem: WatchedProblem = { connectionId: 'c/1', tenantId: 'acme', ownerId: 'ana', provider: 'crm', providerName: 'The CRM', account: 'Main', cause: 'access_denied', actor: 'customer', detail: null, streams: [], operations: ['deals.list'], since: '2027-01-02T10:00:00.000Z' } as unknown as WatchedProblem;
const entry = (id: string, action: string) => ({ id, at: '2027-01-02T10:00:00.000Z', tenantId: 'acme', ownerId: 'ana', actor: null, action, provider: 'crm', connectionId: 'c/1', operation: null, purpose: 'sync', times: 1, error: null });

let host: El, root: ReturnType<typeof createRoot>, asked: string[], answers: Record<string, () => Response | Promise<Response>>;
beforeEach(() => {
  [asked, host] = [[], page.document.createElement('div')];
  page.document.body.appendChild(host);
  root = createRoot(host);
  vi.stubGlobal('fetch', (input: string, init?: RequestInit) => {
    const call = `${init?.method ?? 'GET'} ${input}`;
    asked.push(typeof init?.body === 'string' ? `${call} ${init.body}` : call);
    return Promise.resolve(answers[call]?.() ?? Response.json({ error: `unexpected ${call}` }, { status: 500 }));
  });
});
afterEach(() => { act(() => { root.unmount(); }); host.remove(); vi.unstubAllGlobals(); });

const settle = async (made: () => void) => { await act(async () => { made(); await new Promise(resolve => { setTimeout(resolve, 5); }); }); };
const show = (words?: Record<string, string>) => settle(() => { root.render(<Operations base="/ops/" {...words && { words }} />); });
const press = (name: string) => settle(() => {
  const button = [...host.querySelectorAll('button')].find(each => (each.getAttribute('aria-label') ?? each.textContent) === name);
  if (!button) throw new Error(`no button ${name} in: ${host.textContent ?? ''}`);
  button.click();
});

test('it renders on a server, and says what is going on while it loads, when nothing is there and when it may not', async () => {
  expect(renderToStaticMarkup(<Operations base="/ops" className="support" />)).toContain('Loading…');
  answers = { 'GET /ops/problems': () => Response.json([]) };
  await show();
  expect(host.textContent).toContain('Nothing is broken right now.');
  answers = { 'GET /ops/problems': () => Response.json({ error: 'operator_refused' }, { status: 403 }) };
  await press('Refresh');
  expect(host.querySelector('[role="alert"]')?.textContent).toBe('You may not see this.');
  // One without words of its own, and a server that cannot be reached.
  answers = { 'GET /ops/problems': () => Response.json({ error: 'made_up' }, { status: 500 }) };
  await press('Refresh');
  expect(host.querySelector('[role="alert"]')?.textContent).toBe('Something went wrong. Try again.');
  answers = { 'GET /ops/problems': () => Promise.reject(new TypeError('offline')) };
  await press('Refresh');
  expect(host.querySelector('[role="alert"]')?.textContent).toBe('The server could not be reached. Try again.');
});

test('a list goes on where it ended, once however often it is pressed, and a page that fails leaves what is there', async () => {
  const other = { ...connection, id: 'c2', account: { id: 'a2', name: 'Second' } };
  answers = { 'GET /ops/problems': () => Response.json([]), 'GET /ops/connections?search=&status=': () => Response.json({ items: [connection], next: 'c/1' }) };
  await show();
  await press('Connections');
  await press('Show more');
  expect([...host.querySelectorAll('[data-slot="connection"]')]).toHaveLength(1);
  expect(host.querySelector('[role="alert"]')).not.toBeNull();
  answers['GET /ops/connections?search=&status=&after=c%2F1'] = () => Response.json({ items: [other], next: null });
  await settle(() => { const more = host.querySelector('[data-slot="more"]'); more?.click(); more?.click(); });
  expect([...host.querySelectorAll('[data-slot="connection"]')].map(row => row.querySelector('button')?.textContent)).toEqual(['The CRM · Main', 'The CRM · Second']);
  expect([host.querySelector('[role="alert"]'), host.querySelector('[data-slot="more"]')]).toEqual([null, null]);
});

test('an answer that comes after another search is not shown', async () => {
  let answer: (response: Response) => void = () => undefined;
  const late = new Promise<Response>(resolve => { answer = resolve; });
  answers = { 'GET /ops/problems': () => Response.json([]), 'GET /ops/connections?search=&status=': () => late, 'GET /ops/connections?search=zoe&status=': () => Response.json({ items: [], next: null }) };
  await show();
  await press('Connections');
  const input = host.querySelector('input');
  if (input) input.value = 'zoe';
  await settle(() => { host.querySelector('form')?.dispatchEvent(new page.Event('submit', { bubbles: true, cancelable: true })); });
  await settle(() => { answer(Response.json({ items: [connection], next: null })); });
  expect(host.textContent).toContain('No connection matches.');
});

test('a next page that comes after another search is not added to it, and neither is its error, where both stand at the same place', async () => {
  for (const late of [Response.json({ items: [{ ...connection, id: 'c2' }], next: null }), Response.json({ error: 'operator_refused' }, { status: 403 })]) {
    let answer: (response: Response) => void = () => undefined;
    const first = () => Response.json({ items: [connection], next: 'c/1' });
    answers = { 'GET /ops/problems': () => Response.json([]), 'GET /ops/connections?search=&status=': first, 'GET /ops/connections?search=main&status=': first, 'GET /ops/connections?search=&status=&after=c%2F1': () => new Promise(resolve => { answer = resolve; }) };
    await show();
    await press('Problems');
    await press('Connections');
    await press('Show more');
    const input = host.querySelector('input');
    if (input) input.value = 'main';
    await settle(() => { host.querySelector('form')?.dispatchEvent(new page.Event('submit', { bubbles: true, cancelable: true })); });
    await settle(() => { answer(late); });
    expect([...host.querySelectorAll('[data-slot="connection"]')]).toHaveLength(1);
    expect(host.querySelector('[role="alert"]')).toBeNull();
  }
});

test('on a connection, a deletion asks for a second yes with the number that was shown, and the log is read again after it', async () => {
  const held = { stream: 'contacts', state: 'held', reason: null, freshAsOf: null, live: 40, heldDeletions: 35 }, at = 'GET /ops/connections/c%2F1';
  let entries = [entry('1', 'connection.connected')];
  answers = { 'GET /ops/problems': () => Response.json([problem]), [at]: () => Response.json({ connection, streams: [held], problems: [problem] }), 'GET /ops/log?connection=c%2F1': () => Response.json({ items: entries, next: null }),
    'POST /ops/connections/c%2F1/deletions': () => { entries = [entry('2', 'sync.deletions_confirmed'), ...entries]; return new Response(null, { status: 204 }); } };
  await show();
  await press('Open The CRM · Main, acme');
  await press('Delete 35 here too');
  await press('Not now');
  await press('Delete 35 here too');
  held.heldDeletions = 36;
  await press('Delete 35 here too');
  expect(asked.filter(call => call.startsWith('POST'))).toEqual(['POST /ops/connections/c%2F1/deletions {"stream":"contacts","count":35}']);
  expect(host.querySelector('[data-slot="said"]')?.textContent).toBe('The records will be deleted.');
  expect([...host.querySelectorAll('[data-slot="entry"]')].map(row => row.getAttribute('data-action'))).toEqual(['sync.deletions_confirmed', 'connection.connected']);
  expect(host.textContent).toContain('Delete 36 here too');

  // The worker has deleted them meanwhile: one button reads the whole page again.
  [held.state, held.live] = ['idle', 5];
  entries = [entry('3', 'data.read'), ...entries];
  await press('Refresh');
  expect(host.querySelector('[data-slot="stream"]')?.getAttribute('data-state')).toBe('idle');
  expect([[...host.querySelectorAll('[data-slot="entry"]')].length, host.querySelector('[data-slot="said"]')?.textContent]).toEqual([3, '']);

  answers['POST /ops/connections/c%2F1/problems'] = () => Response.json({ error: 'problem_unknown' }, { status: 404 });
  await press('Take off the list: The account may not read or write this');
  expect(host.querySelector('[role="alert"]')?.textContent).toBe('This problem is over already.');
  expect(host.querySelector('[data-slot="said"]')?.textContent).toBe('');
});

test('words of your own replace the ones it has, and an action of your app goes by its name', async () => {
  answers = { 'GET /ops/problems': () => Response.json([problem]), 'GET /ops/log?': () => Response.json({ items: [entry('1', 'invoice.sent')], next: null }) };
  await show({ 'view.log': 'Verlauf', 'actor.customer': 'Der Kunde' });
  expect(host.textContent).toContain('Der Kunde');
  await press('Verlauf');
  expect(host.textContent).toContain('invoice.sent');
  expect(Object.values(OPERATION_WORDS).every(word => word !== '')).toBe(true);
});
