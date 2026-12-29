# Attio

`attioClient({ apiKey, fetch })` (`0-integrations/attio`) reads Attio workspaces, records, notes, members, and linked activity. [`attioCrm()`](#crm-sync) is a sync source for the same workspace, in the common CRM shape.

- **`workspace()`** — Key proof (`200 { active: false }` and `400` map to `rejected`).
- **`records({ object, createdAfter?, cursor? })`** — Pages records oldest-first (500/page) keyed by attribute slug. Attio does not track update timestamps, so detect edits by re-reading and comparing.
- **`notes(cursor?)`** (50/page) and **`members()`**.

## Linked activity

Pass `{ object, recordId, cursor? }` to each reader. Each page contains `items`, `skipped` IDs and a `cursor`. Keep the record filter unchanged and follow the cursor until it is `null`, even across an empty email page. Check `skipped` before marking a sync complete. It includes malformed rows and rows missing the requested link.

| Reader | What Attio returns | Required scopes |
|---|---|---|
| [`tasks`](https://docs.attio.com/rest-api/endpoint-reference/tasks/list-tasks) | Tasks linked to people or companies, with assignees, deadlines and completion times. The cursor is an offset. | `task:read`, `object_configuration:read`, `record_permission:read`, `user_management:read` |
| [`emails`](https://docs.attio.com/rest-api/endpoint-reference/emails/list-emails) | Person or company email metadata, including `id.email_id`, `id.mailbox_id`, direction, participants and `sent_at`. The subject may be null. Attio supplies no body or Internet Message-ID. | `email:read`, `record_permission:read`, `object_configuration:read` |
| [`meetings`](https://docs.attio.com/rest-api/endpoint-reference/meetings/list-meetings) | Meeting participants and their responses, linked records, and original start and end values. All-day meetings have dates and an exclusive end date. | `meeting:read`, `record_permission:read` |

Emails and meetings require workspace tokens. The email API is in alpha and requires access for the app and workspace. Mailbox sharing and protected recipients can limit results. Attio derives email links from current records. The meetings API is in beta.

## CRM sync

`attioCrm()` is a source for [`syncWorker`](sync.md#syncworker), with the streams `contacts`, `companies`, `deals`, `owners`, `stages`, `notes`, `tasks` and `activities`: Attio's people, companies, deals, workspace members, deal stages, notes, tasks, and its meetings and phone calls.

```ts
const worker = syncWorker({ app, store, query, sources: [attioCrm()], onChanges });
await worker.enable(connectionId, owner, { streams: ['contacts', 'companies'] });
```

- **One shape:** [`crmRecord`](crm.md) reads these records in the same shape as HubSpot's, Pipedrive's and Salesforce's.
- **Every pass reads every list.** Attio keeps no time of a record's last change and no list takes one, so there is no pass that asks only for what changed: every hour with the default schedule, 500 people, companies, deals, tasks or phone calls a request, 200 meetings and 50 notes. `onChanges` still gets a record only when its content changed.
- **Stored under its own id:** Attio answers a record's `id` as an object with the workspace's id in it. The record is stored with the one id that names it in its list as `id`: the `record_id`, `note_id`, `task_id`, `meeting_id`, `workspace_member_id` or `status_id`.
- **Deals and stages** need the Deal object, which a workspace admin switches on: Attio has it off by default. The stages are the statuses of the deal's `stage` attribute, archived ones too.
- **Notes and tasks** may name the object of a record by its id, which differs from one workspace to the next. They are stored with the object's slug, such as `people`, from one more request a pass.
- **Activities** are the meetings, in the order of their start, and then the phone calls logged as activity records. Attio marks both lists as beta, and lists meetings only for a token of the workspace, not of one person. Emails are not read: Attio lists them only for records, addresses or a domain that you name.
- **Deletions:** A member or a stage missing from one pass is marked deleted. Any other record is marked when two passes in a row do not find it: the lists are read by position, and a record deleted during a pass moves the ones after it.
- **Arguments:** No stream takes any, and one that is given some fails each turn with `args_unsupported`.
- **Pace:** One request every 120 ms. Attio allows 100 reads a second, and 10 a second for the notes. It also weighs each query of records by its sorting and the number of records, and answers a `429` with the time to try again, which the client waits for.
- **Scopes:** `record_permission:read` and `object_configuration:read` for people, companies, deals and stages, `user_management:read` for members and tasks, `note:read`, `task:read`, `meeting:read`, and `activity_record:read` with `activity_configuration:read` for phone calls. A stream whose scope is missing fails, and the others go on.
- **Not read from a real workspace yet:** the source follows Attio's reference, read 2026-12-28.

## Fake (`0-integrations/attio/fake`)

The `0-integrations/attio/fake` module provides `fakeAttio({ workspace: token => ... })`. Supply `tasks`, `emails` and `meetings` arrays on the workspace to grant access. An empty array grants access to an empty collection. Omit an array to simulate a missing permission. For `attioCrm`, it lists every task and every meeting when no record is named, and takes `objects` (each with `id.object_id` and `api_slug`), `stages` (the statuses of the deal's `stage`) and `calls` (the records of the `phone_calls` activity, refused when left out).
