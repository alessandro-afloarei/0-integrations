# Close

`closeCrm()` (`0-integrations/close`) is a source for [`syncWorker`](sync.md#syncworker), with the streams `contacts`, `companies`, `deals`, `owners`, `stages`, `notes`, `tasks` and `activities`: Close's contacts, leads, opportunities, users, opportunity statuses, notes, tasks, and its calls, meetings and emails.

```ts
const worker = syncWorker({ app, store, query, sources: [closeCrm()], onChanges });
await worker.enable(connectionId, owner, { streams: ['contacts', 'companies'] });
```

- **One shape:** [`crmRecord`](crm.md) reads these records in the same shape as the other CRMs'. In Close the company is the lead, and a contact, an opportunity, a note, a task and an activity are on one.
- **Read by time, not by position.** Close stops a list read by position at a number that differs by list: 15,000 contacts, and 250,000 leads or 35,000 for some organisations. So each request starts at the time of the last record read, and goes deeper by position only among records of that one time, which are handed over together. An organisation of any size is read in full.
- **Changes:** Between full passes, `contacts`, `companies`, `deals` and `tasks` ask only for what changed, by the time of the change.
- **Notes and activities are read in full on every pass:** their lists filter by the time a record was made and not by the time it changed. That is every hour with the default schedule, 100 a request. Give them a longer interval where an organisation has many emails.
- **Contacts and leads are searched,** 200 a request, since their lists have no filter by time. A search returns only the fields it is asked for: the standard ones of Close's reference and the custom fields of the organisation, shared ones too, which cost one more request a pass. A field outside both, such as a contact's `timezone`, is not stored.
- **Tasks** are the tasks of leads. The other items of the Close inbox, such as a missed call or an email to answer, are not read.
- **Activities** are the calls, then the meetings, then the emails. An email that is a draft or scheduled is in the list too, with no time it was sent.
- **Owners** are the users of the organisation, 1,000 a request. **Stages** are the opportunity statuses of every pipeline, in one answer: one missing from a pass is marked deleted.
- **Deletions:** Any other record is marked deleted when two full passes in a row do not find it.
- **Arguments:** No stream takes any, and one that is given some fails each turn with `args_unsupported`.
- **Pace:** One request every 100 ms. Close publishes no number for its limits. It answers a request over them with a `429` and the seconds to wait, which the client waits for.
- **Sign-in:** The entry signs in with OAuth 2, or with an API key: [`signInWith(close, 'key')`](connect.md#an-entry-with-two-sign-ins). The source works with both. A person who may not see every lead is refused the contacts and the activities by Close.
- **Not read from a real organisation yet:** the source follows Close's reference, read 2026-12-28. The search for leads and contacts is put together from the reference's description of a query, which shows no example of this one.

Every other Close operation is on the [catalogue entry](../providers/close.md).

## Limits to know

- **Records of one millisecond:** a pass fails with `invalid_response` when 5,000 records of one list were made, or changed, in the same millisecond. A search stops at 10,000 results with nothing that tells it from the end of the list.
- **A record changed during a pass** can come twice in it, and is handed to `onChanges` once.
- **A lead or a contact just made or changed** may be missing from a search for a few moments. The next pass reads it: a changes pass starts some minutes before the last one began.

## Fake (`0-integrations/close/fake`)

`fakeClose({ apiKey, leads?, contacts?, opportunities?, tasks?, notes?, calls?, meetings?, emails?, users?, statuses?, customFields? })` (or a function that returns it, to change the organisation between requests) is an organisation reached with an API key. It answers the sign-in check, the lists with `_limit`, `_skip`, `_order_by` and the filters by date, the search of leads and contacts from a time on, with a cursor and only the fields that are named, and the custom fields, the users and the opportunity statuses. It refuses another key with a `401`. Each record needs an `id`, and a `date_created` and a `date_updated` to be found by them. It has no OAuth sign-in: use [`fakeProvider`](testing.md) for that.
