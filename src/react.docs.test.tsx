import { expect, test } from 'vitest';
import { Connect, ConnectionList, Landing, ProviderForm, useIntegrations } from './react.js';

// Every React code example of README.md and docs/, as written, each in its own function, as src/docs.types.test.ts holds
// the others: JSX needs a .tsx file, and one named apart, since a .ts file of the same name hides it from TypeScript.
// Never called: the types are the test.

// README.md › Draw the connect screen, and docs/modules/react.md › Mount it.
function Integrations() {
  return <Connect base="/api/integrations" />;
}

// docs/modules/react.md › Words.
function reactWords() {
  return <Connect base="/api/integrations" words={{ connect: 'Verbinden mit {provider}', denied: 'Bei {provider} abgebrochen.' }} />;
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
