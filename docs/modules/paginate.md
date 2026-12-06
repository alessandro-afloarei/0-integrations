# `paginate`

`paginate(load, from?)` walks `Page` results (`{ items, skipped, cursor }`) returned by the deep provider modules and stops on `cursor: null`.

- Throws `ProviderHttpError('invalid_response', null, 'cursor_repeated')` if a provider repeats a cursor (including `from`), preventing infinite loops.
- For catalogue entries, use [`client`](client.md)'s built-in paging (`for await`, `api.paginate(...)`, or resumable `api.walk(...)`) or [`sync`](sync.md) for background jobs.
