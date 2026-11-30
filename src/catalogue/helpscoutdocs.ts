import { defineProvider } from '../catalogue.js';

/** Help Scout Docs: a user's Docs API key as the Basic user, `X` the password; another API and another principal than
 * `helpscout`'s Inbox API. No endpoint names the account: a connection has no account id, and identify only checks the
 * key. Each account shares one budget per 10 minutes, its reset in seconds; errors carry no machine code. Statuses:
 * https://developer.helpscout.com/docs-api/docs-status-codes/ */
const ref = 'https://developer.helpscout.com/docs-api';
const article = { id: 'string', 'number?': 'integer', 'collectionId?': 'string', 'status?': 'string', 'name?': 'string',
  'publicUrl?': 'string', 'createdAt?': 'string', 'updatedAt?': 'string' } as const;
const id = { id: { in: 'path', type: 'string', required: true, description: "The article's id or number." } } as const;
const pageSize = { pageSize: { in: 'query', type: 'integer', description: '50 by default, at most 100.' } } as const;
const written = { name: { in: 'body', type: 'string', description: 'Unique in its collection.' },
  slug: { in: 'body', type: 'string' }, categories: { in: 'body', type: ['string'], description: 'Category ids.' } } as const;
const status = 'published shows it on the public Docs site; notpublished keeps it in the admin.';

export const helpscoutdocs = defineProvider({
  id: 'helpscoutdocs', name: 'Help Scout Docs', docs: `${ref}/`,
  categories: ['docs'],
  fields: [{ name: 'apiKey', title: 'Docs API key', secret: true,
    help: "For your own Help Scout account: Help Scout's terms limit API use to your own internal business, and the Free plan does not include API access. Your Docs API key is under Your Profile > Security and Access; it shows only with the \"Docs: Create new, edit settings & Collections\" permission. It acts as you, within your role, and can also create, change and delete sites, collections, categories, redirects and articles, upload files and change site restrictions." }],
  auth: [{ kind: 'key', send: { basic: ['{token}', 'X'] } }],
  http: { baseUrl: 'https://docsapi.helpscout.net/v1', retry: { wait: { header: 'x-ratelimit-reset', unit: 's' } } },
  identify: { request: { path: '/collections' } },
  // Pages counted from 1, to the answer's `pages`, "Total number of pages available":
  paging: { articles: { kind: 'page', send: { query: 'page' }, list: 'articles.items', total: { pages: 'articles.pages' } },
    collections: { kind: 'page', send: { query: 'page' }, list: 'collections.items', total: { pages: 'collections.pages' } } },
  operations: {
    'articles.list': { docs: `${ref}/articles/list/`, path: '/collections/{collectionId}/articles', paging: 'articles',
      records: 'articles.items', params: { collectionId: { in: 'path', type: 'string', required: true }, ...pageSize },
      result: { articles: { items: [article] } } },
    'articles.search': { docs: `${ref}/articles/search/`, path: '/search/articles', paging: 'articles', records: 'articles.items',
      params: { query: { in: 'query', type: 'string', required: true }, collectionId: { in: 'query', type: 'string' } },
      result: { articles: { items: [{ id: 'string', 'number?': 'integer', 'collectionId?': 'string', 'status?': 'string',
        'name?': 'string', 'url?': 'string' }] } } },
    'articles.get': { docs: `${ref}/articles/get/`, path: '/articles/{id}', notFound: 'null', params: id, result: { article } },
    // Creates an article in a collection; it is not published unless `status` says so.
    'articles.create': { docs: `${ref}/articles/create/`, method: 'POST', path: '/articles',
      params: { collectionId: { in: 'body', type: 'string', required: true }, ...written,
        name: { in: 'body', type: 'string', required: true, description: 'Unique in its collection.' },
        text: { in: 'body', type: 'string', required: true, description: 'Plain text or HTML.' },
        status: { in: 'body', type: 'string', enum: ['published', 'notpublished'], description: status } } },
    // Every field is optional (a category, related or keyword list left out is kept); publishing, or new text on a
    // published article, deletes its saved draft.
    'articles.update': { docs: `${ref}/articles/update/`, method: 'PUT', path: '/articles/{id}',
      params: { ...id, ...written,
        text: { in: 'body', type: 'string', description: 'Plain text or HTML; on a published article it deletes its saved draft.' },
        status: { in: 'body', type: 'string', enum: ['published', 'notpublished'],
          description: `${status} Publishing deletes the article's saved draft.` } } },
    'collections.list': { docs: `${ref}/collections/list/`, path: '/collections', paging: 'collections', records: 'collections.items',
      params: { siteId: { in: 'query', type: 'string', description: "One site's collections; all without it." } },
      result: { collections: { items: [{ id: 'string', 'siteId?': 'string', 'number?': 'integer', 'name?': 'string',
        'visibility?': 'string', 'publicUrl?': 'string', 'createdAt?': 'string', 'updatedAt?': 'string' }] } } },
  },
});
