import { defineProvider } from '../catalogue.js';
import { bodyReq, bodyStr, pathStr } from '../catalogue-helpers.js';
const subscriber = { EmailAddress: 'string', 'Name?': 'string', 'Date?': 'string', 'ListJoinedDate?': 'string', 'State?': 'string', 'CustomFields?': 'unknown' } as const;
const listId = { listid: pathStr } as const;
const clientId = { clientid: { in: 'path', type: 'string', required: true, description: 'A client\'s ClientID, from GET /clients.json.' } } as const;
const pageSize = { pagesize: { in: 'query', type: 'integer', description: '1000 by default.' } } as const;
const written = { Name: bodyStr, MobileNumber: bodyStr, CustomFields: { in: 'body', type: [{ Key: 'string', Value: 'string' }] } } as const;
const consent = { in: 'body', type: 'string', required: true, description: 'Yes, No or Unchanged: whether opens and clicks may be tracked (a call without it is refused, code 214).' } as const;
const ref = 'https://www.campaignmonitor.com/api/v3-3';
export const campaignmonitor = defineProvider({
  id: 'campaignmonitor', name: 'Campaign Monitor', docs: 'https://www.campaignmonitor.com/api/v3-3/getting-started/', categories: ['marketing'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'From Account settings, API keys. Campaign Monitor prefers OAuth for an integration used by others, which connects with the OAuth 2 sign-in.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://api.createsend.com/oauth', tokenUrl: 'https://api.createsend.com/oauth/token', scopeSeparator: ',', authorizeParams: { type: 'web_server' } }, { kind: 'key', send: { basic: ['{apiKey}', 'x'] } }],
  scopes: { default: ['ManageLists', 'ImportSubscribers', 'ViewReports', 'CreateCampaigns'] },
  http: { baseUrl: 'https://api.createsend.com/api/v3.3' },
  errors: { detail: 'Code' },
  identify: { request: { path: '/clients.json' } },
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'Results', total: { pages: 'NumberOfPages' } } },
  operations: {
    'lists.list': { docs: `${ref}/clients/#getting-subscriber-lists`, path: '/clients/{clientid}/lists.json', params: clientId, result: [{ ListID: 'string', 'Name?': 'string' }] },
    'subscribers.list': { docs: `${ref}/lists/#active-subscribers-2`, path: '/lists/{listid}/active.json', paging: 'page', records: 'Results', params: { ...listId, ...pageSize }, result: { Results: [subscriber] } },
    'subscribers.get': { docs: `${ref}/subscribers/#getting-a-subscribers-details`, path: '/subscribers/{listid}.json', params: { ...listId, email: { in: 'query', type: 'string', required: true, description: 'A subscriber not in the list is an error with detail 203.' } }, result: subscriber },
    'subscribers.create': { docs: `${ref}/subscribers/#adding-a-subscriber`, method: 'POST', path: '/subscribers/{listid}.json', kind: 'write', params: { ...listId, EmailAddress: bodyReq, ...written, ConsentToTrack: consent }, result: 'string' },
    'subscribers.update': { docs: `${ref}/subscribers/#updating-a-subscriber`, method: 'PUT', path: '/subscribers/{listid}.json', params: { ...listId, email: { in: 'query', type: 'string', required: true, description: 'The subscriber\'s current email address.' }, EmailAddress: { in: 'body', type: 'string', description: 'A new email address.' }, ...written, ConsentToTrack: consent } },
    'campaigns.list': { docs: `${ref}/clients/#getting-sent-campaigns-2`, path: '/clients/{clientid}/campaigns.json', paging: 'page', records: 'Results', params: { ...clientId, ...pageSize }, result: { Results: [{ CampaignID: 'string', 'Name?': 'string', 'Subject?': 'string', 'SentDate?': 'string', 'TotalRecipients?': 'integer', 'WebVersionURL?': 'string' }] } },
    'campaigns.create': { docs: `${ref}/campaigns/#creating-draft-campaign`, method: 'POST', path: '/campaigns/{clientid}.json', params: { ...clientId, Name: bodyReq, Subject: bodyReq, FromName: bodyReq, FromEmail: bodyReq, ReplyTo: bodyReq, HtmlUrl: { in: 'body', type: 'string', required: true, description: 'The URL of the campaign\'s HTML content.' }, ListIDs: { in: 'body', type: ['string'] }, SegmentIDs: { in: 'body', type: ['string'], description: 'Sent instead of ListIDs.' } }, anyOf: [['ListIDs'], ['SegmentIDs']], result: 'string' },
  },
});
