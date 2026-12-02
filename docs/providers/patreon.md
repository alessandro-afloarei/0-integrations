# Patreon

Generated from [`src/catalogue/patreon.ts`](../../src/catalogue/patreon.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `patreon`, imported from `0-integrations/catalogue/patreon`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.patreon.com/#oauth
- Base URL: `https://www.patreon.com/api/oauth2/v2`

## Sign-in

### OAuth 2

The person consents at `https://www.patreon.com/oauth2/authorize`; the code is exchanged at `https://www.patreon.com/api/oauth2/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Creator's Access Token | the person, secret |  |  | For your own campaign: the Creator's Access Token of the client you registered on the Clients & API Keys page, which reads the creator account that registered it. An app for other creators connects with the OAuth 2 sign-in. |

- Scopes asked: `identity`, `campaigns`, `campaigns.members`.
- Refresh: a grant with a refresh token is refreshed at `https://www.patreon.com/api/oauth2/token`.
- Revoke: none declared.

```ts
import { patreon } from '0-integrations/catalogue/patreon';

// In integrations({ ... }):
entries: [patreon],
oauth: { patreon: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/patreon; the person starts with a form posted to https://app.example.com/api/integrations/connect/patreon.
const api = await app.open(patreon, connectionId, owner);
const answer = await api?.campaigns.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Creator's Access Token | the person, secret |  |  | For your own campaign: the Creator's Access Token of the client you registered on the Clients & API Keys page, which reads the creator account that registered it. An app for other creators connects with the OAuth 2 sign-in. |

```ts
import { patreon } from '0-integrations/catalogue/patreon';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(patreon, 'key')],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/patreon.
const api = await app.open(patreon, connectionId, owner);
const answer = await api?.campaigns.list();
```

## Operations

A key ending in `?` may be missing or null.

### `campaigns.list`

`GET /campaigns` · [docs](https://docs.patreon.com/#apiv2-resource-endpoints)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fields[campaign]` | query | a string | no | The attributes to return, comma-separated: name, vanity. |

Returns an object with `data` (a list, each an object with `id` (a string), `type?` (a string), `attributes?` (an object with `name?` (a string), `vanity?` (a string))).

### `members.list`

`GET /campaigns/{campaign_id}/members` · [docs](https://docs.patreon.com/#apiv2-resource-endpoints)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `campaign_id` | path | a string | yes | A campaign's id, from campaigns.list. |
| `fields[member]` | query | a string | no | The attributes to return, comma-separated: full_name, email (with campaigns.members[email]), patron_status, last_charge_status, last_charge_date, next_charge_date, currently_entitled_amount_cents, pledge_relationship_start. |
| `page[count]` | query | an integer | no | At most 1000 for most endpoints. |

Returns an object with `data` (a list, each an object with `id` (a string), `type?` (a string), `attributes?` (an object with `full_name?` (a string), `email?` (a string), `patron_status?` (a string), `last_charge_status?` (a string), `last_charge_date?` (a string), `next_charge_date?` (a string), `currently_entitled_amount_cents?` (an integer))).

Paged (`cursor`): a walk reads the records at `data`.

### `members.get`

`GET /members/{member_id}` · [docs](https://docs.patreon.com/#apiv2-resource-endpoints)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `member_id` | path | a string | yes | The member's id (a UUID), not the user's. |
| `fields[member]` | query | a string | no | The attributes to return, comma-separated: full_name, email (with campaigns.members[email]), patron_status, last_charge_status, last_charge_date, next_charge_date, currently_entitled_amount_cents, pledge_relationship_start. |

Returns an object with `data` (an object with `id` (a string), `type?` (a string), `attributes?` (an object with `full_name?` (a string), `email?` (a string), `patron_status?` (a string), `last_charge_status?` (a string), `last_charge_date?` (a string), `next_charge_date?` (a string), `currently_entitled_amount_cents?` (an integer))).
