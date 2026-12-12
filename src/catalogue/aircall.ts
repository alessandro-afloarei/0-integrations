import { defineProvider } from '../catalogue.js';
import { pathInt } from '../catalogue-helpers.js';
export const aircall = defineProvider({
  id: 'aircall', name: 'Aircall', docs: 'https://developers.aircall.io/api-references', categories: ['phone'],
  fields: [{ name: 'apiId', title: 'API ID' }, { name: 'apiToken', title: 'API token', secret: true, help: 'For your own Aircall account: Aircall keeps API keys for your own tools, and an integration for other companies uses OAuth 2 as an approved Technology Partner.' }],
  auth: [{ kind: 'key', send: { basic: ['{apiId}', '{apiToken}'] } }],
  http: { baseUrl: 'https://api.aircall.io/v1', retry: { defaultWaitMs: 60000 } },
  identify: { request: { path: '/company' }, id: '{connection.apiId}', name: 'company.name' },
  operations: {
    'calls.transcript': {
      docs: 'https://developers.aircall.io/api-references#retrieve-a-transcription', path: '/calls/{callId}/transcription',
      params: { callId: pathInt }, notFound: 'null',
      result: { transcription: { 'id?': 'integer', 'call_id?': 'integer', 'call_created_at?': 'string', 'type?': 'string',
        content: { 'language?': 'string', utterances: [{ start_time: 'number', end_time: 'number', text: 'string',
          participant_type: 'string', 'phone_number?': 'string', 'user_id?': 'unknown' }] } } },
    },
  },
});
