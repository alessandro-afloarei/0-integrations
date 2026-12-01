import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vitest';
import { Connect, ConnectionList, Landing, ProviderForm, useIntegrations } from './react.js';

// Every React code example of README.md and docs/, as written, each in its own function, as src/docs.types.test.ts holds
// the others: JSX needs a .tsx file, and one named apart, since a .ts file of the same name hides it from TypeScript.
// The types are the test; the layout example is also drawn in each state its hook can be in.
const hook = vi.hoisted((): { state: unknown } => ({ state: undefined }));
vi.mock('./react.js', async original => ({ ...await original<typeof import('./react.js')>(), useIntegrations: () => hook.state }));

// README.md › Draw the connect screen, and docs/modules/react.md › Mount it.
function Integrations() {
  return <Connect base="/api/integrations" />;
}

// docs/modules/react.md › Words.
function reactWords() {
  return <Connect base="/api/integrations" words={{ 'label:connect': 'Verbinden mit {provider}', denied: 'Bei {provider} abgebrochen.' }} />;
}

// docs/modules/react.md › Your own layout.
function CrmIntegrations() {
  const state = useIntegrations('/api/integrations');
  return (
    <section>
      <Landing state={state} />
      <h2>Connected</h2>
      <ConnectionList state={state} className="divide-y" />
      <h2>Add a CRM</h2>
      {state.providers.filter(provider => provider.categories.includes('crm'))
        .map(provider => <ProviderForm key={provider.id} state={state} provider={provider} className="grid gap-2" />)}
    </section>
  );
}

test('every React docs example compiles', () => {
  expect([Integrations, reactWords, CrmIntegrations].every(example => typeof example === 'function')).toBe(true);
});

test('the layout example says what each state is, never that nothing is connected before the lists are read', () => {
  const crm = { id: 'kit', name: 'Kit', categories: ['crm'], kind: 'key', fields: [{ name: 'apiKey', title: 'API key', secret: true }] } as const;
  const drawn = (lists: Partial<ReturnType<typeof useIntegrations>>) => {
    hook.state = { status: 'ready', providers: [], connections: [], base: '/api/integrations', words: {}, landed: null,
      connect: () => Promise.resolve({ error: 'unused' }), disconnect: () => Promise.resolve({ gone: true }), ...lists };
    return renderToStaticMarkup(<CrmIntegrations />).replaceAll(/<[^>]*>/gu, '|').split('|').filter(Boolean);
  };
  expect([drawn({ status: 'loading' }), drawn({ status: 'failed', error: 'unauthenticated' }), drawn({}),
    drawn({ providers: [crm], connections: [{ id: 'c1', provider: 'kit', kind: 'key', account: { id: 'a1', name: 'Acme' } }] })]).toEqual([
    ['Connected', 'Loading…', 'Add a CRM'],
    ['Connected', 'Your session ended. Sign in again.', 'Add a CRM'],
    ['Connected', 'Nothing is connected yet.', 'Add a CRM'],
    ['Connected', 'Kit · Acme', 'Disconnect Kit · Acme', 'Add a CRM', 'Kit', 'API key', 'Connect Kit']]);
});
