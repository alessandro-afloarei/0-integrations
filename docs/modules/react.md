# `react`

`0-integrations/react` provides an unstyled, accessible React connect screen backed by [`handler`](handler.md) and [`screen`](screen.md). React `^18.2.0 || ^19.0.0` is an optional peer dependency.

## Mount it

Render `<Connect>` on the page your handler's `returnTo` points to:

```tsx
import { Connect } from '0-integrations/react';

export default function Integrations() {
  return <Connect base="/api/integrations" />;
}
```

`<Connect>` renders:
1. The OAuth landing status banner (and strips query params from the URL).
2. Existing connections with inline disconnect confirmation.
3. A form for each provider configured on the handler.

The screen labels a key saved without a provider request as unverified. Customize `saved` and `label:unverified` in `words`. A `needs_reauth` warning takes precedence. Reconnecting a listed account keeps its name and position until a fresh list arrives.

The module starts with `'use client'`, so Server Components can import `<Connect>` directly and pass plain `base` and `words` props.

## Style it

No CSS is shipped. Pass `className` to any component and style via data attributes (works with plain CSS or Tailwind `data-[state=...]:`):

| Attribute | On | Values |
|---|---|---|
| `data-slot` | each part, and each piece holding words of its own | `connect`, `landing`, `connections`, `connection`, `connection-status`, `reconnect`, `confirm`, `connection-error`, `provider-form`, `field`, `field-help`, `field-error`, `consent`, `form-message` |
| `data-state` | `connect` | `loading`, `ready`, `failed` |
| | `provider-form` | `idle`, `submitting`, `refused`, `connected` |
| | `field` | `idle`, `refused` |
| | `connections` | `loading`, `failed`, `empty`, `idle` |
| | `connection` | `idle`, `confirming`, `removing` |
| | `landing` | `connected`, `refused` |
| `data-health` | `connection` | `active`, `needs_reauth` |
| `data-provider` | `provider-form`, `connection`, `landing` | the entry's id |

## Words

Override or translate any error code or `label:*` string from [`screen`](screen.md#words):

```tsx
<Connect base="/api/integrations" words={{ 'label:connect': 'Verbinden mit {provider}', denied: 'Bei {provider} abgebrochen.' }} />
```

## Your own layout

Compose `useIntegrations(base, { words })` with `<Landing>`, `<ConnectionList>`, and `<ProviderForm>`:

```tsx
'use client';
import { ConnectionList, Landing, ProviderForm, useIntegrations } from '0-integrations/react';

export function CrmIntegrations() {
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
```

## Accessibility & OAuth notes

- **Keyboard & screen readers:** Every input has a `<label>`, `aria-describedby` for help/errors, and `aria-invalid` on failure. Validation failures and status messages move focus predictably; disconnect confirmation supports `Escape` to cancel and uses `aria-disabled` while submitting so focus isn't lost. Secret inputs set `autocomplete="new-password"`.
- **OAuth form caveats:** Remember the two [`screen`](screen.md#the-oauth-2-start-is-a-plain-form) rules: never add `name` to submit buttons, and avoid `Referrer-Policy: no-referrer`.
- **Tests:** Markup (`src/react.test.tsx`) and user interaction flows (`src/react.dom.test.tsx`, happy-dom under `StrictMode`) cover double-submits, race conditions, landings, and focus handling.
