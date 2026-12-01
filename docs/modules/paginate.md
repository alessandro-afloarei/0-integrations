# `paginate`

The provider modules' clients answer a list one `Page` at a time: `{ items, skipped, cursor }`, where `skipped`
holds the ids of entries the client could not read and `cursor` is null on the last page. `paginate(load)` walks the
pages and refuses a repeated cursor; the app stops when its own budget says so. Broken paging is `invalid_response` with
no status and the library's own `detail` (`cursor_repeated`, `cursor_missing`), so it never reads as a provider's code.
`paginate(load, from)` starts at a cursor a page named before instead of at the first page, and counts it as seen: a
provider naming it again is `cursor_repeated` when the next page is asked for.

A client built from an entry pages by the entry's declared shapes instead: [client](client.md). There a page-number
or offset list may also stop at the count its answers name (`total`), as Smartsheet's and Mailchimp's do (with a
count, a page that leaves its list out or answers it null is an empty page), and a GraphQL list pages through its
query's variables (`send: { variables }`), as Linear's do; a value sent in the body may sit at a path inside it
(`send: { body: 'pagination.cursor' }`), as Fellow's does; and a page or offset list whose provider requires a first
value sends it (`first`), as Postmark's `offset=0` does; a next-link list may end on a flag (`more`), as Recurly's
end on `has_more: false` whatever `next` still holds.

To read a list across runs, read it page by page with the client's `walk` ([client](client.md#a-walk-that-resumes)):
each page names `next`, plain JSON to store as it is and hand back as `from` with the same operation and arguments,
which also carries what a list that stops at a count has read; a value no walk of that call gave is `from_invalid`, and
means start again from null. A repeat is refused before its page is handed out. Store a page's records and its `next` together, after the page is handled, so a run that stops
anywhere reads a page again and never skips one: delivery is at least once.
