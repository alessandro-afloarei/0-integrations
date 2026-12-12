# `screen`

`0-integrations/screen` is a zero-dependency, framework-free client for talking to [`handler`](handler.md) from any browser UI (used under the hood by [`react`](react.md)).

## Exports

| Export | Purpose |
|---|---|
| `listProviders(base, fetch?)` | `GET /providers` → `ListedProvider[]` |
| `listConnections(base, fetch?)` | `GET /connections` → `ListedConnection[]` |
| `connectKey(base, provider, data, fetch?)` | Submits a key/token connect (`POST /connect/:id`) → `{ connection, account, unverified? }` |
| `disconnect(base, id, fetch?)` | `DELETE /connections/:id` → `{ gone: true }` |
| `readLanding(url)` | Parses `connected`/`error`/`provider`/`field` from `location.href` and returns a cleaned `url` (or `null`) |
| `controlOf(field)` | Maps a `ListedField` to input props (`type`: `text`/`password`/`select`, `required`, `options`, `selected`, `placeholder`) |
| `connectPath(base, provider)` | Returns the `POST` form `action` URL for an OAuth 2 connect |
| `WORDS`, `wordsFor(code, options?)` | Resolves user-facing messages and UI labels with `{provider}` interpolation |

Show saved keys with `unverified: true` as awaiting a check. On `connection_changed` during disconnect, keep the row and reload the list. A newer credential may have replaced the one the user saw.

Fetch functions never throw on HTTP/network errors: they return `{ error, field? }` (`network_failed`, `answer_invalid`, or the handler's error code) and refuse redirects. The page must be on the handler's origin (`Origin` check).

## A screen with no framework

```ts
import { connectKey, connectPath, controlOf, listProviders, readLanding, wordsFor, type ListedProvider } from '0-integrations/screen';

const base = '/api/integrations';
const text = (value = '') => value.replace(/[&<>"']/gu, char => `&#${String(char.codePointAt(0))};`);
const formOf = (provider: ListedProvider) => `<form method="post" action="${text(connectPath(base, provider))}">${provider.fields.map(field => {
  const control = controlOf(field);
  const input = control.type === 'select'
    ? `<select name="${text(control.name)}">${control.options.map(option => `<option${option === control.selected ? ' selected' : ''}>${text(option)}</option>`).join('')}</select>`
    : `<input name="${text(control.name)}" type="${control.type}" placeholder="${text(control.placeholder)}"${control.required ? ' required' : ''}>`;
  return `<label>${text(field.title)} ${input}</label><p>${text(field.help)}</p>`;
}).join('')}<p>${text(provider.help)}</p><button>Connect ${text(provider.name)}</button></form>`;

const providers = await listProviders(base);
const forms = 'error' in providers ? wordsFor(providers.error) : providers.map(formOf).join('');
// Key/token forms submit via script as JSON; OAuth 2 forms submit natively.
const sent = async (provider: ListedProvider, data: Record<string, string>) => {
  const done = await connectKey(base, provider, data);
  return wordsFor('error' in done ? done.error : 'connected', { provider: provider.name, kind: provider.kind });
};
const landed = readLanding(location.href);
if (landed) history.replaceState(null, '', landed.url);
const named = 'error' in providers ? undefined : providers.find(({ id }) => id === landed?.provider)?.name;
const shown = landed && wordsFor(landed.error ?? 'connected', { provider: named, kind: 'oauth2' });
```

Keep `method="post"` on key/token forms too so keys never end up in a URL if JavaScript hasn't loaded.

## The OAuth 2 start is a plain form

Submit OAuth 2 forms natively (not via `fetch`) so the browser follows the `303` redirect and stores the state cookie. Two gotchas:

- **No `name` on the submit button:** a named button posts an undeclared field (`value_undeclared`).
- **Don't serve the page with `Referrer-Policy: no-referrer`:** browsers may send `Origin: null`, which the handler rejects (`403 origin_refused`). Use the default policy or `strict-origin-when-cross-origin`.

## Words

`WORDS` holds default English strings for every handler/screen error code and `label:*` UI label. Override any key or localize with `wordsFor`:

```ts
const words = { denied: 'Verbindung bei {provider} abgebrochen.', unknown: 'Etwas ist schiefgelaufen.' };
const line = wordsFor('denied', { provider: 'Linear', words }); // "Verbindung bei Linear abgebrochen."
```

Lookup order: `<code>.<kind>` → `<code>` → `unknown`. Pass `kind` whenever known (landings are always `'oauth2'`). For React, see [`react`](react.md).
