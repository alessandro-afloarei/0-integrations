# `approvals`

`toolApprovals` (`0-integrations/approvals`) asks a person before an assistant's risky call runs. A delete runs only after they said yes to exactly that delete, and a yes is good once.

```ts
import { toolApprovals } from '0-integrations/approvals';
import { agentTools } from '0-integrations/tools';

const approvals = toolApprovals({
  keys,                                          // the same key store the handler has
  secret: process.env.APPROVALS_SECRET ?? '',
  url: id => `https://app.example.com/approve/${id}`,
});

// Where you give an assistant its tools:
const tools = approvals.guard(agentTools(hubspot, api, { allow: ['read', 'write', 'delete'] }), { person: userId, scope: connectionId });
```

| Option | What it is |
|---|---|
| `keys` | Your key store, [as the handler has it](credentials.md): `postgresKeys`, `redisKeys`, or your own if it has `get`. |
| `secret` | At least 32 random characters that you keep, and use for nothing else. What is kept of a call is encrypted with it. A missing or shorter one throws `secret_short`. |
| `url(id)` | The address of your page where a person reads the call and answers. |

`guard(tools, { person, scope, kinds? })` returns the same tools. Those of `kinds`, `['write', 'delete']` by default, run only after a yes. `person` is the id of who must answer, as your app knows them. `scope` is the connection's id, so a yes on one account is no use on another.

## What happens

1. The assistant calls `hubspot_contacts_delete` with `{ id: '7' }`. Nothing is sent. The call throws `ApprovalRequired`, with the `url` of your page. [`mcpHandler`](mcp.md) tells the assistant to give the person that link.
2. The person opens it, reads what the call does, and answers.
3. The assistant makes the same call again. It runs, with the arguments the person read.

- **Other arguments are another call**, with a question of their own. The order of the fields does not matter, every value does.
- **A yes is good once**, for ten minutes. It is spent when the call starts, so a call that fails has to be asked about again. Only one that never reached the provider keeps its yes, as when the person had to [connect](tools.md#a-sign-in-that-is-missing) first.
- **A no is kept for ten minutes.** Until then the same call throws `ApprovalDenied`, and the assistant is told not to make it again.
- **A question waits an hour.** Asked again in that time, it is the same question with the same link. A minute after the hour, the call gets a new one.
- **Nobody is asked about a call that lacks a required argument or has one the tool does not take.** It throws `param_missing` or `param_unknown`. Other mistakes come out only when the call runs.

## The page

`find(id, person)` resolves to `{ tool, description, kind, args }`, or to `null` when it is not this person's question, was answered, or is too old. `answer(id, person, allow)` keeps the answer, and resolves to `false` when there was nothing left to answer.

```ts
// GET /approve/:id
const person = await signedInUser(request);           // your own sign-in, from the session and nothing else
const call = await approvals.find(id, person);
if (!call) return page('This question is no longer open.');
return page(call);                                    // show call.description and every value of call.args as text

// POST /approve/:id
if (!sameOrigin(request)) return forbidden();         // your own protection for forms
const kept = await approvals.answer(id, person, form.get('answer') === 'yes');
return page(kept ? 'Thank you. Go back to your assistant.' : 'This question is no longer open.');
```

In a chat of your own, catch `ApprovalRequired` instead, show `find(error.id, person)` with two buttons, and run the tool again after `answer`.

## Limits to know

- **Answer only from a form the person sent.** A page that says yes when its address is opened can be opened by an assistant, or by a link preview. Protect the form as your other forms, and never make `find` or `answer` a tool.
- **Guard the tools first, then [`searchTools`](tools.md#many-connections-two-tools).** The other way round, a read through `run_tool` is asked about too once the list has a write.
- **The arguments are what the provider takes**, so a delete may show only an id. If the person needs a name to decide, read the record and show it beside the call.
- **Arguments up to 64 KiB.** Longer ones throw `args_invalid`. A key store of your own has to hold what you allow: the [contract](credentials.md#the-keys-contract) asks for 8 KiB, and the bundled ones hold more.
- **One person answers.** A call that needs two people, or a log of who said yes, is your app's to keep.
