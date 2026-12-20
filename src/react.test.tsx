// @vitest-environment happy-dom
import { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { Connect, ConnectionList, Landing, ProviderForm, useIntegrations } from './react.js';
import { connectKey, connectPath, controlOf, disconnect, listConnections, listProviders, readLanding, wordsFor, type ListedConnection, type ListedProvider } from './screen.js';

type El = { textContent: string | null; value: string; focus(): void; closest(s: string): El | null; querySelector(s: string): El | null; querySelectorAll(s: string): Iterable<El>; remove(): void; click(): void; dispatchEvent(e: object): boolean };
const page = globalThis as unknown as {
  document: { activeElement: El | null; body: { appendChild(el: El): void }; createElement(tag: string): El };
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
    expect(connectPath('/api/', oauthProvider)).toBe('/api/connect/lin');
    expect(readLanding('https://app.test/s?provider=lin&connected=c1&keep=1')).toEqual({ provider: 'lin', connected: 'c1', url: 'https://app.test/s?keep=1' });
    expect(readLanding('https://app.test/s?provider=lin&error=denied')).toMatchObject({ provider: 'lin', error: 'denied' });
    expect(readLanding('https://app.test/s')).toBeNull();
    expect(controlOf({ name: 'k', title: 'Key', secret: true })).toMatchObject({ type: 'password', required: true });
    expect(controlOf({ name: 'r', title: 'Region', choices: ['us', 'eu'], default: 'us' })).toMatchObject({ type: 'select', options: ['us', 'eu'], selected: 'us' });
    expect(wordsFor('label:connect', { provider: 'Acme', words: { 'label:connect': 'Link {provider}' } })).toBe('Link Acme');

    const stubFetch: typeof fetch = (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith('/providers')) return Promise.resolve(Response.json([keyProvider]));
      if (url.endsWith('/connections') && (!init?.method || init.method === 'GET')) return Promise.resolve(Response.json([{ id: 'c1', provider: 'acme', kind: 'key', account: { id: 'a1', name: 'Co' }, status: 'active', lastError: null, lastRefreshedAt: null }]));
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
    let connections: { id: string; provider: string; kind: 'key'; account: { id: string; name: string }; status: 'active' | 'needs_reauth'; lastError: string | null; lastRefreshedAt: string | null }[] = [];
    vi.stubGlobal('fetch', (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith('/providers')) return Promise.resolve(Response.json([keyProvider, oauthProvider]));
      if (url.endsWith('/connections') && (!init?.method || init.method === 'GET')) return Promise.resolve(Response.json(connections));
      if (url.endsWith('/connect/acme')) {
        connections = [{ id: 'c1', provider: 'acme', kind: 'key', account: { id: 'a1', name: 'Co' }, status: 'active', lastError: null, lastRefreshedAt: null }];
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

  test('Connect renders needs_reauth status, OAuth2 reconnect action (including fielded OAuth2), and heals on key reconnect', async () => {
    const fieldedOAuthProvider: ListedProvider = { id: 'shop', name: 'Shop', categories: ['crm'], kind: 'oauth2', fields: [{ name: 'site', title: 'Site' }] };
    let connections: ListedConnection[] = [
      { id: 'c-oauth', provider: 'lin', kind: 'oauth2', account: { id: 'a1', name: 'Team' }, status: 'needs_reauth', lastError: 'grant_revoked', lastRefreshedAt: null },
      { id: 'c-shop', provider: 'shop', kind: 'oauth2', account: { id: 'a3', name: 'Store' }, status: 'needs_reauth', lastError: 'grant_revoked', lastRefreshedAt: null },
      { id: 'c-key', provider: 'acme', kind: 'key', account: { id: 'a2', name: 'Co' }, status: 'needs_reauth', lastError: 'rejected', lastRefreshedAt: null },
    ];
    vi.stubGlobal('fetch', (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith('/providers')) return Promise.resolve(Response.json([keyProvider, oauthProvider, fieldedOAuthProvider]));
      if (url.endsWith('/connections') && (!init?.method || init.method === 'GET')) return Promise.resolve(Response.json(connections));
      if (url.endsWith('/connect/acme')) {
        connections = connections.map(c => (c.id === 'c-key' ? { ...c, status: 'active' as const, lastError: null } : c));
        return Promise.resolve(Response.json({ connection: 'c-key', account: { id: 'a2', name: 'Co' } }, { status: 201 }));
      }
      return Promise.resolve(new Response(null, { status: 404 }));
    });

    const host = page.document.createElement('div');
    page.document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => { root.render(<Connect base="/api" />); await Promise.resolve(); });
    expect(host.textContent).toContain('Needs reconnection');
    expect(host.textContent).toContain('Reconnect Linear · Team');
    expect(host.querySelector('form[data-slot="reconnect"][action="/api/connect/lin?reconnect=c-oauth"]')).not.toBeNull();
    expect(host.querySelector('form[data-slot="reconnect"][action="/api/connect/shop?reconnect=c-shop"]')).not.toBeNull();
    expect(host.querySelector('li[data-provider="lin"][data-health="needs_reauth"]')).not.toBeNull();

    // Entering disconnect confirmation hides the reconnect action so removal and reconnect cannot race
    const disconnectOAuth = [...host.querySelectorAll('li[data-provider="lin"] button')].find(b => b.textContent?.includes('Disconnect'));
    await act(async () => { disconnectOAuth?.click(); await Promise.resolve(); });
    expect(host.querySelector('li[data-provider="lin"] form[data-slot="reconnect"]')).toBeNull();
    const keepBtn = [...host.querySelectorAll('li[data-provider="lin"] button')].find(b => b.textContent === 'Keep');
    await act(async () => { keepBtn?.click(); await Promise.resolve(); });
    expect(host.querySelector('li[data-provider="lin"] form[data-slot="reconnect"]')).not.toBeNull();

    const input = host.querySelector('input[type="password"]');
    const form = input?.closest('form');
    await act(async () => {
      if (input) input.value = 'fresh-key';
      form?.dispatchEvent(new page.Event('submit', { bubbles: true, cancelable: true }));
      await Promise.resolve();
    });
    expect(host.querySelector('li[data-provider="acme"][data-health="active"]')).not.toBeNull();
    act(() => { root.unmount(); });
    host.remove();
  });
});

describe('connection list races', () => {
  const first: ListedConnection = { id: 'c1', provider: 'acme', kind: 'key', account: { id: 'a1', name: 'Co' }, status: 'active', lastError: null, lastRefreshedAt: null };
  const second = { ...first, id: 'c2', account: { id: 'a2', name: 'Team' } };
  const settle = (step: () => void) => act(() => { step(); return Promise.resolve(); });
  let root: ReturnType<typeof createRoot> | undefined;
  let host: El;

  afterEach(() => {
    act(() => { root?.unmount(); });
    host.remove();
  });

  function Custom({ base }: { base: string }) {
    const state = useIntegrations(base);
    return <><ConnectionList state={state} /><ProviderForm state={state} provider={keyProvider} /></>;
  }
  async function mount(rows: ListedConnection[] | null, screen = <Connect base="/api" />) {
    const pending: ((response: Response) => void)[] = [];
    let initial = rows !== null;
    vi.stubGlobal('fetch', (url: string) => {
      if (url.endsWith('/providers')) return Promise.resolve(Response.json([keyProvider]));
      if (initial && url.endsWith('/connections')) {
        initial = false;
        return Promise.resolve(Response.json(rows));
      }
      return new Promise<Response>(resolve => pending.push(resolve));
    });
    host = page.document.createElement('div');
    page.document.body.appendChild(host);
    root = createRoot(host);
    await settle(() => root?.render(screen));
    return pending;
  }
  const submit = () => settle(() => host.querySelector('form')?.dispatchEvent(new page.Event('submit', { bubbles: true, cancelable: true })));
  async function remove() {
    await settle(() => host.querySelector('li button')?.click());
    await settle(() => host.querySelector('li button')?.click());
  }
  const names = () => [...host.querySelectorAll('li > button')].map(button => button.textContent);

  test('a reconnect preserves the listed name and order when the refresh fails', async () => {
    const pending = await mount([first, second]);
    await submit();
    await settle(() => pending.shift()?.(Response.json({ connection: first.id, account: { id: 'a1', name: 'Renamed' } })));
    await settle(() => pending.shift()?.(Response.json({ error: 'network_failed' }, { status: 500 })));
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(wordsFor('network_failed'));
    expect(names()).toEqual(['Disconnect Acme · Co', 'Disconnect Acme · Team']);
  });

  test('a stale reconnect and a stale list response cannot restore a removed row', async () => {
    const pending = await mount([first]);
    await submit();
    expect(host.querySelector('button[type="submit"][aria-disabled="true"]')).not.toBeNull();
    await submit();
    expect(pending).toHaveLength(1);
    await remove();
    const [connect, disconnect] = pending.splice(0);
    await settle(() => disconnect?.(new Response(null, { status: 204 })));
    await settle(() => connect?.(Response.json({ connection: first.id, account: first.account })));
    expect(host.querySelector('button[type="submit"][aria-disabled]')).toBeNull();
    expect(names()).toEqual([]);
    expect(pending).toHaveLength(1);
    await settle(() => pending.shift()?.(Response.json([first])));
    expect(names()).toEqual([]);
    expect(page.document.activeElement).toBe(host.querySelector('[data-slot="connections"]'));
  });

  test('a saved key remains usable after a failed reload and does not hide a reauth warning', async () => {
    const pending = await mount([{ ...first, unverified: true, status: 'needs_reauth' }]);
    await submit();
    await settle(() => pending.shift()?.(Response.json({ connection: second.id, account: second.account, unverified: true })));
    await settle(() => pending.shift()?.(Response.json({}, { status: 500 })));
    expect(host.querySelector('[data-slot="form-message"]')?.textContent).toBe('Acme key saved. The provider has not verified it.');
    expect([...host.querySelectorAll('[data-slot="connection-status"]')].map(el => el.textContent)).toEqual(['Needs reconnection', 'Key not verified']);
    expect(names()).toEqual(['Disconnect Acme · Co', 'Disconnect Acme · Team']);
  });

  test.each([{ Screen: Connect }, { Screen: Custom }])('changing base in $Screen.name isolates pending mutations, fields and focus', async ({ Screen }) => {
    const pending = await mount([first], <Screen base="/api" />);
    await submit();
    await remove();
    await settle(() => root?.render(<Screen base="/other" />));
    expect(names()).toEqual([]);
    expect(pending).toHaveLength(3);
    const [connect, disconnect, read] = pending.splice(0);
    await settle(() => read?.(Response.json([first])));
    const input = host.querySelector('input');
    if (!input) throw new Error('Missing API key input');
    input.value = 'new-key';
    input.focus();
    await settle(() => connect?.(Response.json({ connection: second.id, account: second.account })));
    await settle(() => disconnect?.(new Response(null, { status: 204 })));
    expect(names()).toEqual(['Disconnect Acme · Co']);
    expect(host.querySelector('[data-slot="form-message"]')?.textContent).toBe('');
    expect(input.value).toBe('new-key');
    expect(host.querySelector('form[data-state="idle"] input')).toBe(input);
    expect(page.document.activeElement).toBe(input);
    expect(pending).toHaveLength(0);
  });

  test('unmounted mutations cannot start another read', async () => {
    const pending = await mount([first]);
    await submit();
    await remove();
    expect(pending).toHaveLength(2);
    await settle(() => { root?.unmount(); root = undefined; });
    const [connect, disconnect] = pending.splice(0);
    await settle(() => connect?.(Response.json({ connection: first.id, account: first.account })));
    await settle(() => disconnect?.(new Response(null, { status: 204 })));
    expect(pending).toHaveLength(0);
  });

  test('Strict Mode ignores the earlier mount and numbers only the repeated names', async () => {
    const pending = await mount(null, <StrictMode><Connect base="/api" /></StrictMode>);
    expect(pending).toHaveLength(2);
    await settle(() => pending.pop()?.(Response.json([first, second, { ...first, id: 'c3' }])));
    await settle(() => pending.pop()?.(Response.json([first])));
    expect(names()).toEqual(['Disconnect Acme · Co · 1', 'Disconnect Acme · Team', 'Disconnect Acme · Co · 2']);
  });
});
