import { defineProvider } from '../catalogue.js';

/** Linear: OAuth 2, an app private to its workspace until made public
 * (https://linear.app/developers/oauth-app-manifests), or a personal key, bare; a 429 with `Retry-After`
 * (https://linear.app/developers/rate-limiting). Webhooks: hex HMAC-SHA256 of the body in `Linear-Signature`; the
 * body's `webhookTimestamp`, in ms, within a minute (https://linear.app/developers/webhooks). Types:
 * https://raw.githubusercontent.com/linear/linear/master/packages/sdk/src/schema.graphql */
const fields = 'id title url state { id name } team { id } createdAt updatedAt';
const issue = { id: 'string', title: 'string', url: 'string', state: { id: 'string', name: 'string' }, team: { id: 'string' },
  createdAt: 'string', updatedAt: 'string' } as const;
const page = { first: { in: 'variables', type: 'integer' } } as const;
const pageInfo = { hasNextPage: 'boolean', 'endCursor?': 'string' } as const;
const written = { 'issue?': issue, success: 'boolean' } as const;
const guide = 'https://linear.app/developers/graphql';

export const linear = defineProvider({
  id: 'linear', name: 'Linear', docs: `${guide}#authentication`,
  categories: ['tasks'],
  fields: [{ name: 'apiKey', title: 'Personal API key', secret: true,
    help: 'Create it in your account settings, under Security & Access, with Write access to the teams the app works on: a key can be limited to some permissions and teams, and admins can stop members creating keys.' }],
  auth: [{ kind: 'oauth2', authorizeUrl: 'https://linear.app/oauth/authorize', tokenUrl: 'https://api.linear.app/oauth/token',
    scopeSeparator: ',', authorizeParams: { response_type: 'code' } }, { kind: 'key', send: { header: 'authorization' } }],
  scopes: { default: ['read', 'issues:create'] },
  // The refresh token first: Linear's OAuth page names the endpoint and its `token` field, not which token to send nor
  // what revoking one ends (https://linear.app/developers/oauth-2-0-authentication). RFC 7009 does: "If the particular
  // token is a refresh token and the authorization server supports the revocation of access tokens, then the
  // authorization server SHOULD also invalidate all access tokens based on the same authorization grant"
  // (https://www.rfc-editor.org/rfc/rfc7009#section-2.1).
  revoke: { url: 'https://api.linear.app/oauth/revoke', token: ['refresh', 'access'] },
  http: { baseUrl: 'https://api.linear.app/graphql', retry: {} },
  paging: { issues: { kind: 'cursor', next: 'data.issues.pageInfo.endCursor', more: 'data.issues.pageInfo.hasNextPage', send: { variables: 'after' } },
    teams: { kind: 'cursor', next: 'data.teams.pageInfo.endCursor', more: 'data.teams.pageInfo.hasNextPage', send: { variables: 'after' } } },
  identify: { request: { graphql: 'query Me { viewer { id name email } }' }, id: 'data.viewer.id',
    name: ['data.viewer.name', 'data.viewer.email'] },
  errors: { detail: 'errors.0.extensions.code', failed: { path: 'errors.0' } },
  webhook: { kind: 'hmac', header: 'linear-signature', timestamp: { path: 'webhookTimestamp', unit: 'epochMs', toleranceSeconds: 60 } },
  operations: {
    'issues.list': { docs: 'https://linear.app/developers/pagination', kind: 'read', paging: 'issues', records: 'data.issues.nodes',
      graphql: `query Issues($teamId: ID!, $first: Int, $after: String) { issues(filter: { team: { id: { eq: $teamId } } }, first: $first, after: $after) { nodes { ${fields} } pageInfo { hasNextPage endCursor } } }`,
      params: { teamId: { in: 'variables', type: 'string', required: true }, ...page },
      result: { data: { issues: { nodes: [issue], pageInfo } } } },
    'issues.get': { docs: `${guide}#queries-and-mutations`, kind: 'read',
      graphql: `query Issue($id: String!) { issue(id: $id) { ${fields} } }`,
      params: { id: { in: 'variables', type: 'string', required: true } }, result: { data: { issue } } },
    'issues.create': { docs: `${guide}#creating-and-editing-issues`,
      graphql: `mutation IssueCreate($input: IssueCreateInput!) { issueCreate(input: $input) { success issue { ${fields} } } }`,
      params: { input: { in: 'variables', required: true,
        type: { teamId: 'string', 'title?': 'string', 'description?': 'string', 'stateId?': 'string' } } },
      result: { data: { issueCreate: written } } },
    'issues.update': { docs: `${guide}#creating-and-editing-issues`,
      graphql: `mutation IssueUpdate($id: String!, $input: IssueUpdateInput!) { issueUpdate(id: $id, input: $input) { success issue { ${fields} } } }`,
      params: { id: { in: 'variables', type: 'string', required: true }, input: { in: 'variables', required: true,
        type: { 'title?': 'string', 'description?': 'string', 'stateId?': 'string', 'teamId?': 'string' } } },
      result: { data: { issueUpdate: written } } },
    'teams.list': { docs: `${guide}#queries-and-mutations`, kind: 'read', paging: 'teams', records: 'data.teams.nodes',
      graphql: 'query Teams($first: Int, $after: String) { teams(first: $first, after: $after) { nodes { id name createdAt updatedAt } pageInfo { hasNextPage endCursor } } }',
      params: page,
      result: { data: { teams: { nodes: [{ id: 'string', name: 'string', createdAt: 'string', updatedAt: 'string' }], pageInfo } } } },
  },
});
