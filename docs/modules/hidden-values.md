# `hidden-values`

`hideValues` (`0-integrations/hidden-values`) keeps what you name out of an assistant's hands: a field such as a salary, or any text with a card number in it. The model does not read it in a result, and cannot send it in a call.

```ts
import { hideValues } from '0-integrations/hidden-values';
import { agentTools } from '0-integrations/tools';

const tools = hideValues(agentTools(hubspot, api), {
  fields: ['salary', 'social_security_number'],
  values: ['card', 'iban', /\bACME-\d+/],
});
```

| Option | What it is |
|---|---|
| `fields` | Names of fields, as the provider writes them. Only its letters and digits count, with or without accents, so `social_security_number` is `socialSecurityNumber` too. |
| `values` | What to look for inside every text and number: `'card'` (a payment card's number, with the networks' first digits and the check digit), `'iban'`, `'email'`, or a regular expression of your own. |

Give at least one. Rules that would hide nothing throw `hidden_values_missing`.

## In a result

- **A hidden field's value becomes `[hidden]`**, at any depth, and whatever is under it goes with it. The model sees that there is one and that it may not read it.
- **A hidden value becomes `[hidden]` inside its text**, and the rest of the text stays. Full-width digits, signs that take no room, and the codes of a web address or a page (`ana%40example.com`) do not get one past: the whole text is then hidden.
- **Records kept as JSON text** inside a record are read the same way. Any other text that gives a hidden field a value, such as `Salary: 4000`, `salary=4000` or `<salary>4000</salary>`, is hidden whole.
- **When in doubt, nothing is shown.** A table names its columns in one place and has the values in another, so a result in which `salary` is itself a value throws [`ResultBlocked`](errors.md): in a list of columns, at the head of a CSV text, or as `{ name: 'salary', value: '4000' }`. So does a field whose name holds a hidden value, and anything that is not plain JSON data.

`ResultBlocked` means that the call was made. [`mcpHandler`](mcp.md) says so to the assistant, for it not to write again.

## In a call

A call is refused before anything is sent, with `value_blocked: <argument>`, when its arguments

- have a field you hide, or hold a value you hide,
- or name a hidden field in any text: `SELECT salary FROM employees`, a sort, a filter. Otherwise a model could ask for the field under another name, or find its value by asking whether it is over 4,000.

So with `fields: ['salary']`, a note that says "we spoke about salary" is refused too.

## With the other tools

Hide first, then [`searchTools`](tools.md#many-connections-two-tools), so that the refusal names the argument. With [`toolApprovals`](approvals.md), `hideValues(approvals.guard(tools, …), rules)` refuses a call before a person is asked about it.

## Limits to know

- **Name a field as the provider does.** HubSpot calls a customer's own field by its internal name, and a label in your app is another word. Look at a real record first.
- **A table with single spaces between its columns** is not seen as one, nor is a text with a line of headings that end in a colon, whose rows are in another field.
- **A common word hides a lot.** A `fields` of `email` or `name` also matches a record whose type is "email", and holds its whole result back.
- **It knows names and patterns, not meaning.** A note that says "she earns 4,000" is shown, unless a pattern of yours finds it. So is a card number cut in two fields, or a value that was encoded twice or in base64.
- **The groups of a card or an IBAN** may have up to three spaces, line breaks, dots or dashes between them. With more, or with words between them, it is not found.
- **`card` and `iban` check the check digits**, so a mistyped number is not hidden, and a long id can pass for a card by chance.
- **A page's `cursor` is a text too.** If a provider puts a hidden value in it, the cursor is hidden and the list cannot go on.
- **Errors are left as they are.** The library's own never hold a provider's text. Look at what tools of your own throw.
- **Your regular expressions run on every text** of every result. Keep them simple.
