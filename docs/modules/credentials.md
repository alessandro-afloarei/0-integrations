# `credentials`

`credentials` supplies `readSecret` for API keys and `accessToken` for OAuth grants. Pass the stores, vault, lock and
a refresh function, and the provider's catalogue entry. Refreshes use a 15-minute margin, a 30-second lock on
`<entry id>:refresh:<connectionId>`, and compare-and-swap saves. A refused refresh allows a concurrent writer 5 seconds to save, with reads every 500 ms.
A busy lock can serve a still-valid token; `RefreshBusy` asks the app to retry later.

An entry whose refresh repeats the redirect URI (`oauth2.repeat` naming `'redirect_uri'`) is refreshed with the app's
`redirectUri`, passed in the refresh function. A wrong one is answered `invalid_grant`, which the engine reads as a
revoked grant: `accessToken` re-reads the row for those 5 seconds, then throws `GrantRevoked`. It deletes nothing and
leaves the stored grant as it was; an app that deletes or disconnects a connection on `GrantRevoked` would drop every
such connection after changing its redirect URI, so it keeps sending the one each connection was made with.
