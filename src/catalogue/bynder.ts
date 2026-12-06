import { defineProvider } from '../catalogue.js';
import { pathStr } from '../catalogue-helpers.js';
const media = 'https://developers.bynder.com/apis/asset-management-api-1/versions/64e724cb-c252-4fd4-a0fa-ba559b3e4044';
const asset = { id: 'string', 'name?': 'string', 'type?': 'string', 'extension?': ['string'], 'fileSize?': 'integer', 'dateCreated?': 'string', 'dateModified?': 'string', 'brandId?': 'string' } as const;
const oauth = 'https://{portal}.bynder.com/v6/authentication/oauth2';
export const bynder = defineProvider({
  id: 'bynder', name: 'Bynder', docs: 'https://developers.bynder.com/getting-started', categories: ['storage'],
  fields: [{ name: 'portal', title: 'Bynder portal', help: 'The part before .bynder.com in your portal\'s address. A portal at another address (on getbynder.com, or on a domain of its own) cannot connect here.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: `${oauth}/auth`, tokenUrl: `${oauth}/token`, authorizeParams: { response_type: 'code' }, help: 'It can read your Bynder user, the assets you can see in Bynder with their files, download locations and versions, recently removed assets, and collections with the assets in them. It never reaches more than your Bynder user can already do. Downloading a file needs Bynder\'s MEDIAHIGHRES role, and ARCHIVEDOWNLOAD, DOWNLOADWATERMARK or KEYVISUALSDOWNLOAD for an archived, watermarked or limited-usage asset.' }],
  scopes: { default: ['offline', 'current.user:read', 'asset:read', 'collection:read'] },
  http: { baseUrl: 'https://{portal}.bynder.com/api/v4', host: '*.bynder.com' },
  identify: { request: { path: '/currentUser/' }, id: 'id', name: ['email', 'username'] },
  errors: { detail: 'code' },
  paging: { page: { kind: 'page', send: { query: 'page' } } },
  operations: {
    'collections.list': { docs: 'https://developers.bynder.com/apis/collections-api-1/versions/fa75179f-d3db-46c2-8693-3128e9d35db4', path: '/collections', paging: 'page', params: { limit: { in: 'query', type: 'integer', description: 'Collections per page, 50 by default, at most 1000.' } }, result: [{ id: 'string', 'name?': 'string', 'description?': 'string', 'isPublic?': 'boolean', 'collectionCount?': 'integer', 'dateCreated?': 'string', 'dateModified?': 'string', 'userId?': 'string' }] },
    'assets.list': { docs: media, path: '/media/', paging: 'page', params: { collectionId: { in: 'query', type: 'string', description: 'Only the assets of this collection.' }, limit: { in: 'query', type: 'integer', description: 'Assets per page, 50 by default, at most 1000.' } }, result: [asset] },
    'assets.get': { docs: media, path: '/media/{id}', params: { id: pathStr }, result: asset },
    'assets.download': { docs: 'https://developers.bynder.com/apis/download-api-1/versions/db8ee3be-70cd-48de-aa00-e2e94ab0239a', path: '/media/{id}/download', result: 'bytes', link: 's3_file', params: { id: pathStr } },
  },
});
