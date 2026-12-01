# A reference app

This app mounts the handler at `/integrations` through a Node bridge (a request becomes a Web `Request` from the app's
own origin, its body streamed untouched; the answer is streamed back), and adds the one route the library leaves to the
app: calling an operation, which opens the connection for the person who owns it. It has no sign-in of its own: the
end-to-end suite passes a `user` that reads a header it sets, a stand-in for the app's session that a real app never
copies.

- `referenceApp(config, onError)` answers a Node request listener: `integrations(config).handler` for every route under
  `config.baseUrl` (the providers, the connects, the callback, the webhooks, the connections), and
  `POST /calls/:provider/:connection/:operation` beside it.
- The call route acts only on a request whose `Origin` is the app's own (403 `origin_refused`, as the handler's own
  changes), then asks `config.user(request)` (401 without a person), takes a declared operation only, never one of the
  client's own methods (`json`, `request`, `paginate`; 404 `operation_unknown`), and opens the connection with
  `open(entry, connection, owner)` (404 `connection_unknown` when it is missing or another person's). Its JSON body holds
  the operation's arguments, at most 1 MiB; a `bytes` argument comes as its base64 text. A paged operation answers every
  record as one list; a download streams its bytes, with the provider's length only while it counts them. A refused call
  answers through `errorResponse`: the error's code alone, never a provider's body.
- The bridge (`bridge(origin, handle, onError)`) builds each request's URL from the app's own origin, never its `Host`;
  passes the body on as the stream it is, so a webhook is verified over the bytes sent; streams the answer back, a
  download as its bytes arrive; closes the connection when a body was left unread, so an upload past a cap stops; and
  answers a bare 500 when the handler throws (an app's own `onDelivery` error among them, which makes the provider send
  the delivery again), handing the error to `onError` (`console.error` by default). The library's errors carry no secret.

This app is a wiring, not a product. A copy adds its own sign-in and tenants in `user`, a durable `ConnectionStore` and
`Keys` in place of the in-memory ones, and a limit on a paged call, whose records it collects in memory before it
answers.
