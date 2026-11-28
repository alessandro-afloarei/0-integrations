# A reference app

This app wires the library as the README tells you to, with no framework: one route starts a connect, one finishes it,
one calls an operation, one disconnects, one takes webhooks. The stores and the lock are the in-memory ones from
`0-integrations/testing`; put your database and your lock in their place. The end-to-end suite drives it over HTTP, as a
browser and a provider would.

- `GET /connect/:id` starts an OAuth 2 connect: the state and the PKCE verifier stay on the server, the state bound to
  the browser by an `HttpOnly` cookie, and the answer is a redirect to the provider. The client and its host's values
  come from the app's own `oauth` configuration, per entry: a client's secret goes only to the host the app registered
  it on, so the route reads nothing from the browser's query. `POST /connect/:id` connects a key
  or token entry from `{ secret, values }`.
- `GET /callback/:id` finishes it: the state must match the cookie, and is used once. The secret is sealed and stored.
- `POST /connections/:connection/calls/:operation` calls an operation the entry declares, never one of the client's own
  methods (`json`, `request`, `paginate`), with a JSON body of its arguments; a paged one answers every record as one
  list. `DELETE /connections/:connection` revokes the grant where the entry declares a
  revoke, and forgets the connection.
- `POST /webhooks/:id` (or `GET`, for a handshake) answers a challenge, verifies the delivery and only then reports a
  repeat of its delivery id.

Every route reads at most 1 MiB of body, the app's own choice (the library takes the cap as an argument): past it the
answer is 413, and a JSON body that does not parse is 400.

A refused call answers its status family with the error's code alone (`rejected` 401, `rate_limited` 429 with
`Retry-After`, `not_found` 404, the rest 502), never a provider's body. The app passes `fetch` only when its config
gives one: in production, none.
