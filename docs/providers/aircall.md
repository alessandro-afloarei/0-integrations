# Aircall

Generated from [`src/catalogue/aircall.ts`](../../src/catalogue/aircall.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.aircall.io/api-references>
- Import: `import { aircall } from '0-integrations/catalogue/aircall'`
- Categories: phone
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Typed module: [`0-integrations/aircall`](../modules/aircall.md)
- Base URL: `https://api.aircall.io/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{apiId}` and password `{apiToken}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiId` | API ID | the user |  |
| `apiToken` | API token | the user, secret | For your own Aircall account: Aircall keeps API keys for your own tools, and an integration for other companies uses OAuth 2 as an approved Technology Partner. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.calls.transcript(…)`

`GET /calls/{callId}/transcription` · [docs](<https://developers.aircall.io/api-references#retrieve-a-transcription>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `callId` | path | `integer` | yes |

Returns `{ transcription: { id?: integer; call_id?: integer; call_created_at?: string; type?: string; content: { language?: string; utterances: { start_time: number; end_time: number; text: string; participant_type: string; phone_number?: string; user_id?: unknown }[] } } }` (or `null` on 404).
