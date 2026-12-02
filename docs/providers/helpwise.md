# Helpwise

Generated from [`src/catalogue/helpwise.ts`](../../src/catalogue/helpwise.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://helpwise.io/developers/>
- Id: `helpwise`, imported from `0-integrations/catalogue/helpwise`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://apis.helpwise.io`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call by HTTP Basic, user `{apiKey}` and password `{apiSecret}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person |  |  | API access is on Helpwise's Premium and Advanced plans. The key is on the Settings page, API section, with its secret. |
| `apiSecret` | API secret | the person, secret |  |  | The secret shown beside the API key on Helpwise's Settings page, API section. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.conversations.list(…)`

`GET /conversations` · [docs](<https://helpwise.io/developers/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `inboxIds[]` | query | an integer | yes | An inbox's id (its mailbox id). |
| `labelId` | query | an integer | no | 14 All, 0 Assigned, 10 Unassigned, 11 Starred, 9 Snoozed, 2 Draft, 1 Sent, 7 Closed, 8 Spam, 5 Trash, 6 Scheduled. |
| `limit` | query | an integer | no |  |

Yields each record: an object with `id` (an integer), `inboxId?` (an integer), `subject?` (a string), `ticketNumber?` (an integer), `isArchived?` (a boolean), `tags?` (a list, each an object with `id?` (an integer), `name?` (a string)), `snippet?` (a string), `date?` (a string).

Paged (`cursor`), read with `for await`.

### `api.conversations.get(…)`

`GET /inboxes/{inboxId}/conversations/{conversationId}` · [docs](<https://helpwise.io/developers/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `inboxId` | path | an integer | yes |  |
| `conversationId` | path | an integer | yes |  |
| `labelId` | query | an integer | no | 14 All, 0 Assigned, 10 Unassigned, 11 Starred, 9 Snoozed, 2 Draft, 1 Sent, 7 Closed, 8 Spam, 5 Trash, 6 Scheduled. |
| `pageToken` | query | a string | no | The answer's nextPageToken: the next page of the messages. |
| `limit` | query | an integer | no | How many messages. |

Returns an object with `id` (an integer), `inboxId?` (an integer), `subject?` (a string), `ticketNumber?` (an integer), `isArchived?` (a boolean), `tags?` (a list, each an object with `id?` (an integer), `name?` (a string)), `items?` (any JSON value), `nextPageToken?` (a string).

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://helpwise.io/developers/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 50 by default. |
| `offset` | query | an integer | no |  |

Returns an object with `nextPage?` (a boolean), `results` (a list, each an object with `id` (an integer), `firstname?` (a string), `lastname?` (a string), `emails?` (a list, each a string), `phones?` (any JSON value), `company?` (a string), `jobTitle?` (a string)).

### `api.contacts.search(…)`

`GET /contacts/search` · [docs](<https://helpwise.io/developers/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `term` | query | a string | no |  |
| `limit` | query | an integer | no | 50 by default. |
| `offset` | query | an integer | no |  |

Returns an object with `nextPage?` (a boolean), `result` (a list, each an object with `id` (an integer), `firstname?` (a string), `lastname?` (a string), `emails?` (a list, each a string), `phones?` (any JSON value), `company?` (a string), `jobTitle?` (a string)).
