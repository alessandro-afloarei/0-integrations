# Jira Service Management

Generated from [`src/catalogue/jiraservicemanagement.ts`](../../src/catalogue/jiraservicemanagement.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.atlassian.com/cloud/jira/service-desk/oauth-2-authorization-code-grants-3lo-for-apps/>
- Import: `import { jiraservicemanagement } from '0-integrations/catalogue/jiraservicemanagement'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.atlassian.com/ex/jira/{cloudId}/rest/servicedeskapi`
- Base `api`: `https://api.atlassian.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.jiraservicemanagement` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://auth.atlassian.com/authorize`; the code is exchanged at `https://auth.atlassian.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- `{cloudId}`: kept at sign-in from the account lookup's answer at `0.id`.

Before consenting, the user reads: “Reads the customer requests you can see on each site you grant, with their approvals, attachments and their files, comments, participants, status, feedback, your notification setting and the transitions you can make; the service desks and request types, with their fields, properties and groups, and which request types a person may submit or administer; the knowledge base's articles across every service desk; and the IDs of the site's Assets (formerly Insight) workspaces.”

- Redirect URI: `<baseUrl>/callback/jiraservicemanagement`.
- Scopes: `read:servicedesk-request`, `offline_access`.
- Refresh: `https://auth.atlassian.com/oauth/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.requests.list(…)`

`GET /request` · [docs](<https://developer.atlassian.com/cloud/jira/service-desk/rest/api-group-request/#api-rest-servicedeskapi-request-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `serviceDeskId` | query | `integer` | no | Only this service desk's requests. |
| `limit` | query | `integer` | no | 50 by default. |

Yields `{ issueId: string; issueKey?: string; summary?: string; serviceDeskId?: string; requestTypeId?: string; currentStatus?: { status?: string; statusCategory?: string }; createdDate?: { iso8601?: string }; _links?: { web?: string } }`.

Paged (`offset`), read with `for await`.

### `api.requests.get(…)`

`GET /request/{issueIdOrKey}` · [docs](<https://developer.atlassian.com/cloud/jira/service-desk/rest/api-group-request/#api-rest-servicedeskapi-request-issueidorkey-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `issueIdOrKey` | path | `string` | yes | The request's id or key, such as HELPDESK-1. |

Returns `{ issueId: string; issueKey?: string; summary?: string; serviceDeskId?: string; requestTypeId?: string; currentStatus?: { status?: string; statusCategory?: string }; createdDate?: { iso8601?: string }; _links?: { web?: string } }` (or `null` on 404).

### `api.comments.list(…)`

`GET /request/{issueIdOrKey}/comment` · [docs](<https://developer.atlassian.com/cloud/jira/service-desk/rest/api-group-request/#api-rest-servicedeskapi-request-issueidorkey-comment-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `issueIdOrKey` | path | `string` | yes | The request's id or key, such as HELPDESK-1. |
| `limit` | query | `integer` | no | 50 by default. |

Yields `{ id: string; body?: unknown; public?: boolean; created?: { iso8601?: string }; author?: { accountId?: string } }`.

Paged (`offset`), read with `for await`.
