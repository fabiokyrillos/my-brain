# Phase 31 report

## Header

- Phase: 31 — three small things: the conversations, a purchase out of a trip, the subcategory in the statement
- Version: 3.14.0 (média)
- Date: 2026-12-25
- Pull requests: one, with this file in it: "Phase 31: Conversas, viagens e fatura (3.14.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation. Phase 30 was merged as one pull request, #575, commit `8fe7fef` of `main`, from which production was built, in one deployment

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 0. What was left from phase 30 | done | the last line of the header. The sheets that open by a double click only where Windows is set to Brazil's format stay as they are: the owner will open one on their computer and say; nothing is asked of the app. "Preparando…", never shown: accepted |
| The SQL of the appendix, as given | done | `supabase/migrations/20261225031830_phase31_small_things.sql`; `supabase/tests/small_things_test.sql`, 89 tests |
| 1. Search, rename and delete a conversation | done | `src/lib/talk.ts`, `src/lib/conversation.ts`, `src/app/api/conversa/`, `src/components/talk-panel.tsx` |
| 2. The "x" takes any purchase out of a trip | done | `src/lib/trip-costs.ts`, `src/app/nos/costs.tsx`, `add-purchases.tsx`, `cost-actions.ts` |
| 3. The subcategory in the statement | done | `src/lib/statement.ts`, `src/app/financas/importar/`, `src/app/financas/subcategory-field.tsx` |
| Version, changelog, `DECISIONS.md`, `CLAUDE.md` (79 lines) | done | in the four |
| Lint, types, `npm test`, build, pgTAP | done | clean; 376 unit tests; 1,257 pgTAP tests in 27 files |
| No other SQL, no dependency | done | one file in `supabase/migrations/`; `package.json` changed only in its version |

## The fault to guard against

Production build against the local database, two invented members and an account that is not one, each round with its own data. The expected values were read straight from the database by the check, with none of the app's code. Every request that the server made went through a proxy that wrote it down and could refuse it, make it wait, or lose its answer.

| What was done, or seen | Result |
| --- | --- |
| **Conversations** | |
| Found by the title, by what the person wrote and by what the assistant answered, in other capitals, with and without accents; the piece is of the newest message that has the words | 10/10 |
| The words in bold, also where an accent differs; the count and the order; `%`, `_`, quotes and an emoji are characters; with one character, the list | 10/10 |
| Another member's conversation, one of WhatsApp, and an account that is not a member: nothing, ever | 10/10 |
| 25 that match: 20, and the line that asks for more words | 10/10 |
| Two answers out of order: the newer one stays; a search that fails: the words, and what was there stays; "×": the list as it was | 10/10 |
| A result opens at its message when that is in what is shown, at the end otherwise | 10/10 |
| A new title is in the head, the list and the search; 48 letters yes, 49 no; spaces and line breaks make one line; empty: the beginning of the conversation; its place in the list and all else stay | 10/10 |
| Deleted: its messages gone, and no other row of the database changed; what it saved is there; an action waiting for an answer is still in "Pendências" and works | 10/10 |
| The open one deleted: "Nova conversa", also after a reload; the last one deleted: the places that name it say the one that is now last, or none | 10/10 |
| An answer on its way: not deleted, and the words; a message sent from another tab to one already deleted: refused, and nothing is stored | 10/10 |
| Another member's id, one of WhatsApp, one that does not exist, no session, a form of another site: refused, with every row of the database compared before and after | 10/10 |
| **A purchase out of a trip** | |
| One that its date gave: out, of no trip; "Desfazer": as it was | 10/10 |
| Six instalments: all six, both ways | 10/10 |
| One given by hand, whose date is of this trip, of no trip and of another one: the place and the words of each | 10/10 |
| "Milhas e pontos"; one of no trip added back, by the other trip too | 10/10 |
| After each: the figures of "Custos", of the list of trips and of the year as the database says; the undecided line does not count one of no trip | 10/10 |
| A failure in the middle, an answer that is lost, two members at once: all or none, and the words say what is true | 10/10 |
| No row of another table changed; of `transactions`, only `trip_id` and `trip_none` (and `updated_at`, which the database moves by itself) | 10/10 |
| **The subcategory in the statement** | |
| The three headers are read; a wrong one is refused with the three named; a name of 41 letters is refused with its line | 10/10 |
| The same rows without the column: exactly what they gave before | 10/10 |
| One that the category has, in other capitals: chosen | 10/10 |
| A new one that ten rows name: made once, only on "Importar"; not made when its rows are not ticked | 10/10 |
| None; a purchase in instalments: every month has it | 10/10 |
| Category changed: the name looked for in the new one; what the person chose stays when the new category has it, and is emptied when not | 10/10 |
| A request changed by hand, with the subcategory of another category or a wrong one: refused, nothing written, no subcategory made; the same when the database fails | 10/10 |
| The import undone: its transactions gone, the subcategory stays | 10/10 |
| **All three** | |
| The keyboard alone: search, open a result, rename, delete with two presses, take a purchase out and undo, choose a subcategory in the review; what a screen reader is told at each step; the keyboard is never lost | 10/10 |
| 320, 390 and 1280 px, and 320 and 390 px at 200%: the list with its field and pencils, results with a long piece and the word in it, the dialog in its two states, "Custos" with the done line, the review with the three cases | 10/10 |
| No call to the model, none with the secret key; nothing of a conversation, a title or a search in any line of the server's log | 10/10 |

What the checks found in the app, corrected:

- With a long message on a narrow screen, the two lines of the piece ended before the word that was searched for, and no bold was seen. Now at most 16 letters come before it.
- The total at the foot of the review broke between "R$" and the number with large text.

The other failures along the way were of the checks: a due date before the closing day, rounds that shared a month and so saw each other's purchases, the trips after the sixth that were folded, and five sizes that pressed the same "x". They were corrected and the ten rounds of every check were run again on the final build; the table has those.

## Deviations

- **The count over the results is exact up to 49.** The database gives at most 50; at that number the line says "50 conversas ou mais com “…”".
- **A subcategory typed by hand in the review is also made only on "Importar"**, since the page promises that nothing is saved before. Elsewhere in the app it is made at once, as it was.
- **When the import fails after its new subcategories were made, these stay**, with no transaction in them. There is no function that does both at once, and no other SQL was allowed. The words then say that no transaction was saved, not that nothing was. Trying again uses them.
- **A purchase may be left moved when the way back fails too**: the change of several purchases is one call for each. The words then ask to look at the list.
- **A long title does not fit in its field on a phone**: as in every field of one line, it moves under the cursor.
- **The assistant** has no tool that takes a purchase out of a trip, so none had to follow the new rule.

## Verified, and where

- On the agent's machine: everything above.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, searched, deleted or imported.

## Not verified

- A file made by the owner's tool: that tool is not changed by this phase, and the files of the check were written by hand in the new form.
- How long the search takes on the hosted database. It reads every message of the member.
- A real screen reader: what was checked is what the page gives to one (names, states, and what is announced).
- Safari and the app opened from the home screen of an iPhone.

## Hosted database

Nothing applied in this phase by the agent. The SQL of the appendix was applied by the owner before it began, and nothing was called there.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 36,060 (35,350 before this phase).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 61 (27 SQL, 34 TypeScript); 60 before.
- Files in `supabase/migrations`: 30 (29 before).
- CI jobs: 1.

## Anything built that the prompt did not ask for

None, but for what "Deviations" says.

## Questions for the coordinator

None.

## Follow-ups for the owner

The acceptance script:

1. Open the conversations, type a word that you remember saying, and open what was found.
2. Rename a conversation by its pencil. Delete another, with the two presses, and see that what it saved is still in the app.
3. In "Custos" of a trip, press the "x" of a purchase "pelas datas", then "Desfazer".
4. Import a statement made by the tool after its update: the subcategories come filled.
