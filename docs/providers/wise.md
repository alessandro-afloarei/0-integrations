# Wise

Generated from [`src/catalogue/wise.ts`](../../src/catalogue/wise.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `wise`, imported from `0-integrations/catalogue/wise`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.wise.com/guides/developer/auth-and-security/personal-api-token
- Base URL: `https://api.wise.com/2026Q4`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | Personal API token | the person, secret |  |  | For your own Wise business account: an app for other Wise customers uses Wise's OAuth 2.0 sign-in, whose client Wise gives partners during onboarding and which this connection does not offer. In Wise.com, open your settings, then Accounting integrations, Developer tools, API tokens and Add new token (2-step verification is required); you can edit its access level at any time, so give it no more than your app needs. Wise's token guide says a personal token can create quotes, retrieve and create recipients, create transfers and batch groups, and track transfer events, and, for accounts based in the US, Canada, Australia, New Zealand, Singapore and Malaysia, fund transfers and read balance statements. Its profile and balance references also accept the token, and this connection reads those two. It never reads recipients or creates a quote, a recipient or a transfer. The token lasts until you revoke it. |

```ts
import { wise } from '0-integrations/catalogue/wise';

// In integrations({ ... }):
entries: [wise],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/wise.
const api = await app.open(wise, connectionId, owner);
const answer = await api?.profiles.list();
```

## Operations

A key ending in `?` may be missing or null.

### `profiles.list`

`GET /profiles` · [docs](https://docs.wise.com/api-reference/profile/profilelist)

Returns a list, each an object with `id` (an integer), `type` (a string), `fullName?` (a string), `currentState?` (a string).

### `accounts.list`

`GET /profiles/{profileId}/balances` · [docs](https://docs.wise.com/api-reference/balance/balancelist)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `profileId` | path | an integer | yes |  |
| `types` | query | a string | yes | STANDARD, SAVINGS, or both, comma-separated. |

Returns a list, each an object with `id` (an integer), `currency?` (a string), `type?` (a string), `name?` (a string), `amount?` (an object with `value?` (a number), `currency?` (a string)), `reservedAmount?` (an object with `value?` (a number), `currency?` (a string)), `creationTime?` (a string), `visible?` (a boolean).
