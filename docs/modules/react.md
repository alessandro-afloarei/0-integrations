# `react`

`0-integrations/react` is the connect screen for a React app: the providers the [handler](handler.md) lists, a form for
each, the person's connections with a way to disconnect each, and what a connect that came back to the page says. It is
unstyled: plain HTML that your own classes, or selectors on its data attributes, style. Every request and every word goes
through [`screen`](screen.md); this layer only holds state and draws. React 18.2 or 19 is its one peer, and an optional
one: nothing else in the package needs React. The repository's tests run on React 19; the same interaction tests passed
against React 18.2 when run by hand. Its types accept the declarations, which name no type React 18.2's types lack.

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
- the person's connections, each by its provider's name and its account's, with its disconnect; rows that would still
  read the same (an entry that names no account, or two accounts of one name) add their place among them, oldest
  first: "Linear · 1", "Linear · 2";
- a form for each provider the handler lists, in the config's order.

While the lists load, the connections say "Loading…"; when a list cannot be read they show its words instead (an ended
session reads "Your session ended. Sign in again."), and the forms wait for the lists.

## Style it

No CSS, no `style` and no class of its own. Each part takes `className`, and marks what it is and the state it is in:

| Attribute | On | Values |
|---|---|---|
| `data-slot` | each part, and each piece holding words of its own | `connect`, `landing`, `connections`, `connection`, `confirm`, `connection-error`, `provider-form`, `field`, `field-help`, `field-error`, `consent`, `form-message` |
| `data-state` | `connect` | `loading`, `ready`, `failed` |
| | `provider-form` | `idle`, `submitting`, `refused`, `connected` |
| | `field` | `idle`, `refused` |
| | `connections` | `loading`, `failed`, `empty`, `idle` |
| | `connection` | `idle`, `confirming`, `removing` |
| | `landing` | `connected`, `refused` |
| `data-provider` | `provider-form`, `connection`, `landing` | the entry's id |

So `[data-slot="provider-form"][data-state="refused"]` in CSS, or `data-[state=refused]:` with Tailwind, styles a
refused form; `[data-provider="linear"]` adds Linear's own icon. A form is a `<form>` holding a `<fieldset>` named by the
provider, a `<label>` for each control, a `<select>` for a field with choices (an empty first option when it has no
default, so a required one is chosen) and a password field for a secret; a key or token form ends with its message line.
The connections hold a `<ul>` of rows, or one line while they load or are empty, and once read an alert line, empty
until a read fails: plain elements, reached through the part that holds them (`[data-slot="connections"] > ul`,
`[data-slot="connections"] > [role="alert"]:empty`). Lists that cannot be read again after a connect or a disconnect
stay as shown, the forms with them, the connection just made listed all the same, and the alert line says why; it is
the same live region from the first read on, so the words come into a region already on the page, once.

## Words

Every line comes from `wordsFor`. Pass your own table as `words`, one plain object, so a server component can pass it:

```tsx
<Connect base="/api/integrations" words={{ 'label:connect': 'Verbinden mit {provider}', denied: 'Bei {provider} abgebrochen.' }} />
```

Beside the codes, the parts draw the [`screen`](screen.md#words) table's labels: `label:loading`, `label:connect`,
`label:no_connections`, `label:disconnect`, `label:disconnect_confirm`, `label:disconnect_yes`,
`label:disconnect_keep`, and `label:disconnect_yes_named` and `label:disconnect_keep_named`, the names a screen reader
gives a confirmation's two buttons, its row's name in them; each is overridable the same way
(`'label:connect': 'Verbinden mit {provider}'`). A name holds its button's words: change both together.

## Your own layout

`useIntegrations(base, { words })` is the state `<Connect>` draws: `status` (`failed` only when the first read
fails), `error` when the last read failed, `providers`, `connections`, `landed` (the landing read from the page's URL,
which is then cleaned of the handler's parameters), and `connect` and `disconnect`, each reading the lists again once
done; a connect that succeeds adds a new connection to `connections` at once (a reconnect's row, or one disconnected
while it was sent, is left as it is for that read to settle), and a disconnect that succeeds takes its connection off
at once, both before that read answers, and its row is done removing whatever list you then pass. The parts take it as
`state`; `ConnectionList` says itself when the lists load or failed:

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
function: it is the form itself. A `connect` or `disconnect` of your own that rejects is read as the generic failure
(`unknown`), so the form or the row it froze always comes back.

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
`aria-invalid`. A key or token connect that is refused moves focus to that field, or to the form's message when the
refusal names no field; one that succeeds moves it to the message, a status line on the page from the start, so its
words are announced. While it is sent the form's fields are disabled. A landing's refusal marks its field, and the
landing, a status or an alert for an error, takes focus. A key the provider refused is the form's first secret field. A
secret field is `autocomplete="new-password"` and every other `off`, so a browser does not fill a login it saved for the
app into a provider's form. Disconnecting asks first, in the row, named by its account: a second button confirms, and
Keep or Escape goes back. While it runs, the confirm button keeps focus and is `aria-disabled`, ignoring presses (a
`disabled` button would lose focus to the page), Keep is disabled and Escape does nothing; then focus moves to the
connections, or back to the row's button with the refusal's words.

## Tested

The markup each part draws is read without a DOM (`src/react.test.tsx`); what a person does on it runs in
[happy-dom](https://github.com/capricorn86/happy-dom), on React's own root and `act`, against a stub of the handler
whose answers can be slow, refused, failed or out of order (`src/react.dom.test.tsx`). Each step runs in `act`, with no
timer. A console error, React's `act` warnings among them, fails a test. Those tests show that a key form sends once
however often it is pressed, its fields frozen until it answers; that a success is said in the status line, which takes
focus, clears the secret and lists the new connection at once, even when the lists cannot then be read, and once only,
while a reconnect leaves its row as it was and a connection disconnected meanwhile does not come back;
that a refusal marks and focuses its field, or the message when it names none; that a failed request leaves the form
usable; that an OAuth 2 form's submit is left to the browser, sent urlencoded (no `enctype`); that a read answering
late changes nothing, under `StrictMode` too, where the first mount's read answers after the second's; that lists
which cannot be read again stay as shown with one alert line, drawn empty once the lists are read, filled by the
failure, kept as the last row goes and emptied by a read that succeeds, the same node throughout; that a connect
answered once the screen is gone reads nothing more; that a landing is shown once, focused, and taken out of the URL,
under `StrictMode` too; and that a disconnect confirms, cancels with Keep or Escape back to its button, sends one
DELETE however often the confirm button is pressed, keeps that button `aria-disabled` rather than `disabled` while it
runs, ignores Escape then, and leaves focus on the list or the row's button, never on nothing.

Only a real browser shows the rest: whether a password manager leaves the secret fields alone; what a screen reader
announces, and in what order; and where focus goes when a control becomes disabled. By the HTML standard, a focused
control that becomes disabled (a form's fields while it is sent) loses focus to the page until the answer moves it back;
happy-dom keeps it there, so the tests check the confirm button's markup (`aria-disabled`, not `disabled`) rather than
the focus a browser would move. Nor does happy-dom apply a disabled `<fieldset>` to the controls inside it, so the tests
check that every control is inside the disabled one.
