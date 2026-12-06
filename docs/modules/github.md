# GitHub

`githubClient({ token, fetch })` (`0-integrations/github`) reads repositories, issues, and pull requests using a fine-grained PAT (`Issues`, `Pull requests`, `Metadata` read). Sends `X-GitHub-Api-Version: 2026-03-10` and a `User-Agent`.

- **Methods:** `user()` (key proof), `repos(cursor?)`, and `issues({ owner, repo, since?, cursor? })` (100/page via `Link` header, sorted by creation order oldest-first so mid-scan edits never skip items; includes PRs with `pull_request.merged_at`).
- **Rate limits & retries:** Retries reads once only on `408`/`429`/`500`/`502`/`503`/`504` or secondary-limit `403` when `Retry-After <= 60s`. Never retries primary limits (`x-ratelimit-remaining: 0`) or `401` (avoids account lockouts). Unreadable private repos return `not_found`.
- **Fake (`0-integrations/github/fake`):** `fakeGitHub({ account: token => ... })`.
