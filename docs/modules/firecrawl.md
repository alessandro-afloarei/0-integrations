# Firecrawl

`firecrawlClient({ apiKey, fetch })` (`0-integrations/firecrawl`) provides typed `map(url, limit)` and `scrape(url, actions?)`.

- Responses are validated internally with Zod (never exposed in public types); malformed responses throw `ProviderHttpError('invalid_response')`.
- `scrape` skips `actions` for PDF and Office documents, and retries once without `actions` if rendering fails.
- **Fake (`0-integrations/firecrawl/fake`):** `fakeFirecrawl`.
