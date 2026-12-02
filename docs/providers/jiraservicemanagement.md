# Jira Service Management

Generated from [`src/catalogue/jiraservicemanagement.ts`](../../src/catalogue/jiraservicemanagement.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.atlassian.com/cloud/jira/service-desk/oauth-2-authorization-code-grants-3lo-for-apps/>
- Id: `jiraservicemanagement`, imported from `0-integrations/catalogue/jiraservicemanagement`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.atlassian.com/ex/jira/{cloudId}/rest/servicedeskapi`
- The `api` base: `https://api.atlassian.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.jiraservicemanagement` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://auth.atlassian.com/authorize`; the code is exchanged at `https://auth.atlassian.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- `{cloudId}`: kept at sign-in from the account lookup's answer at `0.id`.

Before consenting, the person reads: “Reads the customer requests you can see on each site you grant, with their approvals, attachments and their files, comments, participants, status, feedback, your notification setting and the transitions you can make; the service desks and request types, with their fields, properties and groups, and which request types a person may submit or administer; the knowledge base's articles across every service desk; and the IDs of the site's Assets (formerly Insight) workspaces.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/jiraservicemanagement`.
- Scopes asked: `read:servicedesk-request`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://auth.atlassian.com/oauth/token`.
- Revoke: a request the app's OAuth client signs, `POST https://auth.atlassian.com/oauth/revoke`, with the refresh token; `{clientId}` is the app's OAuth client id.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.requests.list(…)`

`GET /request` · [docs](<https://developer.atlassian.com/cloud/jira/service-desk/rest/api-group-request/#api-rest-servicedeskapi-request-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `serviceDeskId` | query | an integer | no | Only this service desk's requests. |
| `limit` | query | an integer | no | 50 by default. |

Yields each record: an object with `issueId` (a string), `issueKey?` (a string), `summary?` (a string), `serviceDeskId?` (a string), `requestTypeId?` (a string), `currentStatus?` (an object with `status?` (a string), `statusCategory?` (a string)), `createdDate?` (an object with `iso8601?` (a string)), `_links?` (an object with `web?` (a string)).

Paged (`offset`), read with `for await`.

### `api.requests.get(…)`

`GET /request/{issueIdOrKey}` · [docs](<https://developer.atlassian.com/cloud/jira/service-desk/rest/api-group-request/#api-rest-servicedeskapi-request-issueidorkey-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `issueIdOrKey` | path | a string | yes | The request's id or key, such as HELPDESK-1. |

Returns an object with `issueId` (a string), `issueKey?` (a string), `summary?` (a string), `serviceDeskId?` (a string), `requestTypeId?` (a string), `currentStatus?` (an object with `status?` (a string), `statusCategory?` (a string)), `createdDate?` (an object with `iso8601?` (a string)), `_links?` (an object with `web?` (a string)), or `null` when it is not found.

### `api.comments.list(…)`

`GET /request/{issueIdOrKey}/comment` · [docs](<https://developer.atlassian.com/cloud/jira/service-desk/rest/api-group-request/#api-rest-servicedeskapi-request-issueidorkey-comment-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `issueIdOrKey` | path | a string | yes | The request's id or key, such as HELPDESK-1. |
| `limit` | query | an integer | no | 50 by default. |

Yields each record: an object with `id` (a string), `body?` (any JSON value), `public?` (a boolean), `created?` (an object with `iso8601?` (a string)), `author?` (an object with `accountId?` (a string)).

Paged (`offset`), read with `for await`.
