import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import type { Field } from './catalogue.js';
import { Connect, ConnectionList, Landing, ProviderForm, useIntegrations } from './react.js';
import { wordsFor, type ListedConnection, type ListedProvider } from './screen.js';

// A row's confirming step needs a click; while `confirming.on`, a row starts there instead, so its markup can be read. A row's
// step is the parts' one state that starts as the string 'idle'.
const confirming = vi.hoisted(() => ({ on: false }));
vi.mock('react', async original => {
  const react = await original<typeof import('react')>();
  return { ...react, useState: (initial: unknown) => react.useState(confirming.on && initial === 'idle' ? 'confirming' : initial) };
});

// The markup the parts render with no DOM, read back structurally: each element's tag and attributes, never a snapshot of
// the whole tree.
type Element = { tag: string; attrs: Record<string, string>; text: string };
/** Each opening tag of the markup in order, its attributes by their lower-case names, as HTML reads them (a bare one as
 * ''), and the text up to the next tag. */
const elements = (html: string): Element[] => [...html.matchAll(/<([a-z]+)((?:\s+[^\s=>/]+(?:="[^"]*")?)*)\s*\/?>([^<]*)/gu)]
  .map(([, tag = '', attrs = '', text = '']) => ({ tag, text,
    attrs: Object.fromEntries([...attrs.matchAll(/([^\s=]+)(?:="([^"]*)")?/gu)].map(([, name = '', value = '']) => [name.toLowerCase(), value.replaceAll('&amp;', '&')])) }));
const controls = (html: string) => elements(html).filter(({ tag }) => tag === 'input' || tag === 'select');
const one = (html: string, tag: string) => {
  const found = elements(html).filter(element => element.tag === tag);
  expect(found).toHaveLength(1);
  return found[0] as Element;
};

const BASE = '/api/integrations';
const provider = (kind: ListedProvider['kind'], fields: readonly Field[], extra: Partial<ListedProvider> = {}): ListedProvider =>
  ({ id: 'kit', name: 'Kit', categories: ['crm'], kind, fields, ...extra });
const oauth = provider('oauth2', [
  { name: 'shop', title: 'Shop', help: 'The shop’s name, before .myshopify.com.' },
  { name: 'region', title: 'Region', choices: ['us', 'eu', 'au'], default: 'eu' },
  { name: 'zone', title: 'Zone', choices: ['one', 'two'] },
  { name: 'host', title: 'Host', default: 'kit.test' },
  { name: 'tag', title: 'Tag', optional: true },
], { help: 'Kit asks you to share your contacts.' });
const key = provider('key', [{ name: 'subdomain', title: 'Subdomain' }, { name: 'apiKey', title: 'API key', secret: true, help: 'Settings › API.' }]);
const token = provider('token', [{ name: 'clientId', title: 'Client id', secret: true }, { name: 'clientSecret', title: 'Client secret', secret: true }]);
// Field names an id built from names would collide on: a field's help beside a field of that name, and the consent line's.
const clashing = provider('key', [{ name: 'region', title: 'Region', help: 'Where the account lives.' }, { name: 'region-help', title: 'Region help' },
  { name: 'consent', title: 'Consent', secret: true }], { help: 'Kit asks you to share your contacts.' });
const state = (landed: Record<string, string> | null = null, words = {}) =>
  ({ base: BASE, words, landed: landed && { ...landed, url: 'https://app.test/done' }, connect: () => Promise.resolve({ error: 'unused' }) });
const form = (shown: ListedProvider, landed?: Record<string, string> | null, words?: Record<string, string>, className?: string) =>
  renderToStaticMarkup(<ProviderForm state={state(landed, words)} provider={shown} {...className !== undefined && { className }} />);

describe('ProviderForm', () => {
  test('an OAuth 2 start is a plain POST to the connect path, one named control per listed field, its button unnamed', () => {
    const html = form(oauth);
    const { attrs } = one(html, 'form');
    expect([attrs.method, attrs.action, attrs['data-slot'], attrs['data-state'], attrs['data-provider']]).toEqual(['post', `${BASE}/connect/kit`, 'provider-form', 'idle', 'kit']);
    expect(controls(html).map(({ tag, attrs: { name, type, required } }) => [tag, name, type, required])).toEqual([
      ['input', 'shop', 'text', ''], ['select', 'region', undefined, undefined], ['select', 'zone', undefined, ''],
      ['input', 'host', 'text', undefined], ['input', 'tag', 'text', undefined]]);
    expect(controls(html).find(({ attrs: { name } }) => name === 'host')?.attrs.placeholder).toBe('kit.test');
    // Each choice offered by its value, the default chosen; with none an empty option first, so a required choice is the
    // person's, never the first sent unseen.
    const options = elements(html).filter(({ tag }) => tag === 'option');
    expect(options.map(({ text, attrs: { value, selected } }) => [text, value, selected])).toEqual([['us', 'us', undefined], ['eu', 'eu', ''],
      ['au', 'au', undefined], ['', '', undefined], ['one', 'one', undefined], ['two', 'two', undefined]]);
    const button = one(html, 'button');
    expect([button.attrs.type, button.attrs.name, button.text]).toEqual(['submit', undefined, 'Connect Kit']);
  });

  test('a key or token form posts too, never as a GET, each secret a password field that is required', () => {
    for (const shown of [key, token]) {
      const html = form(shown);
      expect([one(html, 'form').attrs.method, one(html, 'form').attrs.action]).toEqual(['post', `${BASE}/connect/kit`]);
      expect(one(html, 'button').attrs.name).toBeUndefined();
    }
    // A secret is a new password, which a password manager never fills with the person's saved login for the app; a plain
    // field is off, so a field named like a login's user name is not filled either.
    expect(controls(form(key)).map(({ attrs: { name, type, required, autocomplete } }) => [name, type, required, autocomplete]))
      .toEqual([['subdomain', 'text', '', 'off'], ['apiKey', 'password', '', 'new-password']]);
    expect(controls(form(token)).map(({ attrs: { name, type, required, autocomplete } }) => [name, type, required, autocomplete]))
      .toEqual([['clientId', 'password', '', 'new-password'], ['clientSecret', 'password', '', 'new-password']]);
  });

  test('a key or token form holds its message region before it has words, so its outcome is announced; an OAuth 2 form has none', () => {
    for (const shown of [key, token]) expect(elements(form(shown)).filter(({ attrs }) => attrs['data-slot'] === 'form-message'))
      .toEqual([{ tag: 'p', text: '', attrs: { 'data-slot': 'form-message', role: 'status', tabindex: '-1' } }]);
    expect(elements(form(oauth)).filter(({ attrs }) => attrs['data-slot'] === 'form-message')).toEqual([]);
  });

  test('every control has its label, its ids unique, and each id it is described by names an element there', () => {
    for (const html of [form(oauth), form(key), form(token), form(key, { provider: 'kit', error: 'rejected' }), form(clashing),
      form(clashing, { provider: 'kit', error: 'connect_field_invalid', field: 'region' })]) {
      const all = elements(html);
      const ids = all.flatMap(({ attrs: { id } }) => (id === undefined ? [] : [id]));
      expect(new Set(ids).size).toBe(ids.length);
      for (const control of [...controls(html), one(html, 'button')]) {
        if (control.tag !== 'button') expect(all.filter(({ tag, attrs }) => tag === 'label' && attrs.for === control.attrs.id)).toHaveLength(1);
        for (const described of (control.attrs['aria-describedby'] ?? '').split(' ').filter(Boolean)) expect(ids).toContain(described);
      }
    }
  });

  test('a field’s help and the consent line describe their control and the button', () => {
    const all = elements(form(oauth));
    const shop = all.find(({ attrs: { name } }) => name === 'shop');
    expect(all.find(({ attrs: { id } }) => id === shop?.attrs['aria-describedby'])).toMatchObject({ tag: 'p', text: 'The shop’s name, before .myshopify.com.', attrs: { 'data-slot': 'field-help' } });
    const button = all.find(({ tag }) => tag === 'button');
    expect(all.find(({ attrs: { id } }) => id === button?.attrs['aria-describedby'])).toMatchObject({ tag: 'p', text: 'Kit asks you to share your contacts.', attrs: { 'data-slot': 'consent' } });
    // No help, no description.
    expect(controls(form(token)).map(({ attrs }) => attrs['aria-describedby'])).toEqual([undefined, undefined]);
  });

  test('a refused field is marked invalid and worded, its error among what describes it; a refused key marks the first secret', () => {
    const refused = (html: string) => controls(html).filter(({ attrs }) => attrs['aria-invalid'] === 'true');
    const landedOn = form(oauth, { provider: 'kit', error: 'connect_field_invalid', field: 'region' });
    expect(refused(landedOn).map(({ attrs: { name } }) => name)).toEqual(['region']);
    const [region] = refused(landedOn);
    const error = elements(landedOn).find(({ attrs: { 'data-slot': slot } }) => slot === 'field-error');
    expect(region?.attrs['aria-describedby']?.split(' ')).toContain(error?.attrs.id);
    expect(error?.text).toBe(wordsFor('connect_field_invalid', { provider: 'Kit' }));
    expect(one(landedOn, 'form').attrs['data-state']).toBe('refused');
    const rejected = form(key, { provider: 'kit', error: 'rejected' });
    expect(refused(rejected).map(({ attrs: { name } }) => name)).toEqual(['apiKey']);
    expect(rejected).toContain(wordsFor('rejected', { provider: 'Kit', kind: 'key' }));
    // Another entry's landing, and a refusal of no field, mark nothing here: the landing says those.
    expect(refused(form(oauth, { provider: 'other', error: 'connect_field_invalid', field: 'region' }))).toEqual([]);
    expect(refused(form(oauth, { provider: 'kit', error: 'denied' }))).toEqual([]);
  });

  test('words come from the app’s table over the defaults', () => {
    const html = form(key, { provider: 'kit', error: 'rejected' }, { 'label:connect': 'Verbinden', 'rejected.key': '{provider} lehnt ab.' });
    expect([one(html, 'button').text, html.includes('Kit lehnt ab.')]).toEqual(['Verbinden', true]);
  });

  test('no style, and no class but the one passed', () => {
    for (const html of [form(oauth), form(key, { provider: 'kit', error: 'rejected' })]) expect(elements(html).filter(({ attrs }) => 'style' in attrs || 'class' in attrs)).toEqual([]);
    expect(elements(form(key, null, {}, 'mine')).filter(({ attrs }) => 'class' in attrs).map(({ tag, attrs }) => [tag, attrs.class])).toEqual([['form', 'mine']]);
  });
});

const connections: ListedConnection[] = [{ id: 'c1', provider: 'kit', kind: 'key', account: { id: 'a1', name: 'Acme' } },
  { id: 'c2', provider: 'gone', kind: 'oauth2', account: null }];
const list = (shown: readonly ListedConnection[], status: 'loading' | 'ready' | 'failed' = 'ready', error?: string) => renderToStaticMarkup(
  <ConnectionList state={{ status, ...error !== undefined && { error }, words: {}, providers: [key], connections: shown,
    disconnect: () => Promise.resolve({ gone: true as const }) }} />);
const root = (html: string) => elements(html)[0];

describe('ConnectionList', () => {
  test('lists each connection by its provider’s name and account, with its own disconnect button', () => {
    const html = list(connections);
    expect(root(html)).toEqual({ tag: 'div', text: '', attrs: { 'data-slot': 'connections', 'data-state': 'idle', tabindex: '-1' } });
    one(html, 'ul');
    expect(elements(html).filter(({ tag }) => tag === 'li').map(({ text, attrs }) => [attrs['data-slot'], attrs['data-provider'], attrs['data-state'], text]))
      .toEqual([['connection', 'kit', 'idle', 'Kit · Acme'], ['connection', 'gone', 'idle', 'gone']]);
    expect(elements(html).filter(({ tag }) => tag === 'button').map(({ attrs: { type }, text }) => [type, text]))
      .toEqual([['button', 'Disconnect Kit · Acme'], ['button', 'Disconnect gone']]);
    expect(elements(html).filter(({ attrs }) => 'style' in attrs || 'class' in attrs)).toEqual([]);
  });

  test('two connections of one provider, each button named by its own account', () => {
    const two = [connections[0] as ListedConnection, { id: 'c3', provider: 'kit', kind: 'key', account: { id: 'a2', name: 'Beta' } } as const];
    expect(elements(list(two)).filter(({ tag }) => tag === 'button').map(({ text }) => text)).toEqual(['Disconnect Kit · Acme', 'Disconnect Kit · Beta']);
  });

  test('rows that would read the same show their place among them, oldest first, in their text and their buttons; the rest are unchanged', () => {
    const row = (id: string, name?: string): ListedConnection => ({ id, provider: 'kit', kind: 'key', account: name === undefined ? null : { id: `a-${id}`, name } });
    const read = (shown: ListedConnection[]) => {
      const all = elements(list(shown));
      return [all.filter(({ tag }) => tag === 'li').map(({ text }) => text), all.filter(({ tag }) => tag === 'button').map(({ text }) => text)];
    };
    expect(read([row('c1'), row('c2')])).toEqual([['Kit · 1', 'Kit · 2'], ['Disconnect Kit · 1', 'Disconnect Kit · 2']]);
    expect(read([row('c1', 'Acme'), row('c2', 'Acme')])).toEqual([['Kit · Acme · 1', 'Kit · Acme · 2'], ['Disconnect Kit · Acme · 1', 'Disconnect Kit · Acme · 2']]);
    expect(read([row('c1'), row('c2', 'Acme'), row('c3')])).toEqual([['Kit · 1', 'Kit · Acme', 'Kit · 2'],
      ['Disconnect Kit · 1', 'Disconnect Kit · Acme', 'Disconnect Kit · 2']]);
  });

  test('a confirmation\'s buttons name their row, as its first button does, their words as shown', () => {
    const row = (id: string, name?: string): ListedConnection => ({ id, provider: 'kit', kind: 'key', account: name === undefined ? null : { id: `a-${id}`, name } });
    const read = (shown: ListedConnection[]) => {
      confirming.on = true;
      try {
        return elements(list(shown)).filter(({ tag }) => tag === 'button').map(({ text, attrs }) => [text, attrs['aria-label']]);
      } finally { confirming.on = false; }
    };
    const two = read([row('c1'), row('c2')]);
    expect(two.map(([text]) => text)).toEqual(['Disconnect', 'Keep', 'Disconnect', 'Keep']);
    expect(new Set(two.map(([, label]) => label)).size).toBe(4);
    expect(two.map(([, label], index) => label?.includes(`Kit · ${String(index < 2 ? 1 : 2)}`))).toEqual([true, true, true, true]);
    expect(read([row('c1', 'Acme')]).map(([, label]) => label?.includes('Kit · Acme'))).toEqual([true, true]);
  });

  test('tells loading, a failed read and nothing connected apart, never saying nothing is connected before the lists are read', () => {
    const line = (html: string) => elements(html).slice(0, 2).map(({ tag, attrs, text }) => [tag, attrs['data-state'], attrs.role, text]);
    expect([line(list(connections, 'loading')), line(list(connections, 'failed', 'unauthenticated')), line(list([]))]).toEqual([
      [['div', 'loading', undefined, ''], ['p', undefined, 'status', 'Loading…']],
      [['div', 'failed', undefined, ''], ['p', undefined, 'alert', 'Your session ended. Sign in again.']],
      [['div', 'empty', undefined, ''], ['p', undefined, 'status', 'Nothing is connected yet.']]]);
    expect(elements(list(connections, 'failed')).map(({ text }) => text)).toEqual(['', wordsFor('unknown')]);
    // Once read, the list's alert line is drawn empty, so a failure later fills a live region already there.
    const alerts = (html: string) => elements(html).filter(({ attrs }) => attrs.role === 'alert').map(({ tag, text }) => [tag, text]);
    expect([alerts(list(connections, 'loading')), alerts(list(connections)), alerts(list([]))]).toEqual([[], [['p', '']], [['p', '']]]);
  });
});

const landing = (landed: Record<string, string> | null, status: 'loading' | 'ready' | 'failed' = 'ready') =>
  renderToStaticMarkup(<Landing state={{ words: {}, providers: [oauth], status, landed: landed && { ...landed, url: 'https://app.test/done' } }} />);

describe('Landing', () => {
  test('a connect says so, by the provider’s name, as a status that can take focus', () => {
    expect(one(landing({ provider: 'kit', connected: 'c1' }), 'p')).toEqual({ tag: 'p', text: 'Kit is connected.',
      attrs: { 'data-slot': 'landing', 'data-state': 'connected', 'data-provider': 'kit', role: 'status', tabindex: '-1' } });
  });

  test('a refusal is an alert in the OAuth 2 sign-in’s words; a provider not listed is the service', () => {
    expect(one(landing({ provider: 'kit', error: 'rejected' }), 'p')).toMatchObject({ text: 'Kit refused the sign-in.', attrs: { 'data-state': 'refused', role: 'alert' } });
    expect(one(landing({ provider: 'other', error: 'denied' }), 'p').text).toBe('The service didn’t grant access.');
  });

  test('nothing without a landing, nor while the providers load', () => {
    expect([landing(null), landing({ provider: 'kit', connected: 'c1' }, 'loading')]).toEqual(['', '']);
  });
});

test('the screen renders on a server, before any effect, touching no browser global: the loading state', () => {
  expect(['window', 'document', 'location', 'history'].filter(name => name in globalThis)).toEqual([]);
  const html = renderToStaticMarkup(<Connect base={BASE} />);
  expect(elements(html).map(({ tag, attrs, text }) => [tag, attrs, text])).toEqual([['div', { 'data-slot': 'connect', 'data-state': 'loading' }, ''],
    ['div', { 'data-slot': 'connections', 'data-state': 'loading', tabindex: '-1' }, ''], ['p', { role: 'status' }, 'Loading…']]);
});

test('the hook gives the parts their state, and nothing more', () => {
  let state = {};
  function Probe() {
    state = useIntegrations(BASE);
    return null;
  }
  renderToStaticMarkup(<Probe />);
  expect(Object.keys(state).sort()).toEqual(['base', 'connect', 'connections', 'disconnect', 'landed', 'providers', 'status', 'words']);
});

test('the docs name every data-slot the parts draw, and no other', () => {
  const read = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8');
  const row = /^\| `data-slot` \|[^|]*\| (.*) \|$/mu.exec(read('../docs/modules/react.md'))?.[1] ?? '';
  const documented = [...row.matchAll(/`([a-z-]+)`/gu)].map(([, slot = '']) => slot);
  const drawn = [...new Set([...read('./react.tsx').matchAll(/data-slot="([a-z-]+)"/gu)].map(([, slot = '']) => slot))];
  expect(documented.toSorted()).toEqual(drawn.toSorted());
});
