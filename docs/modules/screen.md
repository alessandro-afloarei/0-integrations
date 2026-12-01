# `screen`

`0-integrations/screen` is what a connect screen needs to talk to the [handler](handler.md), in any front end: a few
plain functions over `fetch` and one table of words. It has no dependency and touches no DOM, so it runs in any browser
bundle, and in a test with a stub `fetch`. The screen is drawn from the handler's providers list: the entries the app
configured, and the fields a person fills.

| Export | What it does |
|---|---|
| `listProviders(base, fetch?)` | `GET providers`: `ListedProvider[]`, each `{ id, name, categories, kind, fields, help? }` |
| `listConnections(base, fetch?)` | `GET connections`: `ListedConnection[]`, each `{ id, provider, kind, account }` |
| `connectKey(base, provider, data, fetch?)` | A key or token connect. `data` is the form's values by field name; each listed field goes as a secret or a plain value by its own mark, any other name is left out. `{ connection, account }` |
| `disconnect(base, id, fetch?)` | `DELETE connections/:id`, which revokes the grant where the entry declares a revoke: `{ gone: true }` |
| `readLanding(url)` | From the absolute URL of the page a connect lands on (`location.href`), the outcome, `{ connected?, error?, provider?, field? }`, and `url`, that URL without those four parameters, the app's own query kept as written. A landing names its `provider` and exactly one of `connected` and `error`; any other URL, an app's own `?error=` among them, is null |
| `controlOf(field)` | What an input needs from a listed field: `type` (`password` for a secret, `select` with its `options` for a choice, else `text`), `required`, and what a blank takes, a select's `selected` value or a text field's `placeholder`. A choice with no default lists `''` first, an empty option, so a required one is chosen, never sent as its first. A choice is never `optional`: it needs a selection or a default |
| `connectPath(base, provider)` | Where a connect posts: the `action` of an OAuth 2 start's form |
| `WORDS`, `wordsFor(code, options?)` | The line a person reads for each code |

`base` is the path, or the URL, the handler is mounted at, with no trailing slash and no query. A function that fetches
never throws for an answer: a refusal is `{ error, field? }`, the handler's code, `field` the field a person fills that
it is about. No answer at all is `network_failed`; an answer that is not the handler's (a 500 with no body, a page that
is no JSON) is `answer_invalid`, and so is a success of the wrong shape (a list that is no array, a connect with no
`connection`, a delete answered by anything but a 204) and any redirect: no request follows one, so a key is never sent
on. So a screen has one path for every outcome. In a browser the default `fetch` sends the session cookie on a relative `base`; an app passes its
own to add something to every request, such as a header, and a test passes a stub.

The handler acts only for its own origin: a connect or a delete whose `Origin` is not `baseUrl`'s is 403
`origin_refused`. The screen is therefore the app's own page, on the handler's origin. A page on another origin cannot
use it, by design.

## A screen with no framework

A provider's form as HTML, a key connect and a landing. `text` escapes what goes into the markup.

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
// A key or token form is sent by script, as JSON; an OAuth 2 form is left to the browser.
const sent = async (provider: ListedProvider, data: Record<string, string>) => {
  const done = await connectKey(base, provider, data);
  return wordsFor('error' in done ? done.error : 'connected', { provider: provider.name, kind: provider.kind });
};
const landed = readLanding(location.href);
if (landed) history.replaceState(null, '', landed.url);
// A landing is always an OAuth 2 sign-in's; its provider is the entry's id, its name the list's.
const named = 'error' in providers ? undefined : providers.find(({ id }) => id === landed?.provider)?.name;
const shown = landed && wordsFor(landed.error ?? 'connected', { provider: named, kind: 'oauth2' });
```

A key or token form keeps `method="post"` and its `action`, though a script sends it: a form with no method submits as a
GET to the page itself, which would put the key in the URL, the history and the server's logs. Without script it posts
a form, which the key connect refuses (415), and nothing leaks.

## The OAuth 2 start is a plain form

The start is no function here. The browser submits the form, follows the 303 to the provider's consent, and keeps the
cookie that binds the sign-in to it; a `fetch` cannot turn a 303 to another origin into a page change. Two traps:

- **The submit button has no `name`.** A named button posts its own value, which no listed field is: the start lands
  on `value_undeclared`.
- **A page served with `Referrer-Policy: no-referrer`.** Under some referrer policies a browser sends a form's POST with
  `Origin: null`, which the handler refuses (403 `origin_refused`), and the browser shows that JSON. Keep the default
  policy, or `strict-origin-when-cross-origin`, on the page that draws the form.

A start the handler refuses before it can land (no session any more, 401) shows the handler's JSON too, since the
browser follows the form itself.

## Words

`WORDS` holds an English line for every code the handler answers or lands on the screen's routes, for the screen's own
two, and for the lines a screen draws of its own, keyed `label:…` apart from every code (`label:connect` reads "Connect
{provider}"). `wordsFor(code, { provider, kind, words })` reads an app's own table over it, `<code>.<kind>` first (an OAuth 2
`rejected` reads "Kit refused the sign-in.", a key's "Kit refused this key or token. Check it and try again.", any other
"Kit refused these credentials. Check them and try again."), then the code, then `unknown`, and fills in `{provider}`
with the provider's name as its entry spells it, "the service" without one ("The service" where it starts the line). An
unknown code answers the generic line, never the code itself. Pass `kind` wherever the sign-in is known: a landing is
always an OAuth 2 sign-in's.

```ts
const words = { denied: 'Verbindung bei {provider} abgebrochen.', unknown: 'Etwas ist schiefgelaufen.' };
const line = wordsFor('denied', { provider: 'Linear', words }); // "Verbindung bei Linear abgebrochen."
```

The handler holds no words: they are the app's, in its own language.

A React app draws the whole screen from these with [`react`](react.md).
