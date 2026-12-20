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

- Fetch functions never throw on HTTP/network errors: they return `{ error, field? }` (`network_failed`, `answer_invalid`, or the handler's error code) and refuse redirects. The page must share the handler's origin.
- Show `unverified: true` keys as awaiting a check; on `connection_changed` during disconnect, keep the row and reload the list.

## Framework-free usage

```ts
import { connectKey, connectPath, controlOf, listProviders, readLanding, wordsFor } from '0-integrations/screen';

const base = '/api/integrations';
const providers = await listProviders(base);
// Render fields with controlOf(field); OAuth 2 forms POST natively to connectPath(base, provider).
// Key/token forms keep method="post" (so secrets never leak into URLs) and submit via connectKey():
const result = await connectKey(base, provider, formData);
const message = wordsFor('error' in result ? result.error : 'connected', { provider: provider.name, kind: provider.kind });

// On returnTo landing:
const landed = readLanding(location.href);
if (landed) history.replaceState(null, '', landed.url);
```

## The OAuth 2 start is a plain form

Submit OAuth 2 forms natively (not via `fetch`) so the browser follows the `303` redirect and sets the state cookie:

- **No `name` on the submit button:** a named button posts an undeclared field (`value_undeclared`).
- **Avoid `Referrer-Policy: no-referrer`:** browsers may send `Origin: null`, which the handler rejects (`403 origin_refused`). Use the default policy or `strict-origin-when-cross-origin`.

## Words

`WORDS` holds default English strings for every error code and `label:*` UI label. Lookup order: `<code>.<kind>` → `<code>` → `unknown`.

```ts
const words = { denied: 'Verbindung bei {provider} abgebrochen.', unknown: 'Etwas ist schiefgelaufen.' };
const line = wordsFor('denied', { provider: 'Linear', words });
```

For React components, see [`react`](react.md).
