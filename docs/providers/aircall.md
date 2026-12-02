# Aircall

Generated from [`src/catalogue/aircall.ts`](../../src/catalogue/aircall.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.aircall.io/api-references>
- Id: `aircall`, imported from `0-integrations/catalogue/aircall`
- Categories: phone
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.aircall.io/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters a key, sent on every call by HTTP Basic, user `{apiId}` and password `{apiToken}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiId` | API ID | the person |  |  |  |
| `apiToken` | API token | the person, secret |  |  | For your own Aircall account: Aircall keeps API keys for your own tools, and an integration for other companies uses OAuth 2 as an approved Technology Partner. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.calls.transcript(…)`

`GET /calls/{callId}/transcription` · [docs](<https://developers.aircall.io/api-references#retrieve-a-transcription>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `callId` | path | an integer | yes |  |

Returns any JSON value, or `null` when it is not found.
