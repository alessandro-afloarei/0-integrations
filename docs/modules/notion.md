# Notion

`notionClient({ apiKey, fetch })` (`0-integrations/notion`) reads pages shared with an internal integration using `Notion-Version: 2026-03-11` (`in_trash` replaces `archived`).

- **`bot()`** — Key proof returning the bot and workspace `{ id, name }`.
- **`pages({ editedAfter?, cursor? })`** — Searches shared pages (100/page, most recently edited first), stopping early once `last_edited_time < editedAfter`. Pad `editedAfter` back a few minutes and run periodic full scans to handle index lag and unshared pages.
- **`text(pageId)`** — Reads a page as Notion-flavored Markdown (`markdown_version=v2`); `cut: true` indicates truncation (~20,000 blocks or unshared children).
- **Errors & retries:** Retries once on `429` or `529 service_overload`. `401` = bad token; `403` = missing Read content capability.
- **Fake (`0-integrations/notion/fake`):** `fakeNotion({ workspace: token => ... })`.
