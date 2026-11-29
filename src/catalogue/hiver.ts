import { defineProvider } from '../catalogue.js';

/** Hiver: an API key an admin creates, Pro plan and up (https://hiverhq.com/pricing), Bearer, with an admin user's
 * access: https://help.hiverhq.com/hiver-api/hiver-api. Identify only checks it. One request a second per account,
 * 5,000 a day; repeated retries after a 429 can get the key blacklisted, so none is retried. No reply, conversation
 * create or customer list in the API. A note's create is a multipart form; its `mentions` list and its attachments are
 * left out: no page says how a list is written as a part. */
// A conversation's id is a number in a list and a string in a get.
const conversation = { id: 'unknown', 'status?': 'string', 'assignee?': { 'assignee_type?': 'string', 'assignee_id?': 'number' },
  'tag_ids?': 'unknown', 'gmail_thread_id?': 'string', 'private_permalink?': 'string', 'public_permalink?': 'string' } as const;
const limit = { limit: { in: 'query', type: 'integer', description: 'Results per page, 10 to 100; 10 by default.' } } as const;
const inbox = { inbox_id: { in: 'path', type: 'string', required: true } } as const;
const one = { ...inbox, conversation_id: { in: 'path', type: 'string', required: true, description: 'A Hiver conversation id or a Gmail thread id.' },
  user_email: { in: 'query', type: 'string',
    description: 'Required only when conversation_id is a Gmail thread id from that inbox user\'s own mailbox.' } } as const;
const ref = 'https://developer.hiverhq.com/hiver-api';

export const hiver = defineProvider({
  id: 'hiver', name: 'Hiver', docs: ref,
  categories: ['support'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'API access is on Hiver\'s Pro plan and up. Only a Hiver admin can make a key: Admin Panel > Integrations > Developer APIs > Create an API key, then switch the app on. It has an admin user\'s access.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://api2.hiverhq.com/v1' },
  identify: { request: { path: '/inboxes' } },
  paging: { next: { kind: 'cursor', next: 'data.pagination.next_page', send: { query: 'next_page' } } },
  operations: {
    'inboxes.list': { docs: `${ref}/inbox/list-all-the-inboxes`, path: '/inboxes', paging: 'next', records: 'data.results',
      params: limit,
      result: { data: { results: [{ id: 'string', 'display_name?': 'string', 'email?': 'string', 'channel_type?': 'string',
        'inbox_type?': 'string', 'created_at?': 'number', 'updated_at?': 'number' }] } } },
    'conversations.list': { docs: `${ref}/conversations/get-conversations-in-the-inbox`, path: '/inboxes/{inbox_id}/conversations',
      paging: 'next', records: 'data.results', params: { ...inbox, ...limit }, result: { data: { results: [conversation] } } },
    'conversations.get': { docs: `${ref}/conversations/get-a-conversation-in-the-inbox`,
      path: '/inboxes/{inbox_id}/conversations/{conversation_id}', params: one, result: { data: [conversation] } },
    'conversations.update': { docs: `${ref}/conversations/update-conversation-in-the-inbox`, method: 'PATCH',
      path: '/inboxes/{inbox_id}/conversations/{conversation_id}',
      params: { ...one, status: { in: 'body', type: { 'name?': 'string' }, description: 'name: open, close or pending.' },
        assignee: { in: 'body', type: { 'email?': 'string' } },
        tags: { in: 'body', type: { 'to_apply?': 'unknown', 'to_remove?': 'unknown' }, description: 'The tags to apply and to remove.' } } },
    // Adds a note to the conversation; with notify_all, every member of the inbox is notified.
    'notes.create': { docs: `${ref}/conversations/create-note-on-conversation`, method: 'POST', kind: 'write', multipart: true,
      path: '/inboxes/{inbox_id}/conversations/{conversation_id}/notes',
      params: { ...one, content: { in: 'form', type: 'string', required: true, description: 'The note: plain text, emoji and a safe subset of HTML.' },
        parent_note_id: { in: 'form', type: 'string', description: 'A note of the same conversation this one replies to.' },
        notify_all: { in: 'form', type: 'boolean', description: 'Notifies every inbox member and surfaces @all in the note.' } },
      result: { data: { id: 'string', 'conversation_id?': 'string', 'content?': 'string', 'parent_note_id?': 'string' } } },
  },
});
