# SparkPost

Generated from [`src/catalogue/sparkpost.ts`](../../src/catalogue/sparkpost.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.sparkpost.com/api/>
- Id: `sparkpost`, imported from `0-integrations/catalogue/sparkpost`
- Categories: mail
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/api/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters a key, sent on every call in the `authorization` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the person | `api.sparkpost.com` | `api.sparkpost.com`, `api.eu.sparkpost.com` | api.sparkpost.com for a SparkPost account, api.eu.sparkpost.com for a SparkPost EU account: an account of one cannot be used in the other. An Enterprise account with its own endpoint cannot connect. |
| `apiKey` | API key | the person, secret |  |  | An API key from the API Keys page of your SparkPost or SparkPost EU account, given only the permissions this connection uses: reading the account and its sending domains, and sending transmissions. A key with more permissions can also do all they allow. Every email sent counts toward the plan's daily and monthly sending limits. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.sendingDomains.list(…)`

`GET /sending-domains` · [docs](<https://developers.sparkpost.com/api/sending-domains/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ownership_verified` | query | a boolean | no |  |

Returns an object with `results` (a list, each an object with `domain` (a string), `tracking_domain?` (a string), `status?` (an object with `ownership_verified?` (a boolean), `dkim_status?` (a string), `cname_status?` (a string), `compliance_status?` (a string)), `shared_with_subaccounts?` (a boolean), `subaccount_id?` (an integer), `is_default_bounce_domain?` (a boolean), `creation_time?` (a string)).

### `api.transmissions.create(…)`

`POST /transmissions` · [docs](<https://developers.sparkpost.com/api/transmissions/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `recipients` | body | a list, each an object with `address` (an object with `email` (a string), `name?` (a string)) | yes | Each recipient's address, and its name. |
| `content` | body | an object with `from` (a string), `subject` (a string), `text?` (a string), `html?` (a string) | yes | Inline content: `from` an address of a verified sending domain, and a text or an HTML body. |
| `idempotency-key` | header | a string | no | Letters, digits, `.`, `_` and `-`, 1 to 255: within 24 hours a repeat with the same body answers as the first did. |

Give every argument of at least one set: `content.text`; or `content.html`.

Returns an object with `results` (an object with `id` (a string), `total_accepted_recipients?` (an integer), `total_rejected_recipients?` (an integer)).

## Webhook

HTTP Basic: the `authorization` header is `Basic ` and the base64 of the secret, `user:password`.
Each delivery is deduped on the `x-messagesystems-batch-id` header; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/sparkpost`.
