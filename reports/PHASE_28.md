# Phase 28 report

## Header

- Phase: 28 — Sharing a photo or a PDF from the phone, through WhatsApp
- Version: 3.11.0 (média)
- Date: 2026-12-24 (UTC)
- Pull requests: one, with this file in it: "Phase 28: files through WhatsApp (3.11.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation. Phase 27 was merged as one pull request, #571, commit `c344f23` of `main`, from which production was built, in one deployment

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 0. What was left from phase 27 | done | the last line of the header; the row in `src/app/mais/page.tsx` (`Words`), and the page is in the check of size below |
| 1. What the door takes: PDF by its bytes, its name, the refusals, the same message twice | done | `src/lib/inbound.ts`, `src/lib/files.ts`, `src/app/api/whatsapp/inbound/route.ts` |
| 2. Where a file goes: one rule | done | `whereTo` in `src/lib/waiting.ts`, no imports; used by `src/lib/ai/sent-files.ts` and `src/lib/photo-message.ts` |
| 2. The photos that wait, and a record told next | done | `photos` of `save_entry`, on WhatsApp only (`takesPhotos` in `src/lib/ai/tools.ts`); `src/lib/inbox.ts` |
| 3. What the answer says, undo, the prompt | done | `src/lib/files.ts`, `src/lib/waiting.ts`, `src/lib/ai/prompt.ts` |
| Version, changelog, `DECISIONS.md`, `CLAUDE.md` (79 lines) | done | in the four |
| Lint, types, `npm test`, build, pgTAP | done | clean; 325 unit tests; 1,052 pgTAP tests in 24 files, none changed |
| No SQL, no policy, no bucket, no dependency | done | nothing under `supabase/` changed; `package.json` changed only in its version |

## The fault to guard against

Production build against the local database and Storage. Messages in the shape Evolution sends them, the model scripted, the real tools. Each round of each check has invented members and files of its own, so that they run side by side: two members where a second one matters. What is right is worked out from the rows and from Storage, with nothing of the app's code. In half of the rounds the scripted model leaves out the sentence about the files, and the code has to add it.

| What was sent | Result |
| --- | --- |
| PDF, caption that states: one record with the caption as its text, one file with the name (also of 230 characters, cut to 200), type, size and bytes sent; the answer ends with "com 1 arquivo" | 10/10 |
| PDF, caption with a day it expires, a full date and a month alone: the record has the day, and the file | 10/10 |
| PDF with no caption, also with no name and with another type said: a record of its own, private; no call to the chat model | 10/10 |
| PDF, caption that is a question | 10/10 |
| PDF, caption that is a purchase, or a reminder: it is saved, and the file is on a record of its own | 10/10 |
| Photo, caption that states: on the record, at most 2400 px, thumbnail of 320; nothing left waiting | 10/10 |
| Photo, caption that tells a visit: on the visit, 1600 px, as before; one that also states a record: on the visit | 10/10 |
| Photo alone, then said to be of a record: the record takes it | 10/10 |
| Photo alone, then a visit: the visit takes it | 10/10 |
| Photo alone, then a record about something else: it still waits; a day later the morning run removes it | 10/10 |
| Album of three, the caption on any one of them: three files on one record | 10/10 |
| Twelve photos for one record, as an album and waiting: ten kept, two said | 10/10, after a fault was corrected (below) |
| The same message twice at once and once later; three messages at once: one file and one record each | 10/10 |
| Text, sheet, document, compressed folder, video, a file that says it is a PDF and is not, a PDF over 10 MB: refused, nothing kept or saved | 10/10 |
| Storage made to fail (the file, the thumbnail, the row): the record stays, the answer says it is without the file, nothing half written; when only the answer of Storage is lost, one file | 10/10 |
| Undo of a record with a file, asked twice: nothing deleted, the words said; of one with none: undone | 10/10 |
| The second member, by the API (row, file, download, link, list) and in the app: nothing of a private record; a record of the house read by both, its file opened | 10/10 |
| The number of no member, four messages a round: no answer, nothing kept, the one line of today in the log | 10/10 |
| The assistant out of reach: the note is saved with its PDF; a photo waits | 10/10 |
| What changed at each step, of all that the member has, is exactly what was expected; at the end, no row or object of anyone else had changed, no file was without its row and no row without its file | 10/10 |
| The server's log of the ten rounds: every file name, caption, name in Storage, record, number and base64 sent was looked for | none found |
| The model was never sent a file | 10/10 |
| The record page for a record made in each of five ways: name, size and count, each file opens with its bytes; 320, 390 and 1280 px, and 320 and 390 px with text at 200%, a name of 120 characters in one word | 10/10 |
| "Conta e mais" at the same sizes; also with a word of 87 letters put in every row | 10/10 |

**What the checks found.** Twelve photos arriving at once: two messages could each take off the same photo beyond the ten, so one round of the first ten said one photo with no room instead of two, and other messages counted "(12)". Each message now says only what it took off itself, and no count goes over ten. The photos of a visit had the same fault, by the same code, and have the same correction. After it, the album of twelve was run 36 more times: 36/36.

**The checks of earlier phases, run again on this build**: those of phase 9, for the photos of a visit. Its two general runs pass, and so do its faults, ten of ten each: the photo on the card of the place, an album with the caption on the first, the middle and the last, the message twice, undo, the photo a day old, and visits told in words. Four things in them were changed: the two sentences that this phase rewrites, the answer to a file that is not a photo, the server that does the morning run (its clock set to 08:02, as the removal is only then), and the card is scrolled to before its picture is looked at, since the list was longer and pictures load when they come near.

Checks that failed for a reason of their own and were corrected before the table: the arrow of the way back, which hangs out of the edge of the text on every page, was counted as out of its card; at 1280 px the list beside the record, whose titles are cut at two lines on purpose since before this phase, was measured with it; and photos sent one after the other for different records were, rightly, one run. The check of the rows of "Conta e mais" was proved on the row as it was: it finds "Subcategorias".

## The size that never reaches the code

Vercel documents 4.5 MB as the limit of a request's body. Base64 adds a third, so a file of about 3.3 MB or more (4.5 ÷ 4 × 3 = 3.4, less the rest of the message) is refused by the host before the code runs, and **the person gets no answer**. The 10 MB of the bucket is reached only in the app. Vercel documents a larger limit as an option in beta: nothing was changed.

## Deviations

- **One more sentence changed**: a photo sent while the assistant asks something said that it goes "na visita quando eu registrar"; it now says "Guardei a foto: ela vai junto quando eu registrar.", since it may be of a record.
- **A file lost when its record was saved** says both things in one: "Não consegui guardar o arquivo. Mande de novo. O registro foi salvo sem ele."
- **A PDF over the limit** gets the words of the app, which have the name of the file and its size. They are in the answer to who sent it, never in a log.
- **With the assistant out of reach**, a PDF goes on the note saved as it is: "O registro ficou com 1 arquivo." That answer does not offer "desfazer", which would refuse it.
- **A caption equal to the name of the file counts as none**: WhatsApp may repeat the name there.
- **A photo that could not be stored on its record is not left waiting**: the answer asks for it again, and it would come twice.

## Verified, and where

- On the agent's machine: everything above.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, sent or read.

## Not verified

- **That n8n and Evolution, as they are set up, hand over a document as they do a photo** (with its base64). The invented messages have it; the real flow was not looked at. If they do not, the answer to a PDF is "Não consegui guardar o arquivo. Mande de novo."
- The real model: it was scripted. That it saves a record from a caption, and marks a waiting photo as of a record only when the person says so, is asked in the prompt and was not measured.
- A real iPhone, its share sheet and WhatsApp.
- Safari and Firefox: the pages were read in Chromium.
- Whether production was built: known only after the merge.

## Hosted database

Nothing applied.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 33,400 (32,900 before this phase).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 53 (24 SQL, 29 TypeScript), unchanged in number.
- Files in `supabase/migrations`: 27, unchanged.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None, but for what "Deviations" says and the correction for the photos of a visit with more than ten.

## Questions for the coordinator

- A picture sent as a file is still refused, as before this phase ("Não consegui guardar essa foto. Mande como foto, não como arquivo."): "as today" was read that way. From the share sheet a photo may arrive so. Should it be taken?
- Files between about 3.3 MB and 10 MB get no answer at all through WhatsApp. Is that to be solved outside the app (a line in n8n), or is it enough that the owner knows?

## Follow-ups for the owner

The acceptance script:

1. On the iPhone, open a PDF, "Compartilhar", WhatsApp, the contact of My Brain; write what it is and when it expires; send.
2. The answer says the record and "com 1 arquivo". In the app, "Registros": it is there, with the file, and in "Casa", "Datas".
3. Share a PDF with nothing written: the answer says the name it was kept by.
4. Send a photo of a receipt with nothing written, then say what it is.
5. Send a photo of a place with its name and a note: it is a visit, as before.

Use files under 3 MB.
