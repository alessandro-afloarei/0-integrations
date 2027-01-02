# `react`

`0-integrations/react` provides an unstyled, accessible React connect screen backed by [`handler`](handler.md) and [`screen`](screen.md). React `^18.2.0 || ^19.0.0` is an optional peer dependency. Screens for your own team are in [`operations`](operations.md).

## Mount it

Render `<Connect>` on the page your handler's `returnTo` points to (`'use client'` is included, so Server Components can import it directly):

```tsx
import { Connect } from '0-integrations/react';

export default function Integrations() {
  return <Connect base="/api/integrations" />;
}
```

`<Connect>` renders the OAuth landing banner (cleaning query params from the URL), existing connections with inline disconnect confirmation (labeling `needs_reauth` or `unverified` states), and a form per configured provider.

## Style it

No CSS is shipped. Pass `className` to any component and style via data attributes (CSS or Tailwind `data-[state=...]:`):

| Attribute | On | Values |
|---|---|---|
| `data-slot` | each part | `connect`, `landing`, `connections`, `connection`, `connection-status`, `reconnect`, `confirm`, `connection-error`, `provider-form`, `field`, `field-help`, `field-error`, `consent`, `form-message` |
| `data-state` | `connect` / `provider-form` / `field` / `connections` / `connection` / `landing` | `loading`, `ready`, `failed`, `idle`, `submitting`, `refused`, `connected`, `empty`, `confirming`, `removing` |
| `data-health` | `connection` | `active`, `needs_reauth` |
| `data-provider` | `provider-form`, `connection`, `landing` | the entry's id |

## Words & custom layouts

Override any error code or `label:*` string from [`screen`](screen.md#words) via `words`, or compose `useIntegrations(base, { words })` with `<Landing>`, `<ConnectionList>`, and `<ProviderForm>`:

```tsx
'use client';
import { ConnectionList, Landing, ProviderForm, useIntegrations } from '0-integrations/react';

export function CrmIntegrations() {
  const state = useIntegrations('/api/integrations', { words: { 'label:connect': 'Connect {provider}' } });
  return (
    <section>
      <Landing state={state} />
      <ConnectionList state={state} className="divide-y" />
      {state.providers.filter(p => p.categories.includes('crm'))
        .map(p => <ProviderForm key={p.id} state={state} provider={p} className="grid gap-2" />)}
    </section>
  );
}
```

## Accessibility & OAuth notes

- Every input has a `<label>`, `aria-describedby`, and `aria-invalid`; secrets use `autocomplete="new-password"`; disconnect confirmation cancels on `Escape` and keeps focus with `aria-disabled`.
- Follow the two [`screen`](screen.md#the-oauth-2-start-is-a-plain-form) rules: never add `name` to submit buttons, and avoid `Referrer-Policy: no-referrer`.
