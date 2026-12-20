# Exa

`exaClient({ apiKey, fetch })` from `0-integrations/exa` provides web search.

- `search(query, { numResults })` returns `{ hits, costUsd }`. Add `category: 'news'` for news only.
- Malformed responses throw `ProviderHttpError('invalid_response')`.
- Import `fakeExa` from `0-integrations/exa/fake` for tests.
