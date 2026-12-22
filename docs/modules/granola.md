# Granola

`granolaClient({ apiKey, fetch })` from `0-integrations/granola` reads notes and transcripts.

- `notes({})` returns `{ items, skipped, cursor }`. Pass `createdAfter`, `updatedAfter`, or `cursor` to filter or [page](paginate.md).
- `note(id)` returns `{ note, transcriptCut }`. If the inline transcript gets HTTP 413, the client fetches up to 50 transcript pages. `transcriptCut` flags a truncated result.
- `fakeGranola` from `0-integrations/granola/fake` always returns transcripts inline.
