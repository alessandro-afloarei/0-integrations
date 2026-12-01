import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import type { Field } from './catalogue.js';
import { Connect, ConnectionList, Landing, ProviderForm } from './react.js';
import { wordsFor, type ListedConnection, type ListedProvider } from './screen.js';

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
    expect(controls(form(key)).map(({ attrs: { name, type, required, autocomplete } }) => [name, type, required, autocomplete]))
      .toEqual([['subdomain', 'text', '', undefined], ['apiKey', 'password', '', 'off']]);
    expect(controls(form(token)).map(({ attrs: { name, type, required } }) => [name, type, required])).toEqual([['clientId', 'password', ''], ['clientSecret', 'password', '']]);
  });

  test('every control has its label, its ids unique, and each id it is described by names an element there', () => {
    for (const html of [form(oauth), form(key), form(token), form(key, { provider: 'kit', error: 'rejected' })]) {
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
    const html = form(key, { provider: 'kit', error: 'rejected' }, { connect: 'Verbinden', 'rejected.key': '{provider} lehnt ab.' });
    expect([one(html, 'button').text, html.includes('Kit lehnt ab.')]).toEqual(['Verbinden', true]);
  });

  test('no style, and no class but the one passed', () => {
    for (const html of [form(oauth), form(key, { provider: 'kit', error: 'rejected' })]) expect(elements(html).filter(({ attrs }) => 'style' in attrs || 'class' in attrs)).toEqual([]);
    expect(elements(form(key, null, {}, 'mine')).filter(({ attrs }) => 'class' in attrs).map(({ tag, attrs }) => [tag, attrs.class])).toEqual([['form', 'mine']]);
  });
});

const connections: ListedConnection[] = [{ id: 'c1', provider: 'kit', kind: 'key', account: { id: 'a1', name: 'Acme' } },
  { id: 'c2', provider: 'gone', kind: 'oauth2', account: null }];
const list = (shown: readonly ListedConnection[]) => renderToStaticMarkup(<ConnectionList state={{ words: {}, providers: [key], connections: shown,
  disconnect: () => Promise.resolve({ gone: true as const }) }} />);

describe('ConnectionList', () => {
  test('lists each connection by its provider’s name and account, with its own disconnect button', () => {
    const html = list(connections);
    expect(one(html, 'ul').attrs['data-slot']).toBe('connections');
    expect(elements(html).filter(({ tag }) => tag === 'li').map(({ text, attrs }) => [attrs['data-slot'], attrs['data-provider'], attrs['data-state'], text]))
      .toEqual([['connection', 'kit', 'idle', 'Kit · Acme'], ['connection', 'gone', 'idle', 'gone']]);
    expect(elements(html).filter(({ tag }) => tag === 'button').map(({ attrs: { type }, text }) => [type, text]))
      .toEqual([['button', 'Disconnect Kit'], ['button', 'Disconnect gone']]);
    expect(elements(html).filter(({ attrs }) => 'style' in attrs || 'class' in attrs)).toEqual([]);
  });

  test('says when nothing is connected', () => {
    expect(one(list([]), 'p')).toMatchObject({ text: 'Nothing is connected yet.', attrs: { 'data-slot': 'connections', 'data-state': 'empty' } });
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
    ['p', { role: 'status' }, 'Loading…']]);
});
