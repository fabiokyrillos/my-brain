# Phase 9 report

## Header

- Phase: 9 — the photos of a visit, sent through WhatsApp
- Date: 2026-12-22 (UTC)
- Pull requests: #513 the door takes a photo and stores it with its thumbnail; #514 photos that wait, which visit each goes on, the cleaning, Oceania; and the one that adds this file
- Commit on `main` after the merge of #514: `670ea5d6`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| Case 1: a photo whose caption tells a visit | done | `src/app/api/whatsapp/inbound/route.ts`, `src/lib/inbox.ts`; "com 1 foto" is the tool's own string |
| Case 2: more photos join the visit | done | `src/lib/photo-message.ts`; six looks in ten seconds, without the model |
| Case 3: a photo with no visit waits, and is asked about once | done | `pairPhoto`, `runOf`, `askedOnce` in `src/lib/waiting.ts` |
| Case 4: a caption about something else | done | `src/lib/ai/agent.ts`; the answer, then the question of case 3 |
| Case 5: "essas fotos são da visita de sábado no …" | done | the tool `visit_photos` in `src/lib/ai/us-tools.ts`, on WhatsApp only |
| Case 6: what cannot be kept is said | done, with a limit | `photoProblem` in `waiting.ts`; see "Deviations", the first |
| Case 7: "desfaz" removes the visit, its photos and files | done | the table below |
| A waiting photo is only a file under `inbox/<member id>/` | done | no table, no column, no flag; no SQL |
| Pairing is one pure function, tested | done | `src/lib/waiting.test.ts` |
| 24 hours, cleaned by the reminders' route | done | `dropOld` in `inbox.ts`; it lists and removes only under `inbox/` |
| Thumbnail on the server, `sharp` in one file | done | `src/lib/image.ts`; 320 px JPEG; a JPEG up to 1600 px is kept byte for byte |
| `place_visit` gains one argument; at most four lines in the prompt | done | `photos`; four lines in `src/lib/ai/prompt.ts` |
| The same message twice stores nothing twice | done | the table below |
| The app: a photo of WhatsApp opens, takes a caption, is deleted | done | by script; `source = 'whatsapp'` |
| "Oceania" always goes to its fixed box | done | `always` in `src/lib/regions.ts`, with its test |
| Tests | done | `npm test` 105 pass; pgTAP 306 pass; lint, types and build clean |
| `CLAUDE.md`, `DECISIONS.md` | done | 79 lines; one line per decision |

## The fault to guard against

Production build in two server processes at once (as Vercel may run it), local Supabase, invented data, the door with a secret of its own, a stand-in for the model that takes 600 ms a round. All rows were run on the final code of #514.

| What was sent | What was seen | Result |
| --- | --- | --- |
| A photo with a caption | one visit, one photo with its thumbnail; the place's card in the app shows it, reached by the app's links, with a mark left in the window still there | 10/10 |
| An album of five, the caption on the first | one visit with five photos, `inbox/` empty, nobody asked of which place | 10/10 |
| An album of five, the caption on the middle one | the same | 10/10 |
| An album of five, the caption on the last | the same | 10/10 |
| A photo alone, then the visit in words | it asks; then the photo is on the visit and `inbox/` is empty | 10/10 |
| The same message three times, two of them at once, with a caption and without | one answer, one visit, nothing twice | 10/10 |
| The reminders' run, with a photo of 24 h 1 min and one of 23 h | the first gone, the second still there | 10/10 |
| "desfaz" after a visit with three photos | no visit, no row, no file, `inbox/` empty | 10/10 |

**The table found one fault, in #513, corrected in #514.** On the first run the albums that came all at once failed 12 times in 30: a photo with no caption was stored after the one with it, the model read that photo as the last thing said, and no visit was recorded. The photos were kept and waited. A message is now answered as it stood when it came (`upTo` in `waiting.ts`, with its test).

Two other faults were found and corrected before #513 was merged: messages of one member that came at once cancelled each other's sign-in (four of five were refused), and an album in a new conversation could start one for each photo.

## Time and size

- From a captioned photo (1600 px) to its answer, with the stand-in (two rounds of 600 ms): 1.48 to 1.60 s, median 1.50 s, ten times. The same visit in text: 1.40 to 1.45 s. A photo sent alone after its visit: about 0.25 s. One that ends in the question: 10.4 s, by design.
- The function that takes the photo, by its build trace: 3.62 MB before, 13.73 MB after, of which `sharp` is 10.01 MB. That is the Windows build. On Vercel the Linux files of `sharp` are about 20.3 MB unpacked, by the sizes that npm publishes, so about 24 MB is expected there, not measured. No other route gained it.

## Deviations

- **A photo above about 3.3 MB gets no answer in production.** Vercel refuses a request over 4.5 MB before the app sees it, and base64 makes a file a third larger. So "over 5 MB" is said only where that limit does not exist, as on the local server. WhatsApp compresses what is sent as a photo, so it should be rare. Correcting it needs a change in n8n or Evolution, which the phase forbids.
- **A photo moves by being read, removed from `inbox/` and stored on the visit.** Storage has no permission for a member to rename a file, and the phase has no SQL. If the server dies between the last two steps, that photo is lost.
- **A photo beyond the ten of a visit is not kept**, and that is said. Left waiting, it would go on the next visit told.
- **After an answer that is already a question**, the photo is only said to be kept, instead of a second question.
- **A photo refused for its type or its size stops its caption too**: the person sends both again, so that no visit is recorded twice.
- **"Desfaz" after case 5 puts the photos back to wait**: the visit was there before them.
- **The reminders' route now signs in as a member at each run**, after its answer, to clean `inbox/`. The secret key finds the member and opens the session, as it does for a message, and touches no file.

## Verified, and where

- On the agent's machine, on the production build described above:
  - the table; a photo of 3000 × 2000 kept at 1600 × 1067 with a thumbnail of 320 × 213; PNG and WebP accepted; a GIF, a file cut short, a document, a PDF and one over 5 MB refused in words; the tenth and the eleventh photo;
  - three photos at once with no visit: one question; two captions about something else: one question; eleven waiting and one visit told: ten on it, and the phrase of case 6;
  - case 5 for a visit of the day before; a day with no visit; "desfaz", and once more; nothing waiting;
  - "era nota 4" after a visit with two photos: both stay; the assistant out of reach: the photo is kept;
  - albums with a slow model, 3.5 s a round (12 of 12) and 7 s a round (2 of 2);
  - nothing of the picture in what is sent to the model; no path, caption, base64 or phone number in the servers' logs;
  - text on WhatsApp still answered; the app's assistant has neither the new tool nor the new argument;
  - Oceania with Samoa, Tonga, Australia, and Samoa with Australia visited: the same box as with none. Europe still goes to what was visited;
  - pgTAP on a database made from nothing.
- In CI: lint, type check, unit tests and build, green on both. #514 failed once in the build, on the answer of Google Fonts, and passed when run again on the same commit.
- On Vercel: a preview of #513 and production answer 405 to a GET on the door, so the function loads with `sharp`.
- On production, signed out, after #514: `/login` and the manifest 200; `/` and `/nos` 307 to `/login`; the door and the reminders 401 without the secret.

## Not verified

- A real photo from a real phone, through Evolution and n8n. The payloads were written by hand, from what is known of the libraries. Above all: what WhatsApp sends for an album, and for a photo in high definition, was not seen.
- The real model: whether it calls the tools as the prompt says.
- `sharp` making a thumbnail on Vercel: it loads there, but no photo was processed.
- The cleaning of `inbox/` on production.
- Voice notes and the morning message: their code did not change, and they were not run again.
- Signed in on production: nobody signed in.

## Hosted database

Nothing applied. The phase has no SQL.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 22,000 (21,300 before).
- Dependencies in `package.json`: 18 (9 + 9); `sharp` added.
- Test files: 21 (9 SQL, 12 TypeScript).
- Files in `supabase/migrations`: 13.
- CI jobs: 1.

## Anything built that the prompt did not ask for

- Messages of one member that are handled at the same time share one session, and a new WhatsApp conversation has an id that they all agree on. Without the two, an album loses photos.

## Questions for the coordinator

- An open page of the app does not change by itself when a photo arrives: it shows it at the next touch on a link. That is how the app already treats everything that comes from WhatsApp. Is it enough?

## Follow-ups for the owner

- The acceptance script of the phase, with two changes:
  - step 1 says "nota 9", but ratings go from 1 to 5 and are never converted: the assistant should ask, and the photo waits. Use a rating from 1 to 5;
  - step 3 sends a photo of another place. Within ten minutes of the visit before, a photo alone joins that visit, as asked: wait ten minutes, or put the place in the caption.
- One photo sent in high definition: it should be stored once, and answered once.
