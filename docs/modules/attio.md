# Attio

`attioClient({ apiKey, fetch })` (`0-integrations/attio`) reads Attio workspaces, records, notes, members, and linked activity.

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

The `0-integrations/attio/fake` module provides `fakeAttio({ workspace: token => ... })`. Supply `tasks`, `emails` and `meetings` arrays on the workspace to grant access. An empty array grants access to an empty collection. Omit an array to simulate a missing permission.
