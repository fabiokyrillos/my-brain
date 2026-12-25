# Phase 29 report

## Header

- Phase: 29 — "Para arrumar", the appointments in the calendar, and pictures with no data of the camera
- Version: 3.12.0 (média)
- Date: 2026-12-24
- Pull requests: one, with this file in it: "Phase 29: Para arrumar, appointments in the calendar, pictures with no data of the camera (3.12.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation. Phase 28.1 was merged as one pull request, #573, commit `51413a9` of `main`, from which production was built, in one deployment

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 0. What was left from phase 28.1 | done | the last line of the header; the two lines of `DECISIONS.md` |
| The SQL of the appendix, as given | done | `supabase/migrations/20261224234705_phase29_tidy_and_appointments.sql`; `supabase/tests/tidy_test.sql`, 76 tests |
| 1. "Para arrumar" | done | `src/app/mais/arrumar/`, `src/lib/tidy.ts`, the row in `src/app/mais/page.tsx`; the change itself is `transactions_bulk_set` and `transactions_bulk_restore`, through `src/app/financas/many-changes.ts`, which "Selecionar" uses too |
| 2. The appointments in the calendar | done | `src/lib/calendar.ts`; a kind it does not know is passed over; "Compromissos dos registros" in "O que aparece" |
| 3. No data of the camera in a picture | done | the section below |
| 4. The conversation | done | `tidy_count` in `src/lib/ai/tools.ts`, one line of the prompt, "Abrir Para arrumar" in `src/lib/conversation.ts` |
| Version, changelog, `DECISIONS.md`, `CLAUDE.md` (79 lines) | done | in the four |
| Lint, types, `npm test`, build, pgTAP | done | clean; 346 unit tests; 1,128 pgTAP tests in 25 files, of which 76 are new |
| No other SQL, no dependency | done | one file in `supabase/migrations/`; `package.json` changed only in its version |

## Where each path takes the data of the camera out

| Path | Where |
| --- | --- |
| A file of a record, a photo of a visit, a photo of a tip and of a new tip, the cover of a city, and the thumbnail of each, attached in the app | in the browser, before it is sent: `shrink` (`src/lib/shrink.ts`) draws every picture again on a canvas, whatever its size |
| A photo, or a picture sent as a file, through WhatsApp, of a record or of a visit, and its thumbnail | on the server, before it is first stored: `asItWaits` (`src/lib/image.ts`) makes every picture again at 2400 px at most; `copiesOf` makes the copies that are kept, and makes again anything that is not a picture alone |

The browser path was already so for every size. One fault was found in it by this phase's check and is corrected: **Chromium does not turn a WebP by what the camera said of its position**, so a sideways one was stored on its side. The app now reads it and turns the picture itself.

A JPEG made by Chromium carries that browser's own colour profile (474 bytes, the same in every picture, a blank one too). It says nothing of the camera; the check takes out exactly those bytes before it looks, and nothing else.

## The fault to guard against

Production build against the local database and Storage. What is expected is worked out by the checks from the raw rows and the bytes made for them.

| What was done, or seen | Result |
| --- | --- |
| The five kinds of row, made in every form the prompt names: exactly the rows expected, in their blocks and order, with their words and amounts; the count of "Conta e mais" | 10/10 |
| A row of each kind that changes something, settled: the transactions that had to change did, to what was chosen, and no other row of any table; gone from the list; "Desfazer" puts all back and the row is there again | 10/10 |
| "Está certo assim" and "Não é repetido": gone for both members at the next load; "Desfazer" brings it back; a third equal transaction and a third category bring it back by themselves | 10/10 |
| The second member settles a row that the first sees; both settle the same row at once, with different choices: one change, and the other is told | 10/10 |
| Two presses on "Salvar"; the dialog closed untouched and with something chosen; a category made inactive while it is open | 10/10 |
| A row of 501 transactions: no "Salvar", the words, the way to "Lançamentos" | 10/10 |
| 300 rows: the page answers, the folds hold, nothing cut | 10/10 |
| The account that is not a member: no row in "Conta e mais", the page refuses, the actions and the API change and dismiss nothing | 10/10 |
| Nothing to put in order | 10/10 |
| The keyboard alone: reached, a row of each kind opened, chosen, saved, undone; each choice says its count | 10/10 |
| 320, 390 and 1280 px, and 320 and 390 px at 200%, with the long names and amounts of nine figures: rows, heads, each dialog with its foot in reach, the line of what was done | 10/10 |
| The calendar: appointments with and without a time, private and of the house, one of 40 days ago, a record that is none: exactly the ones expected, a whole day or a moment, no alarm, the address of the record | 10/10 |
| A function made to return rows of three kinds that do not exist (one with no day and no time, one named as a word of the language): every other event, no error | 10/10 |
| Phase 27's check of the calendar, whole: link, file, titles, wrong addresses, reads, keyboard, sizes, keys, logs | 10/10, 15 items |
| Pictures in JPEG, PNG and WebP, small and large, held upright and in three other ways, with place, device, date, an embedded preview, a comment and a colour profile of their own: the file and its thumbnail read back from Storage by a reader written for the check, for each way: | |
| — attached in the app to a record, to a visit, to a tip, and as the cover of a city | 10/10 each |
| — through WhatsApp as a photo and as a file, to a record and to a visit | 10/10 each |
| — through WhatsApp with no words: as it waits, and where it goes when the visit is told | 10/10 each |
| A PDF, attached in the app and through WhatsApp: byte for byte what was sent | 10/10 |
| A WebP, a PNG and a JPEG held in each of the eight ways, made again by the browser | 24 of 24 |
| Phases 28 and 28.1, the door: 29 checks | 10/10 each |
| Phase 28, the pages of a record made in each way | 10/10 |
| Phase 9's photo checks, which 28 and 28.1 ran too: two general runs, eight faults | both pass; 10/10 each |
| The conversation, the model scripted and the tool real: the count is that of the raw rows, the link opens the page; asked to settle, nothing changes in the transactions, instalments, subcategories, records or what was dismissed | 10/10 |

The pictures and the door were first run with misses that were of the local gateway, not of the app: it closed connections that were being used again ("upstream prematurely closed connection"), so a visit or a file was refused by the network. The gateway and the proxy of the check were corrected, and all ten rounds were run again from the start; the table has those. The ten rounds of the calendar were on the build before the WebP was corrected; one more, on the last build, passed too.

Faults of the app that the checks found, all corrected: the sideways WebP (above); an amount cut after "R$" in a narrow row; the short dialogs as tall as the longest one.

**Checks of earlier phases that were changed**: in phase 28's check of the door, a photo of up to 2400 px was expected byte for byte; now it must have other bytes, the same size and the same picture. In phase 28.1's "twins", the same for a photo kept and for one that waits. In phase 27's, the words of the page have the new line, and the file has the appointments. The count of files with no row looks only at files of its own run, since the checks of this phase leave others.

## Deviations

- **A row is sent back by a stamp**, not by its ids: a hash of what the member saw. The server reads the list again and finds the row; when it is no longer that one, nothing changes and the member reads the words the app has for it.
- **Two members at once** are put one after the other by a key held for a moment in `tidy_dismissed` (`settling`). Two different choices for one row touch different transactions, so the change of many alone would have taken both. The function of the appendix passes over a key that is of no row.
- **A dialog with a long name at 320 px and text at 200%**: what scrolls in it is small; its foot stays within reach.
- **The most used category made inactive**: "Salvar" answers "Escolha a categoria.", as the change of many does.

## Verified, and where

- On the agent's machine: everything above.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, sent or read.

## Not verified

- Safari and Firefox: the pages and the canvas were seen in Chromium. A PNG that says it was held sideways is turned by Chromium; whether Safari does was not seen. Such a PNG is rare: a phone's screenshot is upright.
- A picture of a real camera: the ones used carry invented data, written as the formats describe.
- What the model answers when asked to settle a row: the check scripts the model. It shows that no tool settles one and that the prompt says so.
- A real iPhone reading the calendar.
- Whether production was built: known only after the merge.

## Hosted database

Nothing applied in this phase by the agent. The SQL of the appendix was applied by the owner before it began.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 34,300 (33,500 before this phase).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 56 (25 SQL, 31 TypeScript); 53 before.
- Files in `supabase/migrations`: 28 (27 before).
- CI jobs: 1.
- `finance_tidy_count`, on the agent's machine: about 0.15 s with 2,000 transactions, 0.9 s with 6,000 made to need order. "Conta e mais" waits for it.

## Anything built that the prompt did not ask for

None, but for what "Deviations" says and the turning of a WebP.

## Questions for the coordinator

- Files over about 3.3 MB sent through WhatsApp: the owner's n8n now makes a picture smaller, and says when a file is too large. Nothing is asked of the app, unless a PDF of that size should be taken.

## Follow-ups for the owner

The acceptance script:

1. "Conta e mais", "Para arrumar": open a row of "Escritas de mais de um jeito", "Usar em todos", then "Desfazer", then do it again.
2. A row of "Em mais de uma categoria": "Está certo assim". It is gone.
3. A row of "Sem subcategoria": choose one, "Salvar".
4. In "Calendário", after subscribing: a record of the kind "Consulta/agenda" is in the phone's calendar.
