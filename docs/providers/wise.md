# Wise

Generated from [`src/catalogue/wise.ts`](../../src/catalogue/wise.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.wise.com/guides/developer/auth-and-security/personal-api-token>
- Import: `import { wise } from '0-integrations/catalogue/wise'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.wise.com/2026Q4`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | Personal API token | the user, secret | For your own Wise business account: an app for other Wise customers uses Wise's OAuth 2.0 sign-in, whose client Wise gives partners during onboarding and which this connection does not offer. In Wise.com, open your settings, then Accounting integrations, Developer tools, API tokens and Add new token (2-step verification is required); you can edit its access level at any time, so give it no more than your app needs. Wise's token guide says a personal token can create quotes, retrieve and create recipients, create transfers and batch groups, and track transfer events, and, for accounts based in the US, Canada, Australia, New Zealand, Singapore and Malaysia, fund transfers and read balance statements. Its profile and balance references also accept the token, and this connection reads those two. It never reads recipients or creates a quote, a recipient or a transfer. The token lasts until you revoke it. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.profiles.list(…)`

`GET /profiles` · [docs](<https://docs.wise.com/api-reference/profile/profilelist>)

Returns `{ id: integer; type: string; fullName?: string; currentState?: string }[]`.

### `api.accounts.list(…)`

`GET /profiles/{profileId}/balances` · [docs](<https://docs.wise.com/api-reference/balance/balancelist>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `profileId` | path | `integer` | yes |  |
| `types` | query | `string` | yes | STANDARD, SAVINGS, or both, comma-separated. |

Returns `{ id: integer; currency?: string; type?: string; name?: string; amount?: { value?: number; currency?: string }; reservedAmount?: { value?: number; currency?: string }; creationTime?: string; visible?: boolean }[]`.
