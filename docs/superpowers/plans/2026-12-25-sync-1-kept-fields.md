# Sync 1 of 3: every field is kept. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each page of `client.walk` also carries the provider's items as they arrived, so a caller can store fields the entry does not declare.

**Architecture:** The walk already holds each provider item before it trims it to the declared shape. This plan hands that untrimmed list out as `raw`, beside the existing `records`. Nothing else in the walk changes.

**Tech Stack:** TypeScript, Node 22+, pnpm, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-24-sync-engine-design.md`, section "Part 1: every field is kept".

## Global Constraints

- One pull request for this plan, on its own branch from `main`. Plans 2 and 3 follow in order.
- Run `pnpm install` once before the first task. This worktree has no `node_modules`.
- No new runtime dependency.
- Additive: `sync()`, `client.walk` and every existing export keep working unchanged. `records`, `skipped`, `next` and `done` do not change.
- No `any`, no non-null `!`, no `eslint-disable`.
- `pnpm check` passes with 0 errors and 0 warnings before the commit.
- Docs under `docs/` use no relative links to files that do not exist (`src/providers-page.test.ts` checks them).
- Commit messages are one plain sentence, like the repo's history, and end with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.

## Review Focus

1. A page whose list is empty: `raw` is `[]`, not missing.
2. An operation with no `records` path, where each answer is one record: `raw` holds the answers.
3. An XML entry: `raw` holds the items as the XML reader produced them, before integer and boolean reading.
4. A list key that is absent on an optional-records operation: the page is skipped as today and adds nothing to `raw`.
5. Order: `raw` keeps the provider's order across several answers in one page.

Lines 1, 2, 3 and 5 are pinned by tests in Task 1. Line 4 is covered by the existing optional-records tests, which must still pass.

---

### Task 1: Walk pages carry `raw`

**Files:**
- Modify: `src/client.ts:20` (the `Walked` type) and `src/client.ts:259-275` (the `walked` generator)
- Modify: `src/sync.ts:10` (the `Page` type)
- Test: `src/client.test.ts`, `src/types.test.ts`
- Docs: `docs/modules/client.md` (section "A walk that resumes"), `docs/modules/sync.md` (the page shape), `CHANGELOG.md` (under "Unreleased")

**Interfaces:**
- Produces: `Walked<R> = { records: R[]; raw: unknown[]; skipped: (string | null)[]; next: Checkpoint | null; done: boolean }`. Plan 3 reads `raw`.
- Produces: the page handed to `sync()`'s `onPage` has the same `raw`.

- [ ] **Step 1: Write the failing tests in `src/client.test.ts`**

Put them beside the existing walk tests (search for `.walk('contacts.list'`), and build the client the way those tests do: `client(entry, { token: 'k', fetch: () => Promise.resolve(Response.json(...)) })`. Define one small entry in the test with `defineProvider`: cursor paging, one operation `items.list` with `records: 'items'` and `result: { items: [{ id: 'string' }] }`.

```ts
test('a walk page carries every item as the provider sent it', async () => {
  // the provider answers { items: [{ id: 'a', custom: { tier: 'gold' } }, { id: 7 }, { id: 'c' }], meta: { next: null } }
  const { value: page } = await api.walk('items.list').next();
  expect(page.records).toEqual([{ id: 'a' }, { id: 'c' }]);
  expect(page.skipped).toHaveLength(1);
  expect(page.raw).toEqual([{ id: 'a', custom: { tier: 'gold' } }, { id: 7 }, { id: 'c' }]);
});

test('an empty page has an empty raw list', async () => {
  // the provider answers { items: [], meta: { next: null } }
  const { value: page } = await api.walk('items.list').next();
  expect(page.raw).toEqual([]);
});

test('an operation with no records path puts each answer in raw', async () => {
  // a second operation, 'things.list', with paging and no `records`; the provider answers { id: 'a', extra: 1 }
  const { value: page } = await api.walk('things.list').next();
  expect(page.raw).toEqual([{ id: 'a', extra: 1 }]);
});

test('an XML walk keeps the items as the XML reader produced them', async () => {
  // reuse the entry of an existing XML walk test in this file; the provider sends an integer field as text
  const { value: page } = await xmlApi.walk(xmlOperation).next();
  expect(page.raw).toHaveLength(page.records.length + page.skipped.length);
  expect(JSON.stringify(page.raw)).toContain('"42"');
  expect(JSON.stringify(page.records)).toContain('42');
});
```

Add to `src/types.test.ts`, beside the existing `walk` type checks, one assertion that a walk page's `raw` is `unknown[]`.

- [ ] **Step 2: Run the tests to see them fail**

Run: `pnpm exec vitest run src/client.test.ts -t raw`
Expected: FAIL, `page.raw` is `undefined`.

- [ ] **Step 3: Add `raw` to the walk**

In `src/client.ts`:

- `Walked<R>` gains `raw: unknown[]`.
- In `walked`, the page starts with `raw: []`.
- Where `item === undefined`, push `answer` to `page.raw` as well as to `page.records`.
- Where the items are read from `found`, add all of `found` to `page.raw` before `parseEntries` runs. Items that fail the shape therefore stay in `raw`.

In `src/sync.ts`, the `Page` type gains `raw: unknown[]`. `sync()` itself does not change: it passes pages through.

- [ ] **Step 4: Run the tests to see them pass**

Run: `pnpm exec vitest run src/client.test.ts src/types.test.ts`
Expected: PASS, including every walk test that existed before.

- [ ] **Step 5: Update the docs**

- `docs/modules/client.md`, section "A walk that resumes": one paragraph. A page has `raw`, every item the provider returned for that page before it is trimmed to the declared shape. An item that fails its shape is in `raw` and is reported in `skipped`.
- `docs/modules/sync.md`: add `raw` where the page shape is described.
- `CHANGELOG.md`, under "Unreleased": "A walk page has `raw`, the provider's items before they are trimmed to the declared shape."

- [ ] **Step 6: Run the full check**

Run: `pnpm check`
Expected: 0 TypeScript errors, 0 ESLint warnings, `knip` clean, all tests pass.

- [ ] **Step 7: Commit**

```bash
git add src/client.ts src/sync.ts src/client.test.ts src/types.test.ts docs/modules/client.md docs/modules/sync.md CHANGELOG.md
git commit -m "Give each walk page the provider's items before they are trimmed"
```
