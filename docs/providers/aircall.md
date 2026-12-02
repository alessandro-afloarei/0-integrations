# Aircall

Generated from [`src/catalogue/aircall.ts`](../../src/catalogue/aircall.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `aircall`, imported from `0-integrations/catalogue/aircall`
- Categories: phone
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.aircall.io/api-references
- Base URL: `https://api.aircall.io/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiId` | API ID | the person |  |  |  |
| `apiToken` | API token | the person, secret |  |  | For your own Aircall account: Aircall keeps API keys for your own tools, and an integration for other companies uses OAuth 2 as an approved Technology Partner. |

```ts
import { aircall } from '0-integrations/catalogue/aircall';

// In integrations({ ... }):
entries: [aircall],

// The person's form posts { secret: { apiToken }, values: { apiId } } to https://app.example.com/api/integrations/connect/aircall.
const api = await app.open(aircall, connectionId, owner);
const answer = await api?.calls.transcript({ callId: … });
```

## Operations

A key ending in `?` may be missing or null.

### `calls.transcript`

`GET /calls/{callId}/transcription` · [docs](https://developers.aircall.io/api-references#retrieve-a-transcription)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `callId` | path | an integer | yes |  |

Returns any JSON value, or null when it is not found.
