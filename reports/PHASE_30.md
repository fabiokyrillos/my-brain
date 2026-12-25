# Phase 30 report

## Header

- Phase: 30 — a copy of the data to keep outside
- Version: 3.13.0 (média)
- Date: 2026-12-24
- Pull requests: one, with this file in it: "Phase 30: Exportar meus dados (3.13.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation. Phase 29 was merged as one pull request, #574, commit `3ba5d68` of `main`, from which production was built, in one deployment

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 0. What was left from phase 29 | done | the last line of the header. Its question (a PDF over what the host takes, through WhatsApp): the answer is no, nothing is asked of the app. "Conta e mais" no longer waits for the count of "Para arrumar": `Later` in `src/app/mais/page.tsx` |
| The SQL of the appendix, as given | done | `supabase/migrations/20261225014745_phase30_export.sql`; `supabase/tests/export_test.sql`, 40 tests |
| 1. The page "Exportar meus dados" | done | `src/app/mais/exportar/`; the row in `src/app/mais/page.tsx` |
| 2. The file | done | `src/app/mais/exportar/arquivo/route.ts`, `src/lib/export-file.ts`, `src/lib/zip.ts`, `src/lib/export.ts` |
| 3. "Lembrar todo mês" | done | `src/app/mais/exportar/actions.ts` and `remind.tsx`, by the rules of `src/lib/reminders.ts`, which the conversation uses too |
| 4. The conversation | done | one line of `src/lib/ai/prompt.ts`; the link "Abrir Exportar meus dados" in `src/lib/conversation.ts`; no tool |
| Version, changelog, `DECISIONS.md`, `CLAUDE.md` (79 lines) | done | in the four |
| Lint, types, `npm test`, build, pgTAP | done | clean; 363 unit tests; 1,168 pgTAP tests in 26 files |
| No other SQL, no dependency | done | one file in `supabase/migrations/`; `package.json` changed only in its version |

## How the file is sent, and what was measured

The server asks the database for one answer, `export_data`, with the member's own session, and reads it as it arrives. `dados.json` goes to the browser packed while it is being read; its packed bytes stay in memory, and from them each sheet is then written and sent, one row at a time. Nothing is put on a disk, in Storage or in a cache.

The host cuts an answer at 4.5 MB unless it is streamed, and this one is: by Vercel's documentation that limit does not apply to it. What remains is the time, 300 s, which is the most the account's plan gives and is what the address asks for.

With 60,044 invented transactions, ten rounds on the agent's machine:

| | |
| --- | --- |
| Answer of the database | 52.7 MB |
| File | 6.9 MB |
| First byte | 3.3 to 3.8 s |
| Whole file | 6.6 to 8.9 s |
| Largest piece sent | 16 KB, of 1,044 |
| Memory of the server | 230 to 255 MB before each, after all the other checks; at most 22 MB more while it sends |

A failure before the first of the data is packed leads back to the page, which says "Não consegui montar o arquivo. Tente de novo.". One that comes later, when part of the file is already with the browser, makes the download fail: it never ends as a smaller file that looks whole.

## The fault to guard against

Production build against the local database. The expected values were read straight from the database by the check, with none of the app's code; the file was opened by `unzip` and read by parsers written for the check. Every request that the server made went through a proxy that wrote it down.

| What was done, or seen | Result |
| --- | --- |
| 1. The file of each member: opens; every table that member may read, with exactly the rows and values of the database; none of the other's private rows; no table of calendar links, no secret | 10/10 |
| 1. The same, downloaded by a press on "Baixar agora" | 10/10 |
| 2. Each sheet read back: the rows and cells of `dados.json` by the rules; the name beside each id right, and empty where the row is not in the answer | 10/10 |
| 3. A table with no row: no sheet, an empty list in `dados.json`; a table made after the build, on the local database only: in the file | 10/10 |
| 4. The hard texts, the amounts, a column of JSON, null in every kind of column: each reads back as stored, but for the apostrophe; no cell is taken as a formula | 10/10 |
| 5. 60,000 transactions: whole, opens, has them all | 10/10 |
| 6. The same member twice in a row: the same file but for the moment | 10/10 |
| 7. No session, and an account that is not a member: no file, by the page and by the address; the row and the page are not there | 10/10 |
| 8. No stored value in any line of the server's log, no object made in Storage, no call with the secret key, none to the model; no file written on the server | 10/10 |
| 9. "Lembrar todo mês": one, private, monthly, at the moment worked out apart, in eight time zones, on last and first days of a month, in December and in a leap February; two presses, in one page and in two at once: one; "Desfazer": none; one already open: the words and no second one; a done one does not count | 10/10 |
| 10. No other row of the database changes at any step | 10/10 |
| 11. "Conta e mais" with the count made 2 s late: the page is there at once, the count comes after, nothing moves; with a count that fails, no words and nothing moves | 10/10 |
| 12. The keyboard alone: page reached, file downloaded, reminder made and undone; the two blocks are lists of five and of two for a screen reader | 10/10 |
| 13. 320, 390 and 1280 px, and 320 and 390 px at 200%: the page with the block in its three states, and with the failure; "Conta e mais" | 10/10 |
| Beyond the prompt: the database refuses, or its answer is cut at the beginning or later: the page says so or the download fails, and one line with a code is in the log | 10/10 |
| Beyond the prompt: asked about a copy, the model scripted: the link opens the page; on WhatsApp, only the words | 10/10 |

The check can fail: a round in which it was made to compare with values changed on purpose failed.

What the checks found in the app, corrected: an answer cut short in its first moments gave a failed download, with nothing said by the page; now the page says so. Such a failure was logged with no code; now it has one.

In the first run of the failures, one round of ten was a miss of the check: an answer cut in the middle of an accented letter has a code that it did not know. The code was added and the ten rounds were run again; the table has those.

## Deviations

- **"Preparando…" is never shown.** The button is a link, and the page cannot know when the browser has the file.
- **A column has a name beside it when one of its ids is, in the answer, the id of a row of another table with a name.** Nothing in the answer says which columns lead to another table. So a column whose rows are all missing from the answer has no empty name column beside it: it is as if it led nowhere.
- **The apostrophe also goes before a text whose `=`, `+`, `-` or `@` comes after blanks or characters that are not seen**, since a spreadsheet may pass over them.
- **An account that is not a member** is sent to the sign-in, as one with no session is, and from there to its own first page, because it is signed in.

## Verified, and where

- On the agent's machine: everything above. The ZIP was also opened by Windows (`Expand-Archive` and its `tar`), and all its sheets by Excel, with invented rows: with Brazil's separators, the columns come apart, amounts are numbers, and there is no formula in any of them.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, exported or read.

## Not verified

- **Excel on a computer whose Windows is not set to Brazil's format.** The sheets have `;` and a decimal comma, as asked. On the agent's machine, whose Windows has `,` between items and `.` for decimals, a double click puts each row in one column. The way there is "Dados", "De Texto/CSV", with ";" and the locale "Português (Brasil)". `dados.json` is the same everywhere.
- How long the hosted database lets a member's question run. Locally it is 8 s, and 60,000 transactions took about half of that. If it were too long, the page would say that the file could not be made.
- The stream through Vercel itself: its documentation was read, and nothing was downloaded from production.
- macOS, Safari, and the app opened from the home screen of an iPhone, where a download may open a preview instead of being saved.
- What the model answers by itself when asked about a copy: the check scripts it.

## Hosted database

Nothing applied in this phase by the agent. The SQL of the appendix was applied by the owner before it began. `export_data` was never called there.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 35,350 (34,300 before this phase).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 60 (26 SQL, 34 TypeScript); 56 before.
- Files in `supabase/migrations`: 29 (28 before).
- CI jobs: 1.

## Anything built that the prompt did not ask for

None, but for what "Deviations" says.

## Questions for the coordinator

- The sheets open by a double click only where Windows is set to Brazil's format. Should they stay so? A sheet that opens anywhere would have to be an `.xlsx`, which is more code.

## Follow-ups for the owner

The acceptance script:

1. "Conta e mais", "Exportar meus dados", "Baixar agora".
2. Open the ZIP; open `planilhas/transactions.csv` in Excel: columns apart, accents right, amounts are numbers. If all is in one column, see the first line of "Not verified".
3. "Lembrar todo mês": it is in "Lembretes".
4. Keep the file where you keep what matters.
