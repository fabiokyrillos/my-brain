# Phase 22 report

## Header

- Phase: 22 — A record written by hand
- Version: 3.5.0 (média)
- Date: 2026-12-24 (UTC)
- Pull requests: #560 the version, the form with its saving, the three ways in; the second one, with this file, the files in the form and what the checks of size asked for
- Commit on `main` after the merge of #560: `6c530470`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The three ways in: "+", "Novo registro" on a wide page, "Escrever um registro" before the first record | done | `src/app/registros/page.tsx`, `first.tsx` |
| The form, its fields, its defaults, the page of a phone and the pane of a computer | done | `src/app/registros/new-entry.tsx`, `about-fields.tsx` (shared with the edit), `beside.tsx` |
| Saving: as the member, one record however many times it is sent, people and embedding as the edit | done | `createEntry` in `src/app/registros/actions.ts`; `aboutOf`, `typedText`, `textProblem` in `src/lib/entries.ts` |
| The files: chosen before, sent after, one that fails does not undo the record | done | `src/app/registros/add-files.tsx`, `file-parts.ts`, `file-row.tsx`; `savedWithout` in `src/lib/files.ts` |
| Leaving asks when something would be lost, with the question of the dialogs | done | `src/components/leave-page.tsx`, `leave.ts` |
| Version, changelog, `DECISIONS.md`, `CLAUDE.md` (79 lines) | done | in the four |
| Lint, types, `npm test`, build, pgTAP | done | clean; 257 unit tests, 7 of them new; 707 pgTAP tests in 18 files, 13 of them new |

## The fault to guard against

Production build against the local Supabase: two invented members (one in America/Recife, one in America/New_York) and a third account that is not one, invented records and files, Chromium. The provider is a local stand-in that writes down every call; the model that talks is scripted, its tools are the real ones. Ten rounds, each with texts of its own, half at 390 px and half at 1280 px.

| What was done | Result |
| --- | --- |
| 1. Every field and two files, a photo and a PDF. The row: the text as typed, with its line breaks, accents, tab and the spaces at its ends; summary, kind, area, the instant in the member's time zone, visibility, people, source `app`. The files: two rows, two files and a thumbnail in Storage, sizes as stored. The app opens it and says "Registro salvo.", with no "Desfazer" | 10/10 |
| 2. Only the text: a note of the member alone, now, no summary, its text the title. "Desfazer" deletes it, and every table is as before | 10/10 |
| 3. Empty, spaces, blank lines: nothing saved, the field says why and has the focus, the other fields kept | 10/10 |
| 4. 4,000 characters saved, one more refused; a summary of 300 saved, one more not taken by the field; an eleventh file, one over 10 MB, one of another kind, one that only calls itself a PDF, an empty one, a photo that cannot be read: refused with the words of the record's block | 10/10 |
| 5. A file made to fail while it is sent (in three rounds, two): the record there with the other file, and the app says how many were not sent | 10/10 |
| 6. The embedding made to fail: saved, and found by its words | 10/10 |
| 7. Two fast presses and one more during a slow answer; an answer lost and the button pressed again with the text corrected: one record, with what the form says | 10/10 |
| 8. The provider was called for the embedding and nothing else, with files and without; no table but `entries`, `people` and `entry_people` (and `attachments`, with files) changed, so none of `conversations`, `messages`, `pending_actions` | 10/10 |
| 9. "Só meu": not seen by the other member in the list, the search or by its address; "Nosso": seen at the next load | 10/10 (five of each) |
| 10. Found by its date, a word of the text, a word of the summary, area, kind and person; the conversation finds it and reads it | 10/10 |
| 11. Edited: summary, date and people change; the text does not | 10/10 |
| 12. Untouched: a link and "Voltar" leave at once. With a letter typed, and with only a file chosen: a link, "Voltar" and "Prefere contar na conversa?" ask; "Continuar editando" keeps all, the file too; "Descartar" saves nothing and leaves no file in Storage. Leaving while the files are going asks too | 10/10 |
| 13. The "+", the button of a wide page and "Escrever um registro" open the form, and not the conversation; the conversation opens from its own button, saves, and undoes | 10/10 |
| 14. The account that is not a member: no way to the form, none by its address; the very request that saves a record for a member saves nothing for it | 10/10 |
| 15. The keyboard alone: the form opened, every field, two files chosen and one taken away, saved, the record reached; the error is an alert tied to its field, the files chosen a status, and no field in focus is behind the foot | 10/10 |
| 16. 320, 390 and 1280 px, and 320 and 390 px with text at 200%: the form empty, with its error, and full (4,000 characters, a summary of 300 in one word, five people, ten files of long names), and the record after it | nothing cut, over another or out of its card; "Salvar" in sight at five places of the scroll; measured once for each size, as it does not vary |
| What shares the code: "Anexar arquivo" on a record; the photos of "Nova dica", one taken away with the keyboard; the button of "Lançar" | 10/10 |

Fault that the checks found, corrected in the second pull request: with text at 200% on a phone, "Quando" hid its time behind the icon of the calendar, in the form and in "Editar registro". It is now measured in both, with the Brazilian and the American format of the date.

Checks that failed for a reason of their own, corrected and run again for all ten rounds: the measure of sizes first looked at an element that is not shown and so passed with nothing measured (it was then proved against five faults planted on purpose); three (the record of the other member, 9 of 10; the failed embedding, 8 of 10; the photos of "Nova dica", 9 of 10) met the hidden copy that the browser holds for an instant while a page streams in; one pressed a key before it was listening for the window of files; and one expected the text field to have the focus on a phone, where it is the page that has it, so that the keyboard of the phone does not open by itself.

The ten rounds ran on the build before the last change, which is the size of the letters of "Quando" alone; on the last one the sizes were measured again, and two more rounds of every other row passed.

## Deviations

- **Under "Como você escreveu" a record of the app says "pelo app"**, and no longer "pela conversa do app": the source is the same for both, and the old words would be false of what was written by hand. This changes those words on the records already there.
- **A file is refused, and a photo made small, when it is chosen**, not after saving: the person hears it while the form is there.
- **A text over 4,000 characters is refused with a sentence, not cut by the field.** The summary is limited by its field.
- **There is no "Desfazer" either when files were chosen and none was sent**: the page then says how many were not sent, and the record can be deleted from it.
- **After saving, the record opens beside the whole list**, without the filters that were in use.
- **Before the first record a phone has no "+"**, as before: the row it stands in comes with the list. "Escrever um registro" is there.
- **The names of files take the lines they need**, also in the block of records already there.
- **The title of a record in the list is still held to two lines**, as it was; its page has it whole.

## Verified, and where

- On the agent's machine: everything above.
- In CI: lint, type check, unit tests and build, green on #560 before its merge.
- On production: nothing was opened.

## Not verified

- Anything on production, and with the owner's data.
- A real phone, Safari, Firefox, a screen reader: what is announced was read from the page in Chromium. "Voltar" is held by the Navigation API, where the browser has it; where it has not, "Voltar" leaves without the question.
- The real model and the real embeddings: both were stand-ins.
- A photo in HEIC, and the camera of a phone.

## Hosted database

Nothing applied.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 30,600 (30,000 before this phase).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 43 (18 SQL, 25 TypeScript); one SQL file is new.
- Files in `supabase/migrations`: 21, unchanged.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

None. One thing seen and left as it is: the tool that searches records gives the model the first 800 characters of a text, so the conversation does not read the end of a long record.

## Follow-ups for the owner

The acceptance script:

1. "Registros", "+": write a text, choose a kind and an area, attach a file, "Salvar". The record opens.
2. Back in the list, search a word of the text: it is there.
3. Ask the conversation about it: it finds it.
4. "+" again, type something and go back: the app asks before discarding.
