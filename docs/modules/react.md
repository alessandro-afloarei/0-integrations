# `react`

`0-integrations/react` is the connect screen for a React app: the providers the [handler](handler.md) lists, a form for
each, the person's connections with a way to disconnect each, and what a connect that came back to the page says. It is
unstyled: plain HTML that your own classes, or selectors on its data attributes, style. Every request and every word goes
through [`screen`](screen.md); this layer only holds state and draws. React 18.2 or later is its one peer, and an
optional one: nothing else in the package needs React.

## Mount it

The page `returnTo` names, on the handler's origin:

```tsx
import { Connect } from '0-integrations/react';

export default function Integrations() {
  return <Connect base="/api/integrations" />;
}
```

`base` is where the handler is mounted, as in [`screen`](screen.md). `<Connect>` draws, in order:

- the landing, when the page is one a connect came back to: "Linear is connected.", or why it is not;
- the person's connections, each by its provider's name and its account's, with its disconnect;
- a form for each provider the handler lists, in the config's order.

While the lists load it shows "Loading…"; a list that cannot be read shows its words instead (an ended session reads
"Your session ended. Sign in again.").

## Style it

No CSS, no `style` and no class of its own. Each part takes `className`, and marks what it is and the state it is in:

| Attribute | On | Values |
|---|---|---|
| `data-slot` | each part and piece | `connect`, `landing`, `connections`, `connection`, `provider-form`, `field`, `field-help`, `field-error`, `consent`, `form-message` |
| `data-state` | `connect` | `loading`, `ready`, `failed` |
| | `provider-form` | `idle`, `submitting`, `refused`, `connected` |
| | `field` | `idle`, `refused` |
| | `connections` | `idle`, `empty` |
| | `connection` | `idle`, `confirming`, `removing` |
| | `landing` | `connected`, `refused` |
| `data-provider` | `provider-form`, `connection`, `landing` | the entry's id |

So `[data-slot="provider-form"][data-state="refused"]` in CSS, or `data-[state=refused]:` with Tailwind, styles a
refused form; `[data-provider="linear"]` adds Linear's own icon. A form is a `<form>` holding a `<fieldset>` named by the
provider, a `<label>` for each control, a `<select>` for a field with choices and a password field for a secret.

## Words

Every line comes from `wordsFor`. Pass your own table as `words`, one plain object, so a server component can pass it:

```tsx
<Connect base="/api/integrations" words={{ connect: 'Verbinden mit {provider}', denied: 'Bei {provider} abgebrochen.' }} />
```

Beside the codes of [`screen`](screen.md#words), the parts use `loading`, `connect`, `no_connections`, `disconnect`,
`disconnect_confirm`, `disconnect_yes` and `disconnect_keep`, each overridable the same way.

## Your own layout

`useIntegrations(base, { words })` is the state `<Connect>` draws: `status`, `error` when it failed, `providers`,
`connections`, `landed` (the landing read from the page's URL, which is then cleaned of the handler's parameters),
`refresh`, and `connect` and `disconnect`, each reading the lists again once done. The parts take it as `state`:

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

`connect(provider, data)` is the key or token connect, the form's values by field name. The OAuth 2 start is no
function: it is the form itself.

## Where it runs

The module begins with `'use client'`, so a server component imports `<Connect>` directly and passes it `base` and
`words`, both plain values. The lists are read in the browser once it mounts, with the session cookie: on a server, and
before the script runs, the screen is its loading state. It reads `location` and `history` only in effects, and no
router: the landing is read from `location.href` once and cleaned with `history.replaceState`.

Without script, an OAuth 2 form still works once its markup is on the page: it is a plain `<form method="post">` whose
`action` is the start, and the browser follows the handler's redirect to the provider. A key or token connect, a
disconnect and the lists need script. A key form still carries `method="post"` and its `action`, so without script it
posts a form, which the handler refuses (415), and the key never goes into a URL.

The two traps of the [OAuth 2 start](screen.md#the-oauth-2-start-is-a-plain-form) hold here too: the form's button has
no `name` (keep it so in your own forms), and the page that draws the form must not be served with
`Referrer-Policy: no-referrer`, under which a browser can send the form's POST with `Origin: null`, which the handler
refuses.

## Accessible as drawn

Each control has its label; a field's help and its error describe it (`aria-describedby`); a refused field is
`aria-invalid` and takes focus, or the form's message does when the refusal names no field. A key the provider refused
is the form's first secret field. The landing is a status, or an alert for an error, and takes focus. Disconnecting asks
first, in the row: a second button confirms, and Keep or Escape goes back.
