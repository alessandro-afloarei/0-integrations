# Reference app

A minimal Node HTTP server that mounts `0-integrations/handler` at `/integrations` and exposes a route to call declared operations. The `e2e/` suite runs against this app.

> [!WARNING]
> Wiring example only — not production-ready. It uses a test-header stand-in for `user()` and in-memory stores.

## Exports

- **`referenceApp(config, onError)`** — Returns a Node request listener serving:
  - All `integrations(config).handler` routes under `config.baseUrl` (providers, connect, callback, webhooks, connections).
  - `POST /calls/:provider/:connection/:operation` — Calls a declared operation for the signed-in user.
- **`bridge(origin, handle, onError)`** — Converts a Node `IncomingMessage`/`ServerResponse` to a Web `Request`/`Response`:
  - Uses `origin` + request path (never trusts `Host`) and rejects `//host` targets with `400`.
  - Streams request and response bodies untouched (required for raw-byte webhook verification and downloads).
  - Closes connections when an upload body is left unread past a cap.
  - Returns a bare `500` on uncaught errors and forwards them to `onError` (`console.error` by default).

## Call route rules (`POST /calls/:provider/:connection/:operation`)

- Enforces same-origin `Origin` header (`403 origin_refused`) and session via `config.user(request)` (`401`).
- Allows declared operations only (`404 operation_unknown` for client methods like `json` or `request`).
- Opens the connection with `open(entry, connection, owner)` (`404 connection_unknown` if missing or another user's).
- Accepts a JSON body up to 1 MiB (`bytes` args encoded as base64).
- Collects paged results into a JSON array, streams downloads directly, and maps errors through `errorResponse`.

## Adapting for production

Replace the test `user` hook with your real session/tenant check, swap in `postgresStore` / `postgresKeys` (or `redisKeys`), and cap paged call sizes instead of buffering every page in memory.
