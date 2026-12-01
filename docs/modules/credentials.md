# `credentials`

`credentials` supplies `readSecret` for API keys and `accessToken` for OAuth grants. Pass the stores, vault, lock and a
refresh function, and the provider's catalogue entry; the [handler](handler.md)'s `open` passes them for a kept
connection. Refreshes use a 15-minute margin, a lock on
`<entry id>:refresh:<connectionId>`, and compare-and-swap saves. The lock's lease is the entry's token request timeout
(`http.timeoutMs`, 30 seconds by default) plus 30 seconds for the read inside the lock and the save, 60 by default, so a
second caller does not spend the same single-use refresh token while the first waits on the request, sent once; past
it the lock is a lease like any other. A refused refresh
allows a concurrent writer 5 seconds to save, with reads every 500 ms. A busy lock can serve a still-valid token;
`RefreshBusy` asks the app to retry later.

`lockFrom(keys)` builds the lock from `Keys`, a store of keys that expire, each claimed once: `add(key, value,
ttlSeconds)` keeps a value unless a live key is there (`ttlSeconds` a whole number of seconds, 1 or more: the library
passes no other), and `take(key, value?)` removes a key and returns its value, with `value` only when the kept value
equals it. Of two adds of one key at once, one is kept. A key past its time is absent to both, judged by the store's own
clock, never one the caller sends. A store holds keys up to 512 characters and values up to 8 KiB. The lock is a lease
on `lock:<key>` holding a random token of its own, and `'busy'` means another lease on that key is live. The release
after the work removes only that token, so a holder whose lease expired mid-work never frees the next holder's. Once a
lease has run out, another holder can start while the first still works, which `accessToken`'s re-read and
compare-and-swap save are built for. An `add` that throws rejects with its error and the work does not run; a release
that throws is dropped, the work's result or error is kept, and the lease ends at its time. The same store can keep an
app's pending connects and the webhook deliveries it has seen, as the [handler](handler.md) does. The library's own keys begin `lock:`, `connect:` or
`webhook:`; an app that shares the store keeps its own keys off those prefixes.

An entry whose refresh repeats the redirect URI (`oauth2.repeat` naming `'redirect_uri'`) is refreshed with the app's
`redirectUri`, passed in the refresh function. A wrong one is answered `invalid_grant`, which the engine reads as a
revoked grant: `accessToken` re-reads the row for up to those 5 seconds, and throws `GrantRevoked` only when the row's
version is still the one it refreshed from; when another caller saved a newer row meanwhile, it returns that row's token,
or throws `RefreshBusy` when that token has expired too. It deletes nothing and
leaves the stored grant as it was; an app that deletes or disconnects a connection on `GrantRevoked` would drop every
such connection after changing its redirect URI, so it keeps sending the one each connection was made with.
