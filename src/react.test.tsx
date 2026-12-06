// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { Connect, ConnectionList, Landing, ProviderForm, useIntegrations } from './react.js';
import { connectKey, connectPath, controlOf, disconnect, listConnections, listProviders, readLanding, wordsFor, type ListedProvider } from './screen.js';

type El = { textContent: string | null; value: string; closest(s: string): El | null; querySelector(s: string): El | null; querySelectorAll(s: string): Iterable<El>; remove(): void; click(): void; dispatchEvent(e: object): boolean };
const page = globalThis as unknown as {
  document: { body: { appendChild(el: El): void }; createElement(tag: string): El };
  Event: new (type: string, init?: { bubbles?: boolean; cancelable?: boolean }) => object;
  IS_REACT_ACT_ENVIRONMENT: boolean;
};
page.IS_REACT_ACT_ENVIRONMENT = true;

const keyProvider: ListedProvider = { id: 'acme', name: 'Acme', categories: ['crm'], kind: 'key', fields: [{ name: 'apiKey', title: 'API key', secret: true }] };
const oauthProvider: ListedProvider = { id: 'lin', name: 'Linear', categories: ['tasks'], kind: 'oauth2', fields: [], help: 'Read issues' };

afterEach(() => { vi.unstubAllGlobals(); });

describe('screen helpers', () => {
  test('URL paths, landing params, controls, words & HTTP actions', async () => {
    expect(connectPath('/api', oauthProvider)).toBe('/api/connect/lin');
    expect(readLanding('https://app.test/s?provider=lin&connected=c1&keep=1')).toEqual({ provider: 'lin', connected: 'c1', url: 'https://app.test/s?keep=1' });
    expect(readLanding('https://app.test/s?provider=lin&error=denied')).toMatchObject({ provider: 'lin', error: 'denied' });
    expect(readLanding('https://app.test/s')).toBeNull();
    expect(controlOf({ name: 'k', title: 'Key', secret: true })).toMatchObject({ type: 'password', required: true });
    expect(controlOf({ name: 'r', title: 'Region', choices: ['us', 'eu'], default: 'us' })).toMatchObject({ type: 'select', options: ['us', 'eu'], selected: 'us' });
    expect(wordsFor('label:connect', { provider: 'Acme', words: { 'label:connect': 'Link {provider}' } })).toBe('Link Acme');

    const stubFetch: typeof fetch = (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith('/providers')) return Promise.resolve(Response.json([keyProvider]));
      if (url.endsWith('/connections') && (!init?.method || init.method === 'GET')) return Promise.resolve(Response.json([{ id: 'c1', provider: 'acme', kind: 'key', account: { id: 'a1', name: 'Co' } }]));
      if (url.endsWith('/connect/acme')) return Promise.resolve(Response.json({ connection: 'c1', account: { id: 'a1', name: 'Co' } }, { status: 201 }));
      if (url.endsWith('/connections/c1') && init?.method === 'DELETE') return Promise.resolve(new Response(null, { status: 204 }));
      return Promise.resolve(new Response(null, { status: 404 }));
    };
    expect(await listProviders('/api', stubFetch)).toEqual([keyProvider]);
    expect(await listConnections('/api', stubFetch)).toMatchObject([{ id: 'c1' }]);
    expect(await connectKey('/api', keyProvider, { apiKey: 'k1' }, stubFetch)).toMatchObject({ connection: 'c1' });
    expect(await disconnect('/api', 'c1', stubFetch)).toEqual({ gone: true });
  });
});

describe('react components & useIntegrations', () => {
  test('SSR renders Connect and custom layout components cleanly', () => {
    expect(renderToStaticMarkup(<Connect base="/api" words={{ 'label:connect': 'Link {provider}' }} />)).toContain('Loading');
    function Custom() {
      const state = useIntegrations('/api');
      return <section><Landing state={state} /><ConnectionList state={state} />{state.providers.map(p => <ProviderForm key={p.id} state={state} provider={p} />)}</section>;
    }
    expect(renderToStaticMarkup(<Custom />)).toContain('<section>');
  });

  test('Connect mounts, loads lists, connects key provider, and disconnects', async () => {
    let connections: { id: string; provider: string; kind: 'key'; account: { id: string; name: string } }[] = [];
    vi.stubGlobal('fetch', (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith('/providers')) return Promise.resolve(Response.json([keyProvider, oauthProvider]));
      if (url.endsWith('/connections') && (!init?.method || init.method === 'GET')) return Promise.resolve(Response.json(connections));
      if (url.endsWith('/connect/acme')) {
        connections = [{ id: 'c1', provider: 'acme', kind: 'key', account: { id: 'a1', name: 'Co' } }];
        return Promise.resolve(Response.json({ connection: 'c1', account: { id: 'a1', name: 'Co' } }, { status: 201 }));
      }
      if (url.endsWith('/connections/c1') && init?.method === 'DELETE') {
        connections = [];
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      return Promise.resolve(new Response(null, { status: 404 }));
    });

    const host = page.document.createElement('div');
    page.document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => { root.render(<Connect base="/api" />); await Promise.resolve(); });
    expect(host.textContent).toContain('Acme');
    expect(host.textContent).toContain('Linear');
    expect(host.textContent).toContain('Nothing is connected yet.');

    const input = host.querySelector('input[type="password"]');
    expect(input).not.toBeNull();
    const form = input?.closest('form');
    await act(async () => {
      if (input) input.value = 'secret-key';
      form?.dispatchEvent(new page.Event('submit', { bubbles: true, cancelable: true }));
      await Promise.resolve();
    });
    expect(host.textContent).toContain('Acme · Co');

    const buttons = [...host.querySelectorAll('button')];
    const disconnectBtn = buttons.find(b => b.textContent?.includes('Disconnect'));
    await act(async () => { disconnectBtn?.click(); await Promise.resolve(); });
    const confirmBtn = [...host.querySelectorAll('button')].find(b => b.textContent === 'Disconnect');
    await act(async () => { confirmBtn?.click(); await Promise.resolve(); });
    expect(host.textContent).toContain('Nothing is connected yet.');
    act(() => { root.unmount(); });
    host.remove();
  });
});
