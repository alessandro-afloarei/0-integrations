import type { Route } from '../testing.js';

type Row = Readonly<Record<string, unknown>> & { Id: string };
type SalesforceObject = 'Contact' | 'Account' | 'Opportunity' | 'User' | 'OpportunityStage' | 'Note' | 'Task' | 'Event';
/** An object the org made is under its API name, such as `Invoice__c`. `domain` is the acme of acme.my.salesforce.com. `batch` is the most rows of one answer: the rest of a query is at its `nextRecordsUrl`. */
export type FakeSalesforceOrg = { domain: string; token: string; batch?: number } & { readonly [O in SalesforceObject | `${string}__c`]?: readonly Row[] };

const QUERY = /^SELECT (.+) FROM (Contact|Account|OpportunityStage|Opportunity|User|Note|Task|Event|[a-zA-Z]\w*__c)(?: WHERE (.+))? ORDER BY Id LIMIT (\d+)$/u;
const API = '/services/data/v67.0';

/**
 * An org reached with an access token: who is signed in, the list of its objects, and the queries `salesforceCrm` sends, with their fields, `SystemModstamp >=`, `Id >` and `LIMIT`.
 * Pass a function to change what the org holds between requests.
 */
export function fakeSalesforce(input: FakeSalesforceOrg | (() => FakeSalesforceOrg)): Route[] {
  const org = () => (typeof input === 'function' ? input() : input);
  const at = (path: string | RegExp) => ({ origin, pathname }: URL) => origin === `https://${org().domain}.my.salesforce.com`
    && (typeof path === 'string' ? pathname === path : path.test(pathname));
  const signedIn = (request: Request, answer: () => Response) => (request.headers.get('authorization') === `Bearer ${org().token}` ? answer()
    : Response.json([{ message: 'Session expired or invalid', errorCode: 'INVALID_SESSION_ID' }], { status: 401 }));
  // The rows a query still owes, by the locator of its `nextRecordsUrl`.
  const owed = new Map<string, Row[]>();
  let issued = 0;
  const answer = (rows: Row[]) => {
    const records = rows.slice(0, org().batch ?? rows.length), rest = rows.slice(records.length), locator = `01g${String(issued++).padStart(15, '0')}-${String(records.length)}`;
    if (rest.length > 0) owed.set(locator, rest);
    return Response.json({ totalSize: rows.length, done: rest.length === 0, ...(rest.length > 0 && { nextRecordsUrl: `${API}/query/${locator}` }), records });
  };
  const malformed = () => Response.json([{ message: 'unexpected token', errorCode: 'MALFORMED_QUERY' }], { status: 400 });
  return [
    { method: 'GET', url: at('/services/oauth2/userinfo'), respond: request => signedIn(request, () => Response.json({ user_id: '005000000000001AAA', organization_id: '00D000000000001AAA', name: 'Fake user', email: 'fake@example.com' })) },
    { method: 'GET', url: at(`${API}/query`), respond: request => signedIn(request, () => {
      const [, select, object, where = '', limit] = QUERY.exec(new URL(request.url).searchParams.get('q') ?? '') ?? [];
      if (select === undefined || object === undefined) return malformed();
      const conditions = where === '' ? [] : where.split(' AND ')
        .map(condition => /^(?:SystemModstamp >= (\S+)|Id > '(\w+)'|\(TaskSubtype NOT IN \(([^)]+)\) OR TaskSubtype = null\)|TaskSubtype IN \(([^)]+)\)|(IsChild = false))$/u.exec(condition));
      if (conditions.includes(null)) return malformed();
      const since = Math.max(0, ...conditions.map(found => Date.parse(found?.[1] ?? '') || 0)), after = conditions.map(found => found?.[2]).find(Boolean) ?? '';
      // The subtypes a query leaves out.
      const left = (conditions.map(found => found?.[3]).find(Boolean) ?? '').split(', '), kept = conditions.map(found => found?.[4]).find(Boolean)?.split(', ');
      const parents = conditions.some(found => found?.[5] !== undefined);
      const held = org()[object as SalesforceObject];
      if (held === undefined && object.endsWith('__c')) return Response.json([{ message: `sObject type '${object}' is not supported.`, errorCode: 'INVALID_TYPE' }], { status: 400 });
      // In the order of the ids, as text.
      const rows = [...held ?? []].sort((a, b) => (a.Id < b.Id ? -1 : 1))
        .filter(row => row.Id > after && (Date.parse(String(row.SystemModstamp)) || 0) >= since && !left.includes(`'${String(row.TaskSubtype)}'`)
          && (kept === undefined || kept.includes(`'${String(row.TaskSubtype)}'`)) && !(parents && row.IsChild === true)).slice(0, Number(limit));
      const names = select === 'FIELDS(ALL)' ? null : select.split(', ');
      return answer(rows.map(row => ({ attributes: { type: object, url: `${API}/sobjects/${object}/${row.Id}` },
        ...(names === null ? row : Object.fromEntries(names.map(name => [name, row[name] ?? null]))), Id: row.Id })));
    }) },
    // Its own objects, labelled by their names, beside one of every org and the settings of a package.
    { method: 'GET', url: at(`${API}/sobjects`), respond: request => signedIn(request, () => Response.json({ sobjects: [
      { name: 'Account', label: 'Account', labelPlural: 'Accounts', custom: false, customSetting: false, queryable: true },
      { name: 'pkg__Settings__c', label: 'Settings', labelPlural: 'Settings', custom: true, customSetting: true, queryable: true },
      ...Object.keys(org()).filter(name => name.endsWith('__c')).map(name => ({ name, label: name.slice(0, -3), labelPlural: `${name.slice(0, -3)}s`, custom: true, customSetting: false, queryable: true }))] })) },
    { method: 'GET', url: at(new RegExp(`^${API}/query/[\\w-]+$`, 'u')), respond: request => signedIn(request, () => {
      const locator = new URL(request.url).pathname.split('/').at(-1) ?? '', rows = owed.get(locator);
      owed.delete(locator);
      return rows ? answer(rows) : Response.json([{ message: 'invalid query locator', errorCode: 'INVALID_QUERY_LOCATOR' }], { status: 400 });
    }) },
  ];
}
