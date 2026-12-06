import { defineProvider } from '../catalogue.js';
import { bodyStr, pathStr } from '../catalogue-helpers.js';
const contact = { contact_id: 'string', 'email_address?': { address: 'string', 'permission_to_send?': 'string', 'confirm_status?': 'string' }, 'first_name?': 'string', 'last_name?': 'string', 'company_name?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const campaign = { campaign_id: 'string', 'name?': 'string', 'current_status?': 'string', 'type?': 'string', 'created_at?': 'string', 'updated_at?': 'string' } as const;
const limit = { in: 'query', type: 'integer', description: 'Results a page, 1 to 500; 50 by default.' } as const;
const guide = 'https://v3.developer.constantcontact.com/api_guide';
export const constantcontact = defineProvider({
  id: 'constantcontact', name: 'Constant Contact', docs: `${guide}/oauth2-authorization/server-flow`, categories: ['marketing'],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://authz.constantcontact.com/oauth2/default/v1/authorize', tokenUrl: 'https://authz.constantcontact.com/oauth2/default/v1/token', clientAuth: 'basicRaw', authorizeParams: { response_type: 'code' } }],
  scopes: { default: ['account_read', 'contact_data', 'campaign_data', 'offline_access'] },
  http: { baseUrl: 'https://api.cc.email/v3', retry: { defaultWaitMs: 1000, unless: [{ status: 429, path: 'error_key', equals: 'quota_exceeded' }] } },
  identify: { request: { path: '/account/summary' }, id: 'encoded_account_id', name: ['organization_name', 'contact_email'] },
  errors: { detail: ['0.error_key', 'error_key'] },
  paging: { next: { kind: 'nextUrl', next: '_links.next.href' } },
  operations: {
    'contactLists.list': { docs: `${guide}/contact-lists/lists-get-all`, path: '/contact_lists', paging: 'next', records: 'lists', result: { lists: [{ list_id: 'string', name: 'string', 'description?': 'string', 'favorite?': 'boolean', 'created_at?': 'string', 'updated_at?': 'string' }] } },
    'contacts.list': { docs: `${guide}/contacts/contacts-get-collection`, path: '/contacts', paging: 'next', records: 'contacts', params: { email: { in: 'query', type: 'string', description: 'An exact email address.' }, lists: { in: 'query', type: 'string', description: 'Comma-separated list_id values, up to 25: members of any of them.' }, status: { in: 'query', type: 'string', description: 'Comma-separated: all, active, deleted, not_set, pending_confirmation, temp_hold, unsubscribed. Contacts not deleted by default.' }, limit }, result: { contacts: [contact] } },
    'contacts.get': { docs: `${guide}/contacts/contacts-get-one`, path: '/contacts/{contact_id}', notFound: 'null', params: { contact_id: pathStr }, result: contact },
    'contacts.create': { docs: `${guide}/contacts/contacts-post-one`, method: 'POST', path: '/contacts', kind: 'write', params: { create_source: { in: 'body', type: 'string', enum: ['Contact', 'Account'], required: true, description: 'Who added the contact, which the page asks an integration to state accurately. Account sends no welcome or confirm opt-in email; Contact may send either.' }, email_address: { in: 'body', type: { address: 'string', 'permission_to_send?': 'string' }, description: 'permission_to_send: explicit, implicit, not_set, pending_confirmation, temp_hold or unsubscribed. Only with the contact\'s explicit permission: the page forbids opting a contact back in "without his or her own action and consent".' }, first_name: bodyStr, last_name: bodyStr, company_name: bodyStr, list_memberships: { in: 'body', type: ['string'], description: 'list_id values to subscribe the contact to, up to 50.' } }, anyOf: [['email_address'], ['first_name'], ['last_name']], result: contact },
    'emailCampaigns.list': { docs: `${guide}/email-campaigns/email-campaigns-collection`, path: '/emails', paging: 'next', records: 'campaigns', params: { limit }, result: { campaigns: [campaign] } },
    'emailCampaigns.get': { docs: `${guide}/email-campaigns/email-campaign-id`, path: '/emails/{campaign_id}', notFound: 'null', params: { campaign_id: pathStr }, result: campaign },
  },
});
