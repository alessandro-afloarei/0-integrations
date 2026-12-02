import { defineProvider } from '../catalogue.js';

/** Bynder: OAuth 2 on the person's portal, `{portal}.bynder.com`; its client is registered in a portal's own settings,
 * so an app holds one client per portal it connects. Left out: an asset's `thumbnails`, `original`, `mediaItems`,
 * `videoPreviewURLs` and `transformBaseUrl`, and a collection's `cover`, all links to content. */
const media = 'https://developers.bynder.com/apis/asset-management-api-1/versions/64e724cb-c252-4fd4-a0fa-ba559b3e4044';
const asset = { id: 'string', 'name?': 'string', 'type?': 'string', 'extension?': ['string'], 'fileSize?': 'integer',
  'dateCreated?': 'string', 'dateModified?': 'string', 'brandId?': 'string' } as const;
const oauth = 'https://{portal}.bynder.com/v6/authentication/oauth2';

export const bynder = defineProvider({
  id: 'bynder', name: 'Bynder', docs: 'https://developers.bynder.com/getting-started',
  categories: ['storage'],
  fields: [{ name: 'portal', title: 'Bynder portal',
    help: 'The part before .bynder.com in your portal\'s address. A portal at another address (on getbynder.com, or on a domain of its own) cannot connect here.' }],
  // The API terms license use "for Customer's internal business purposes" and bind the third parties and end users a
  // customer gives access: https://www.bynder.com/en/legal/api-terms-of-use/
  auth: [{ kind: 'oauth2', authorizeUrl: `${oauth}/auth`, tokenUrl: `${oauth}/token`, authorizeParams: { response_type: 'code' },
    help: 'It can read your Bynder user, the assets you can see in Bynder with their files, download locations and versions, recently removed assets, and collections with the assets in them. It never reaches more than your Bynder user can already do. Downloading a file needs Bynder\'s MEDIAHIGHRES role, and ARCHIVEDOWNLOAD, DOWNLOADWATERMARK or KEYVISUALSDOWNLOAD for an archived, watermarked or limited-usage asset.' }],
  // `offline` as the OAuth 2.0 specification's examples ask it (`offline asset:read`); no page says what it grants:
  // https://developers.bynder.com/apis/o-auth-20-1/versions/09a25bc1-038b-40be-a677-10c314a6ec04
  // The others are the read scopes of https://developers.bynder.com/integrate
  scopes: { default: ['offline', 'current.user:read', 'asset:read', 'collection:read'] },
  // No revoke: its OAuth page documents none an app can call: https://developers.bynder.com/apis/o-auth-20-1/versions/09a25bc1-038b-40be-a677-10c314a6ec04
  // A 429 pauses the caller's address for five minutes, past any wait the engine takes: no retry.
  // https://developers.bynder.com/integrate
  http: { baseUrl: 'https://{portal}.bynder.com/api/v4', host: '*.bynder.com' },
  identify: { request: { path: '/currentUser/' }, id: 'id', name: ['email', 'username'] },
  errors: { detail: 'code' },
  // Pages count from 1; past 100,000 assets (`page * limit`) a page is refused, and the cursor that goes further is a
  // response header.
  paging: { page: { kind: 'page', send: { query: 'page' } } },
  operations: {
    'collections.list': { docs: 'https://developers.bynder.com/apis/collections-api-1/versions/fa75179f-d3db-46c2-8693-3128e9d35db4',
      path: '/collections', paging: 'page', params: { limit: { in: 'query', type: 'integer', description: 'Collections per page, 50 by default, at most 1000.' } },
      result: [{ id: 'string', 'name?': 'string', 'description?': 'string', 'isPublic?': 'boolean', 'collectionCount?': 'integer',
        'dateCreated?': 'string', 'dateModified?': 'string', 'userId?': 'string' }] },
    'assets.list': { docs: media, path: '/media/', paging: 'page',
      params: { collectionId: { in: 'query', type: 'string', description: 'Only the assets of this collection.' },
        limit: { in: 'query', type: 'integer', description: 'Assets per page, 50 by default, at most 1000.' } },
      result: [asset] },
    'assets.get': { docs: media, path: '/media/{id}', params: { id: { in: 'path', type: 'string', required: true } }, result: asset },
    // The answer's `s3_file` is the "URL from which you can download the requested asset file", fetched bare and never
    // handed over; its `disclaimer` is not read. No `type` is sent: its default is `original`. Bynder asks the person's
    // MEDIAHIGHRES role, and ARCHIVEDOWNLOAD, DOWNLOADWATERMARK or KEYVISUALSDOWNLOAD for an archived, watermarked or
    // limited-usage asset.
    'assets.download': { docs: 'https://developers.bynder.com/apis/download-api-1/versions/db8ee3be-70cd-48de-aa00-e2e94ab0239a',
      path: '/media/{id}/download', result: 'bytes', link: 's3_file', params: { id: { in: 'path', type: 'string', required: true } } },
  },
});
