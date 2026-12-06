# Firecrawl

`firecrawlClient({ apiKey, fetch })` (`0-integrations/firecrawl`) provides typed site mapping and page scraping.

- Responses are validated internally with Zod (never exposed in public types); malformed responses throw `ProviderHttpError('invalid_response')`.
- Sends no browser actions and falls back to reading a page as loaded if rendering fails.
- **Fake (`0-integrations/firecrawl/fake`):** `fakeFirecrawl`.
