# A reference app

This app wires the library as the README tells you to, with no framework: one route starts a connect, one finishes it,
one calls an operation, one disconnects, one takes webhooks. The stores and the lock are the in-memory ones from
`0-integrations/testing`; put your database and your lock in their place. The end-to-end suite drives it over HTTP, as a
browser and a provider would.

- `GET /connect/:id` starts an OAuth 2 connect: the state and the PKCE verifier stay on the server, the state bound to
  the browser by an `HttpOnly`, `SameSite=Lax` cookie, and the answer is a redirect to the provider. Behind https the
  cookie is `__Host-state` (`Secure`, `Path=/`, no `Domain`): a sibling subdomain can set a cookie for its parent
  domain, and the prefix is the browser's promise that this host set this one. The plain name `state` is used only on
  http on loopback, where the suite runs. The client and its host's values
  come from the app's own `oauth` configuration, per entry: a client's secret goes only to the host the app registered
  it on, so the route reads nothing from the browser's query. `POST /connect/:id` connects a key
  or token entry from `{ secret, values }`. An entry that names `{appKey}` is given the app's own key from its
  `appKeys` configuration on every step, never from a request.
- `GET /callback/:id` finishes it: the state must match the cookie, and is used once; the answer clears the cookie. The
  query goes to `finishConnect` as `callback`, for an entry that keeps a value it carries. The secret is sealed and
  stored.
- `POST /connections/:connection/calls/:operation` calls an operation the entry declares, never one of the client's own
  methods (`json`, `request`, `paginate`), with a JSON body of its arguments; a paged one answers every record as one
  list. `DELETE /connections/:connection` revokes the grant where the entry declares a
  revoke, and forgets the connection.
- `POST /webhooks/:id` (or `GET`, for a handshake) answers a challenge, verifies the delivery and only then reports a
  repeat of its delivery id (`{ "duplicate": true }`), or, for a delivery that holds many events, of each event's id,
  in the list's order (`{ "duplicate": [true, false] }`).

Every route reads at most 1 MiB of body, the app's own choice (the library takes the cap as an argument): past it the
answer is 413, and a JSON body that does not parse is 400.

This app is a wiring, not a product. A copy adds what it leaves out:

- its own sign-in and tenants: here any caller holding a connection id can call or disconnect it, and every
  connection belongs to the one tenant `app`;
- durable stores, with an expiry, for what it keeps in memory: the connects in flight, the connections and the
  delivery ids it has seen;
- a delete in its secret store: `DELETE` here forgets the connection but leaves its sealed row, since the in-memory
  store has none;
- a limit on a paged call, whose records it collects in memory before it answers.

A refused call answers its status family with the error's code alone (`rejected` 401, `rate_limited` 429 with
`Retry-After`, `not_found` 404, the rest 502), never a provider's body. The app passes `fetch` only when its config
gives one: in production, none.
