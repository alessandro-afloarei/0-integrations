# Userlike

Generated from [`src/catalogue/userlike.ts`](../../src/catalogue/userlike.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `userlike`, imported from `0-integrations/catalogue/userlike`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.lime-connect.com/developers/api/json
- Base URL: `https://api.userlike.com/api/um/v3`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | Organization API token | the person, secret |  |  | For your own Lime Connect account, on the Enterprise plan: the organization authentication token under API in your Dashboard. It acts as the account's owner and can also change and delete conversations and contacts (a whole list at once included), add and delete notes, and change and delete operators. |
| `operatorId` | API operator id | the person, optional |  |  | Optional: the id of an operator whose role limits what the token may do (a dedicated API operator); left blank, calls run as the account owner. |

```ts
import { userlike } from '0-integrations/catalogue/userlike';

// In integrations({ ... }):
entries: [userlike],

// The person's form posts { secret: { apiToken }, values: { operatorId } } to https://app.example.com/api/integrations/connect/userlike.
const api = await app.open(userlike, connectionId, owner);
const answer = await api?.conversations.list();
```

## Operations

A key ending in `?` may be missing or null.

### `conversations.list`

`GET /conversations/` · [docs](https://docs.lime-connect.com/developers/api/json)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Results per page, at most 100. |

Returns an object with `results` (a list, each an object with `id` (an integer), `status?` (a string), `subject?` (a string), `organization_id?` (an integer), `operator_assigned_to?` (an integer), `um_widget?` (an object with `id?` (an integer), `name?` (a string)), `created_at?` (a string), `updated_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `results`.

### `conversations.get`

`GET /conversations/{id}/` · [docs](https://docs.lime-connect.com/developers/api/json)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `status?` (a string), `subject?` (a string), `organization_id?` (an integer), `operator_assigned_to?` (an integer), `um_widget?` (an object with `id?` (an integer), `name?` (a string)), `created_at?` (a string), `updated_at?` (a string), or null when it is not found.

### `messages.list`

`GET /conversations/{id}/messages/` · [docs](https://docs.lime-connect.com/developers/api/json)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |
| `limit` | query | an integer | no | Results per page, at most 100. |

Returns an object with `results` (a list, each an object with `id` (a string), `conversation_id?` (an integer), `type?` (a string), `body?` (any JSON value), `sender?` (an object with `id?` (an integer), `type?` (a string)), `sent_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `results`.

### `contacts.list`

`GET /contact_identities/` · [docs](https://docs.lime-connect.com/developers/api/json)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Results per page, at most 100. |

Returns an object with `results` (a list, each an object with `id` (an integer), `name?` (a string), `email?` (a string), `phone_number?` (a string), `mobile_number?` (a string), `external_customer_id?` (a string), `created_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `results`.
