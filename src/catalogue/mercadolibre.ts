import { defineProvider } from '../catalogue.js';

/** The authorize hosts a page names: Argentina's, then the Brazil page's own and the Uruguay domain it names:
 * https://developers.mercadolivre.com.br/pt_br/autenticacao-e-autorizacao */
const authHosts = ['auth.mercadolibre.com.ar', 'auth.mercadolivre.com.br', 'auth.mercadolibre.com.uy'] as const;

/** Mercado Libre, a seller's account: a Mercado Pago application is another registration (its own entry). Orders also
 * carry `buyer` (nickname, email, phone, names, billing details), `payments` and `shipping`; the entry declares none.
 * A 429 asks backoff with jitter: https://developers.mercadolibre.com.ar/en_us/rate-limit-429-error. Notifications are
 * unsigned: https://developers.mercadolibre.com.ar/en_us/products-receive-notifications */
const order = { id: 'integer', 'status?': 'string', 'date_created?': 'string', 'date_closed?': 'string', 'date_last_updated?': 'string',
  'total_amount?': 'number', 'currency_id?': 'string' } as const;
const item = { id: 'string', 'title?': 'string', 'seller_id?': 'integer', 'category_id?': 'string', 'price?': 'number', 'currency_id?': 'string',
  'available_quantity?': 'integer', 'last_updated?': 'string' } as const;

export const mercadolibre = defineProvider({
  id: 'mercadolibre', name: 'Mercado Libre', docs: 'https://developers.mercadolibre.com.ar/en_us/authentication-and-authorization',
  categories: ['ecommerce'],
  fields: [{ name: 'authHost', title: 'Country', choices: authHosts, default: 'auth.mercadolibre.com.ar',
    help: 'Where the seller sells: Argentina (auth.mercadolibre.com.ar), Brazil (auth.mercadolivre.com.br) or Uruguay (auth.mercadolibre.com.uy). A seller in another country cannot connect yet.' }],
  // PKCE is sent: an application with PKCE enabled must send it, and the token request takes `code_verifier` "only if
  // the application has PKCE (Proof Key for Code Exchange) flow enabled". Each refresh returns a new refresh token, the
  // old one used once; a token unused for 4 months becomes invalid.
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://{authHost}/authorization', tokenUrl: 'https://api.mercadolibre.com/oauth/token',
    authorizeParams: { response_type: 'code' },
    help: 'Sign in with the seller\'s main Mercado Libre account: an operator or collaborator account is refused. The grant has the scopes the app was registered with. Read lets the app use every GET the API offers for the seller\'s account, such as its orders with buyers\' names, emails and phone numbers, and its listings; offline access keeps it connected. An app also registered with write can use every PUT, POST and DELETE the API offers a seller, such as listing, changing and closing items, leaving feedback on orders and blocking buyers. A connection unused for 4 months ends.' }],
  // The authorize request names no scope: an application's scopes are set when it is created, and these reads need
  // only read and offline_access: https://developers.mercadolibre.com.ar/en_us/register-your-application
  scopes: { default: [] },
  // No revoke yet, though one is documented: "Revoke user authorization" is a DELETE to
  // `/users/$USER_ID/applications/$APP_ID` with the access token, and the entry neither saves the user id nor has
  // the app id in a revoke's path (the waiting list): https://developers.mercadolibre.com.ar/en_us/manage-your-applications
  http: { baseUrl: 'https://api.mercadolibre.com', host: authHosts, retry: {} },
  identify: { id: 'tokenAnswer.user_id' },
  // `paging.total` counts the seller's items; an offset walk reads 1,000 at most (`search_type=scan` goes past it).
  paging: { offset: { kind: 'offset', send: { query: 'offset' }, list: 'results', total: { entries: 'paging.total' } } },
  operations: {
    // One page of the seller's orders: no page states the search's offset parameter.
    'orders.search': { docs: 'https://developers.mercadolibre.com.ar/en_us/manage-sales', path: '/orders/search',
      params: { seller: { in: 'query', type: 'integer', required: true, description: 'The seller\'s user id: the connection\'s account id.' } },
      result: { results: [order] } },
    'orders.get': { docs: 'https://developers.mercadolibre.com.ar/en_us/manage-sales', path: '/orders/{id}',
      params: { id: { in: 'path', type: 'integer', required: true } }, result: order },
    // The seller's item ids; `items.get` reads one item.
    'items.search': { docs: 'https://developers.mercadolibre.com.ar/en_us/items-and-searches', path: '/users/{user_id}/items/search',
      paging: 'offset', records: 'results',
      params: { user_id: { in: 'path', type: 'integer', required: true, description: 'The seller\'s user id: the connection\'s account id.' },
        limit: { in: 'query', type: 'integer', description: 'How many ids a page holds, at most 100 (50 by default).' } },
      result: { results: ['string'] } },
    // One item: the multiget `/items?ids=` is being deprecated for `/items/bulk?ids=`, whose answer no page shows:
    // https://developers.mercadolibre.com.ar/es_ar/items-y-busquedas
    'items.get': { docs: 'https://developers.mercadolibre.com.ar/en_us/list-products', path: '/items/{id}',
      params: { id: { in: 'path', type: 'string', required: true } }, result: item },
  },
});
