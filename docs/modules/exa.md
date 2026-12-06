# Exa

`exaClient({ apiKey, fetch })` (`0-integrations/exa`) provides typed web search calls.

- Responses are validated internally with Zod (never exposed in public types); malformed responses throw `ProviderHttpError('invalid_response')`.
- **Fake (`0-integrations/exa/fake`):** `fakeExa`.
