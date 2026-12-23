# Phase 11 report

## Header

- Phase: 11 — Registros, a memory to read, with files
- Date: 2026-12-23 (UTC)
- Pull requests: #521 a record to read, with files; #522 the list, a line of time; #523 the conversation, the answer to the Phase 10 report and the pgTAP tests; and the one that adds this file
- Commit on `main` after the merge of #523: `bf09814a`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The migration, as applied by the owner | done | `supabase/migrations/20261223024700_phase11_attachments.sql`; run locally only |
| 1. The list: groups, cards, chips, "Filtrar" with "Pessoa", "Mais antigos", search, "Registrar", the invitation before the first record | done | `src/app/registros/list.tsx`, `page.tsx`, `first.tsx`; `src/lib/entries.ts` with its tests; `WordCard` in `src/components/card.tsx` |
| 2. One record, to read; on a computer beside the list | done | `src/app/registros/record.tsx`, `beside.tsx` |
| 3. "Anexos": the travel of a file, its limits and words, removing one | done | `src/lib/entry-files.ts`, `files.ts` with its tests, `src/app/registros/add-files.tsx`, `src/components/send-files.tsx` (shared with the photos of a visit) |
| 3. Deleting a record with its folder; "Desfazer" and `undo_last` leave one that has files | done | `removeEntry` and `undoRecord` in `src/lib/entry-files.ts` |
| 4. The conversation: number of files in `search_entries`, on the card and on the sources; three lines in the prompt | done | `src/lib/ai/tools.ts`, `prompt.ts`, `src/components/messages.tsx` |
| 5. The notice of an answer no longer takes the place of "Desfazer" | done | `Frame` in `src/components/done-line.tsx` |
| Tests: the four policies in pgTAP; grouping, words and limits in unit tests | done | `supabase/tests/attachments_test.sql` (40), `entries.test.ts`, `files.test.ts` |
| `CLAUDE.md` under 80 lines, `DECISIONS.md` | done | 79 lines; one line per decision |
| Lint, types, `npm test`, build, pgTAP | done | clean; 129 pass; 346 pass |

## The fault to guard against

Production build of the code of #523 (after the run only the indentation of one block changed) against the local Supabase, two invented members, invented records, Chromium, a stand-in for the model. Each row was run ten times from an empty list of records.

| What was done | Result |
| --- | --- |
| 1. A PDF of 6 MB and a phone photo on one record: both rows, the thumbnail, both open from a second browser | 10/10 |
| 2. Files of a private record: the other member has no record, no link, and Storage refuses the path | 10/10 |
| 3. The record becomes "Nosso": the other member opens the files; private again: no more | 10/10 |
| 4. A PDF of 12 MB, a `.docx`, an eleventh file: refused with their words, nothing left in Storage | 10/10 |
| 5. The second step never comes: no row, and the object goes with the record | 10/10 |
| 6. One file removed: its row and two objects; the record deleted: its folder empty | 10/10 |
| 7. "Desfazer" and `undo_last` on a record with files: nothing is deleted | 10/10 |
| 8. Something done, then an answer with the panel closed: "Desfazer" is there, did not move, and undoes (phone and computer) | 10/10 |
| 9. 120 records over 14 months, on 31 December: groups, counts, every page, every chip | 10/10 |
| 9. The same on 1 January | 10/10 |
| 10. From a record out of a filtered list, the way back returns to that list | 10/10 |
| 11. 320 px and large text: nothing cut, nothing under another | 10/10 |

What each row looked at:

- **1**: both rows, sizes as Storage has them, thumbnail drawn at 320 px at most, no EXIF left in a photo that came with orientation and position; both files opened from a second browser session of the same member.
- **2**: the page says that the record does not exist; as the other member, listing, downloading, reading the details, signing a link, signing an upload and removing are all refused or empty, and so is a plain request with their token (400).
- **4**: the PDF of 12 MB and the `.docx` with their words and nothing new in the folder; with nine files, two chosen at once: the tenth stays, the eleventh is refused. At ten the buttons are gone.
- **5**: the second request was cut: no row, two objects, the person is told that the file was not sent; deleting the record empties the folder.
- **7**: also from a card drawn before the files came, whose "Desfazer" was still there: refused, with the words of the prompt.
- **9**: the server's clock was moved to 31 December 22:30 and to 1 January 00:30 in Recife (the 1st in UTC in both). The expected groups were worked out apart from the app's code. Records stood at the edges of days, months and the year, and six at one same instant across the end of the first page.
- **10**: on a phone by "Registros" and by the browser's "back", with area and kind chosen: same address, same records, same height of the page; also from the second page, from a search, and after deleting the record. On a computer the pressed card and the list do not move.
- **11**: at 320 px, 320 px with text at 150%, 390 px at 200%, 1280 px at 100% and 150%, and 1024 px at 200%: the box of every piece of text and icon of the list, of the open filters and of the record was compared with the others and with the screen.

## Deviations

- **A record of a day still to come** is in a group the prompt does not name, "Mais adiante", above "Hoje".
- **While something is searched the chips have no number**, as a search ends at fifty records.
- **The 10 MB are those of what travels.** A larger photo is made small first and kept; only a PDF can be refused for its size.
- **On a computer an "x" closes the record** that is open beside the list; the prompt gives a way back only on a phone.
- **"Consulta/agenda"**, and not "Consulta", is what cards and records show, as `vocab.ts` names that kind.
- **The other member's record says "Como <name> escreveu"**; an imported one says only "importado", without the hour of the import.
- **"Desfazer" also leaves a record whose folder has only what a broken upload left**, as it never deletes a file.
- **With ten files the buttons go**, and the line under them says why.

## Verified, and where

- On the agent's machine: the table above; that what is sent to the model holds the number of files and no name, path or link of one; that the server's log has none of them either; the invitation and its four beginnings; a file named `.pdf` that is not one, and a photo that the browser cannot read, both refused with their words.
- In CI: lint, type check, unit tests and build, green on the three. pgTAP is not in CI: run locally.
- On production, signed out, after #523: the deployment of `bf09814a` succeeded; `/login` and the manifest 200; `/`, `/registros` and `/nos` 307 to `/login`.

## Not verified

- Anything signed in on production: nobody signed in. That the hosted Storage takes the signed uploads as the local one does is still to be seen, by the owner's script.
- A real phone: the camera of "Tirar foto", a real HEIC photo, and the keyboard over the chosen gap of a beginning. Phones were emulated in Chromium.
- The real model with the three new lines of the prompt.
- Safari and Firefox, and a real screen reader.
- The usual build (Turbopack) was not run on the agent's machine, where it could not load the fonts: the table ran on a webpack build. CI and Vercel run the usual one.

## Hosted database

Nothing applied by the agent. The migration of this phase had been applied by the owner before it.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 23,700.
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 24 (10 SQL, 14 TypeScript).
- Files in `supabase/migrations`: 14, one more.
- CI jobs: 1.

## Anything built that the prompt did not ask for

- `fresh` in `OpenTalk`: a new conversation, for "Registrar" and what is like it. An example in the field with a "…" has that part chosen, to be typed over.
- `/registros?person=<id>` joins the same person written down by both members.

## Questions for the coordinator

- **"Nosso" and accounts that are not members.** Since the first migration the rules of `entries`, `people` and `reminders` let any signed-in account read, change and delete what is `household`, member or not, and the files of a record now follow its rule. The tables of later phases ask for a row in `members`. It matters only if someone else can get an account. Should the next migration ask for a member here too?
- **A file can outlive its record.** A link to send a file, once given, works after the record is deleted: an upload under way at that instant leaves an object that nobody can read or remove from the app. It costs only room. Is that acceptable?

## Follow-ups for the owner

- Confirm in the Supabase panel that new sign-ups are off (Authentication), because of the first question. The agent did not look at the hosted project.
- The acceptance script of the phase, on a phone and on a computer.
