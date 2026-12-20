# Granola

`granolaClient({ apiKey, fetch })` (`0-integrations/granola`) reads Granola `notes(options?)` and `note(id)` (with transcript fallback on `413`) using Granola's own field names.

- **Paging:** Lists return `{ items, skipped, cursor }`; walk pages with [`paginate`](paginate.md).
- **Fake (`0-integrations/granola/fake`):** `fakeGranola` serves caller-supplied fixture data (inlines transcripts, never returns `413`).
