# Notion

Generated from [`src/catalogue/notion.ts`](../../src/catalogue/notion.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `notion`, imported from `0-integrations/catalogue/notion`
- Categories: docs
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.notion.com/reference/authentication
- Base URL: `https://api.notion.com/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own workspace, from the Developer portal: a personal access token with the Notion API capability (it expires after a year unless you choose sooner), or an internal connection's token with read content, which reads only the pages shared with it. Notion asks a product many people use to have each person authorize it with OAuth. |

```ts
import { notion } from '0-integrations/catalogue/notion';

// In integrations({ ... }):
entries: [notion],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/notion.
const api = await app.open(notion, connectionId, owner);
const answer = await api?.pages.markdown({ pageId: … });
```

## Operations

A key ending in `?` may be missing or null.

### `pages.markdown`

`GET /pages/{pageId}/markdown?markdown_version=v2` · [docs](https://developers.notion.com/reference/retrieve-page-markdown)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageId` | path | a string | yes |  |

Returns an object with `markdown` (a string), `truncated` (a boolean).
