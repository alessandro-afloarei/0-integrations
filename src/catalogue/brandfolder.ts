import { defineProvider } from '../catalogue.js';
import { pathStr } from '../catalogue-helpers.js';
const ref = 'https://developers.smartsheet.com/api/brandfolder/openapi';
const section = { id: 'string', 'type?': 'string', 'attributes?': { 'name?': 'string', 'default_asset_type?': 'string', 'position?': 'integer' } } as const;
const asset = { id: 'string', 'type?': 'string', 'attributes?': { 'name?': 'string', 'description?': 'string', 'approved?': 'boolean' } } as const;
const brandfolderId = { brandfolder_id: pathStr } as const;
export const brandfolder = defineProvider({
  id: 'brandfolder', name: 'Brandfolder', docs: 'https://developers.smartsheet.com/api/brandfolder/guides/basics/authentication', categories: ['storage'],
  fields: [{ name: 'apiKey', title: 'API key', secret: true, help: 'For your own account: copy it from brandfolder.com/profile#integrations. It can do whatever your Brandfolder user can, deleting and inviting included.' }],
  auth: [{ kind: 'key' }],
  http: { baseUrl: 'https://brandfolder.com/api/v4', headers: { accept: 'application/json', 'content-type': 'application/json' }, retry: {} },
  identify: { request: { path: '/users/whoami' }, id: 'data.id', name: 'data.attributes.email' },
  paging: { page: { kind: 'page', send: { query: 'page' }, list: 'data', total: { pages: 'meta.total_pages' } } },
  operations: {
    'brandfolders.list': { docs: `${ref}/brandfolders/list-brandfolders`, path: '/brandfolders', result: { data: [{ id: 'string', 'type?': 'string', 'attributes?': { 'name?': 'string', 'privacy?': 'string', 'slug?': 'string' } }] } },
    'sections.list': { docs: `${ref}/sections/opidapiv4sectionsget`, path: '/brandfolders/{brandfolder_id}/sections', params: brandfolderId, result: { data: [section] } },
    'sections.create': { docs: `${ref}/sections/opidapiv4brandfolderssectionsbybrandfolderidpost`, method: 'POST', kind: 'write', path: '/brandfolders/{brandfolder_id}/sections', params: { ...brandfolderId, data: { in: 'body', type: { attributes: { name: 'string', default_asset_type: 'string' } }, required: true, description: '`default_asset_type` is GenericFile, Color, Font, ExternalMedium, Person, Press or Text; Brandfolder advises GenericFile for assets added through the API.' } }, result: { data: section } },
    'assets.list': { docs: `${ref}/assets/opidapiv4sectionsassetsbysectionidget`, path: '/sections/{section_id}/assets', paging: 'page', records: 'data', params: { section_id: pathStr, per: { in: 'query', type: 'integer', description: 'Assets per page, 100 by default, at most 3000.' } }, result: { data: [asset] } },
    'assets.get': { docs: `${ref}/assets/opidapiv4assetsbyidget`, path: '/assets/{asset_id}', params: { asset_id: pathStr }, result: { data: asset } },
  },
});
