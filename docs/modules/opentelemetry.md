# `opentelemetry`

Every call the library makes to a provider can be seen: whose connection it was for, what it asked, each try, how each was answered and how long it took. `onCall` tells your app of each call, and `callSpans` (`0-integrations/opentelemetry`) turns what it is told into OpenTelemetry traces.

```ts
import { integrations } from '0-integrations/handler';
import { callSpans } from '0-integrations/opentelemetry';

export const app = integrations({ /* ... */ onCall: callSpans() });
```

It needs OpenTelemetry's API as a peer, which an app that sends traces has already: `npm install @opentelemetry/api`. Where the traces go is set up in your app, as for the rest of it. `callSpans(tracer)` takes a tracer of your own.

A call that was rate-limited once then looks like this, inside the trace of the request or job that made it:

```
nightly job                          1,420 ms
├─ hubspot sign_in                     210 ms   the token had run out
│  └─ POST                             210 ms   200
└─ hubspot contacts.get              1,200 ms
   ├─ GET /crm/v3/objects/contacts/{id}  80 ms   429
   └─ GET /crm/v3/objects/contacts/{id} 110 ms   200, resend 1
```

- **The call's span** is named after the provider and the operation. It has `integrations.provider`, `.operation`, `.purpose`, `.connection_id`, `.tenant_id`, `.owner_id`, and where there is one `.actor` and the provider's `.request_id`. A call that failed is marked as an error with its [code](errors.md) in `error.type`, and the provider's own code in `integrations.error_detail`.
- **Each request under it** follows OpenTelemetry's conventions for HTTP clients: `http.request.method`, `http.response.status_code`, `server.address`, `url.template`, and `http.request.resend_count` from the second one on. A request that got no answer has `no_answer` in `error.type`. A call your own `signal` ended is no error, and has `integrations.aborted`. The full address is left out on purpose: it can name a person.
- **A call outside any trace,** such as one of the [sync worker](sync.md#syncworker), begins one of its own.

## Without OpenTelemetry: `onCall`

`onCall` is an option of [`integrations`](handler.md#the-config) and of [`client`](client.md#options). Give it a function of your own to write a log line or to count:

```ts
onCall: ({ provider, operation, status, errorCode, durationMs, requests, connectionId }) => {
  log.info({ provider, operation, status, errorCode, durationMs, tries: requests.length, connectionId });
},
```

| Field | What it is |
|---|---|
| `provider`, `operation` | The entry's id, and its name for the call, such as `contacts.get`. `operation` is `null` for a [raw call](client.md#raw-calls). |
| `kind` | `read`, `write` or `delete`: what the entry says the call can do, and for a raw call by its method. |
| `method`, `path` | `path` is as the entry declares it, `/contacts/{id}`, and `null` for a raw call. |
| `startedAt`, `durationMs` | When the call began, in milliseconds since 1970, and how long it took, with every wait between its requests. |
| `status` | The status the last request was answered with, or `null` when it was not, or when nothing was sent. |
| `errorCode`, `detail`, `requestId` | As on the [error](errors.md) the call ended with. `errorCode` is `null` for a call that worked, and for a `404` where the operation answers `null` for it. It is `aborted` when your own `signal` ended the call. When the token could not be renewed, `detail` and `requestId` are `null`. |
| `requests` | Each request the call took, as `{ method, host, startedAt, durationMs, status }`: the tries, the redirects it followed, and the repeat with a renewed token. Empty when nothing was sent. `durationMs` is the time until the answer began. |
| `connectionId`, `tenantId`, `ownerId` | Whose call it was. Only from `integrations`. `connectionId` is `null` while a connection is being made. |
| `purpose` | Only from `integrations`: `call` for your own calls, `sync` for those of the [sync worker](sync.md#syncworker), `sign_in` for those the library makes to exchange, renew or give back a token and to ask whose account it is. Each of those is one request, judged by its status alone, without `detail` or `requestId`. |
| `actor` | Only from `integrations`: who makes the calls, as you named them to `app.open`, or `null`. |

- **It never holds what was sent or answered:** no argument, header, address, record or token.
- **It is called once, when the call has ended.** A list calls it for each page. A download ends when its answer begins, before you read it.
- **It is about the exchange with the provider.** An answer that arrived and is [not as declared](client.md#records-that-are-not-as-declared) still counts as one that worked.
- **What it throws is ignored,** and the call does not wait for it. It runs for every call, so keep it short: collect and write in batches if you store them.
- **The modules with a client of their own,** such as [`exa`](exa.md) or [`lusha`](lusha.md), do not take it.
