# `errors`

`0-integrations/errors` defines coded errors that never include provider response bodies, credentials, or request URLs.

## Error classes

- **`ProviderHttpError`** — Carries `code` (`rejected`, `rate_limited`, `not_found`, `invalid_response`, `unavailable`, `request_failed`), HTTP `status` (or `null`), sanitized `detail` (or `null`), and `retryAfterMs` (wait in ms from `Retry-After` or declared entry wait headers/body fields, or `null`). A call the shared `pace` refused has `rate_limited`, `status` `null`, `detail` `paced`, and the wait the store answered as `retryAfterMs`.
  - **`outcome`** says what became of the call: see [below](#was-it-done).
  - **`requestId`** is what the provider calls the request, from the answer's header (`x-request-id`, `request-id` and the like), or `null`. Give it to the provider's support.
- **`GrantRevoked`** — Thrown when an OAuth grant is revoked or rejected on refresh (`invalid_grant`).
  - Note: providers that repeat `redirect_uri` on refresh also return `invalid_grant` if the redirect URI changed. Always pass the original `redirectUri` and treat `GrantRevoked` carefully before deleting connections.
- **`RefreshBusy`** — Thrown when another caller still holds the refresh lock after 5 seconds and no valid token is stored; retry later.
- **`ConnectionChanged`** — Thrown by [`disconnect`](handler.md#open-disconnect--lifecycle-helpers) when a token refresh or a reconnect saved a new grant while it ran. The connection is still there with that grant; call `disconnect` again.
- **`ConnectRequired`** — Thrown by an [agent's tool](tools.md#a-sign-in-that-is-missing) that was given a `connectUrl`, when a person has to connect the provider first. Carries `provider` (its name), `url` (your page), `outcome`, and in `cause` the provider's own refusal, if there was one.
- **`ApprovalRequired`** and **`ApprovalDenied`** — Thrown by a tool that [`toolApprovals`](approvals.md) guards, when a person has not said yes to the call, or said no. `ApprovalRequired` carries the `tool`, the `id` of the question and the `url` of your page. Nothing was sent.
- **`ResultBlocked`** — Thrown by a tool with [`hideValues`](hidden-values.md) when a result has something hidden and what exactly cannot be told. The call was made.
- **`SecretUnavailable`** — Thrown when the vault cannot unwrap a tenant key or decrypt a secret (for example a missing KEK version), or the store has a connection without its secret.

## Was it done?

A write that failed may still have been made: the provider created the contact, and its answer was lost. `error.outcome` tells the cases apart:

| `outcome` | What happened | Before you write again |
|---|---|---|
| `not_sent` | The call never reached the provider: it was down or not found, the call was given up before it left, the shared `pace` or the address guard stopped it, or its token could not be renewed. | Nothing |
| `refused` | The provider answered with a no, such as a `400`, a `404` or a `429`. | Mend the call, or wait |
| `unknown` | It was sent, and nothing says what became of it: a timeout, a lost connection, a `408`, a `5xx`, a redirect, or an answer that cannot be read. | Look whether it is there |

```ts
try {
  await api.contacts.create({ name });
} catch (error) {
  if (error instanceof ProviderHttpError && error.outcome === 'unknown') await lookFor(name); // yours
  else throw error;
}
```

- **`unknown` is said whenever it is not sure.** A `503` often means that nothing was done, and is `unknown` all the same.
- **A call that was tried again** is `unknown` once any of its attempts was, whatever the last answer said.
- **A write with an [`idempotencyKey`](client.md#a-write-that-is-made-once)** can be sent again with the same key instead of looking, for as long as the provider keeps it.
- **`GrantRevoked`, `RefreshBusy` and `SecretUnavailable`** have an `outcome` too, when a call ends with one. It is `unknown` where the token had to be renewed after a first request that may have been done.
- **An assistant** that calls a write through [`mcpHandler`](mcp.md) is told so in words when the outcome is `unknown`.

Map these codes to your own user-facing messages and reconnect flows (or use [`handler`](handler.md)'s `errorResponse` and [`screen`](screen.md)'s `wordsFor`).
