# Apollo

`apolloClient({ apiKey, fetch })` (`0-integrations/apollo`) enriches people and companies. Scoped keys need `api/v1/users/api_profile`, `api/v1/people/match`, and `api/v1/organizations/enrich`.

- **`profile()`** — Key proof (0 credits).
- **`person({ email?, firstName?, lastName?, domain?, organizationName? })`** — Enriches profile + current employer without personal emails/phones/waterfall (1 credit on match; returns `null` on miss).
- **`organization(domain)`** — Enriches company firmographics (1 credit; returns `null` on miss).
- **Errors & limits:** Waits out one `429` up to 60s. Error `detail` carries `error_details.code` (for example `AUTH.AUTHORIZATION.ENDPOINT_ACCESS_DENIED`). Apollo does not report credit spend in responses.
- **Terms note:** Apollo's API terms (§3) restrict third-party credentials or product integrations without Apollo's approval.
- **Fake (`0-integrations/apollo/fake`):** `fakeApollo({ account: apiKey => ... })`.
