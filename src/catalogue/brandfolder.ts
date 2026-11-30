import { defineProvider } from '../catalogue.js';

/** Brandfolder by Smartsheet: a user's API key as Bearer. Each answer holds what that user can reach, and the key does
 * whatever the user can, deleting and inviting included. Its API License Agreement, Smartsheet's Developer Program
 * Agreement, offers an app to other customers "only after Smartsheet reviews and provides its written approval": the
 * key is for your own account. An asset's expiring link `thumbnail_url` is left out; no `fields` asks `cdn_url`. */
const ref = 'https://developers.smartsheet.com/api/brandfolder/openapi';
const section = { id: 'string', 'type?': 'string',
  'attributes?': { 'name?': 'string', 'default_asset_type?': 'string', 'position?': 'integer' } } as const;
const asset = { id: 'string', 'type?': 'string',
  'attributes?': { 'name?': 'string', 'description?': 'string', 'approved?': 'boolean' } } as const;
const brandfolderId = { brandfolder_id: { in: 'path', type: 'string', required: true } } as const;

export const brandfolder = defineProvider({
  id: 'brandfolder', name: 'Brandfolder', docs: 'https://developers.smartsheet.com/api/brandfolder/guides/basics/authentication',
  categories: ['storage'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true,
    help: 'For your own account: copy it from brandfolder.com/profile#integrations. It can do whatever your Brandfolder user can, deleting and inviting included.' }],
  // Brandfolder's agreement page redirects to this one; the approval is its section 2.1:
  // https://www.smartsheet.com/legal/developer-program-agreement
  auth: [{ kind: 'key' }],
  // Every V4 request names both media types. A 429, with no wait stated:
  // https://developers.smartsheet.com/api/brandfolder/error-codes
  http: { baseUrl: 'https://brandfolder.com/api/v4', headers: { accept: 'application/json', 'content-type': 'application/json' },
    retry: {} },
  // https://developers.smartsheet.com/api/brandfolder/guides/recipes/get-user-account-information
  identify: { request: { path: '/users/whoami' }, id: 'data.id', name: 'data.attributes.email' },
  // Pages count from 1, and `meta.total_pages` says how many there are.
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'data', total: { pages: 'meta.total_pages' } } },
  operations: {
    // The Brandfolders a section belongs to.
    'brandfolders.list': { docs: `${ref}/brandfolders/list-brandfolders`, path: '/brandfolders',
      result: { data: [{ id: 'string', 'type?': 'string', 'attributes?': { 'name?': 'string', 'privacy?': 'string', 'slug?': 'string' } }] } },
    'sections.list': { docs: `${ref}/sections/opidapiv4sectionsget`, path: '/brandfolders/{brandfolder_id}/sections',
      params: brandfolderId, result: { data: [section] } },
    // Adds a section to a Brandfolder; no page says what a name already in use does.
    'sections.create': { docs: `${ref}/sections/opidapiv4brandfolderssectionsbybrandfolderidpost`, method: 'POST', kind: 'write',
      path: '/brandfolders/{brandfolder_id}/sections',
      params: { ...brandfolderId, data: { in: 'body', type: { attributes: { name: 'string', default_asset_type: 'string' } }, required: true,
        description: '`default_asset_type` is GenericFile, Color, Font, ExternalMedium, Person, Press or Text; Brandfolder advises GenericFile for assets added through the API.' } },
      result: { data: section } },
    'assets.list': { docs: `${ref}/assets/opidapiv4sectionsassetsbysectionidget`, path: '/sections/{section_id}/assets', paging: 'page',
      records: 'data', params: { section_id: { in: 'path', type: 'string', required: true },
        per: { in: 'query', type: 'integer', description: 'Assets per page, 100 by default, at most 3000.' } },
      result: { data: [asset] } },
    'assets.get': { docs: `${ref}/assets/opidapiv4assetsbyidget`, path: '/assets/{asset_id}',
      params: { asset_id: { in: 'path', type: 'string', required: true } }, result: { data: asset } },
  },
});
