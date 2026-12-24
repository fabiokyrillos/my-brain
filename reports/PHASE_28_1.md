# Phase 28.1 report

## Header

- Phase: 28.1 — A picture sent as a file, and the way to "Conta e mais" on a computer
- Version: 3.11.1 (pequena)
- Date: 2026-12-24 (UTC)
- Pull requests: one, with this file in it: "Phase 28.1: a picture sent as a file, and Conta e mais on a computer (3.11.1)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation. Phase 28 was merged as one pull request, #572, commit `a79f1c1` of `main`, from which production was built, in one deployment (GitHub lists one for that commit, with success)

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 0. What was left from phase 28 | done | the last line of the header |
| 1. A JPEG, PNG or WebP sent as a file is a photo | done | `whatCame` in `src/lib/waiting.ts`, used once, by `src/app/api/whatsapp/inbound/route.ts`; `src/lib/inbound.ts` no longer says that a file is a picture |
| 1. What it may weigh | done | `whatCame`; `asItWaits` in `src/lib/image.ts` |
| 1. The kinds told and refused | done | `pictureKind`: HEIC and HEIF (ten names), AVIF, GIF, TIFF, BMP |
| 1. The older sentence | done | kept: it can still happen (a text that says it is a JPEG). Only for that now |
| 2. "Conta e mais" in the rail | done | one line in `ITEMS` of `src/components/nav.tsx` |
| Version, changelog, `DECISIONS.md`, `CLAUDE.md` (79 lines) | done | in the four |
| Lint, types, `npm test`, build, pgTAP | done | clean; 326 unit tests; 1,052 pgTAP tests in 24 files, none changed |
| No SQL, no policy, no bucket, no dependency | done | nothing under `supabase/` changed; `package.json` changed only in its version |

## The fault to guard against

Production build against the local database and Storage, on the harness of phase 28. "Twins": two invented members get the same picture with the same words, one as a photo and one as a file, and all that each has is compared after each step: answers, records, visits, what waits, messages, and of each file its size, type, dimensions and bytes, and those of its thumbnail. The file says of itself, in turn, the truth, another type, no name, that it is a PDF, and another ending. The pictures have five sizes, some transparent, some sideways as a camera leaves them.

| What was sent, or seen | Result |
| --- | --- |
| Twins, JPEG, PNG and WebP, caption that states a record | 10/10 |
| Twins, the three kinds, caption that tells a visit; then one more, alone | 10/10 |
| Twins, the three kinds, alone, then told to be of a record | 10/10 |
| Twins, the three kinds, alone, then told to be of a visit | 10/10 |
| An album of three, sent as files, or one of them as a photo: one record, three files | 10/10 |
| 5.1 to 6.7 MB as a file (two JPEG, a PNG, a WebP), of a record, of a visit, and waiting: taken, at the size of a photo, and the same picture | 10/10 |
| 10 MB to the byte: taken. One byte over, and 11 MB with no name: refused with the words of the app, nothing kept | 10/10 |
| HEIC, HEIF, AVIF, GIF, TIFF, BMP, each said to be itself, a JPEG and nothing: "Não consigo abrir esse tipo de imagem. …", nothing kept | 10/10 |
| A text that says it is a JPEG: "Não consegui guardar essa foto. …"; an empty one, one with no bytes and one cut short: "Essa foto não chegou inteira. …"; an empty file of no type: "Só consigo guardar fotos e PDF."; nothing kept | 10/10 |
| The same file twice at once and once later, of a record, of a visit and alone: one file, one answer | 10/10 |
| Phase 28's checks of the door, all twenty, as they were but for the one case that this phase turns around | 10/10 each |
| Phase 28's check of the pages (a record made in five ways, "Conta e mais", five sizes) | 10/10 |
| Phase 9's checks, which phase 28 ran too: two general runs, eight faults | both pass; 10/10 each |
| Every line of the server: file name, caption, name in Storage, record, number, base64 | none found |
| The model was never sent a file; no row or object of anyone else changed; no file without its row, no row without its file | 10/10 |
| 1280 px, pointer and keyboard: "Conta e mais" reached from the rail on each root page | 10/10 |
| Marked there, on "Calendário" and on "Subcategorias", and on no other page; both keep their way back | 10/10 |
| 390 px (also 320 px, and 390 px with text at 200%): the bar and the round button against the build of 3.11.0, pixel by pixel; the button leads to the page | 10/10 |
| 1024, 1280 and 1920 px, text at 100% and 200%: nothing of the rail cut, over another or out of it | 10/10 |
| At the same sizes, and in a window 600 px high: "Sair" and the version reached with the wheel and with the keyboard | 10/10 |

The checks of the twins and of the heavy files were also run once on the build of 3.11.0, where they must fail: they do.

**Checks of earlier phases that were changed**: "a picture as a file" is no longer among what is refused (phase 28), and in phase 9's first run the picture sent as a file is now one more photo of the visit, and a photo cut short has its new words.

Checks that failed for a reason of their own and were corrected before the table: with more than a thousand invented members in the local database the door did not find some, since it reads them in one page of the API (production has two); the twins told a visit to one place, which is of the house; and an invented name of 16 letters in "Olá, …" made Hoje scroll sideways at 200%, in 3.11.0 too.

## The size that never reaches the code

As phase 28 said, the host refuses a request over 4.5 MB before the code runs: **on production a file over about 3.3 MB gets no answer at all**. So what this phase allows between that and 10 MB was seen working only on the agent's machine. It matters more now: WhatsApp does not shrink a file, and a picture straight from a camera may weigh more than 3.3 MB.

## Deviations

- **A photo cut short** said "Mande como foto, não como arquivo.", even when sent as a photo; it now says "Essa foto não chegou inteira. Pode mandar de novo?". The prompt keeps the first sentence only for what is no picture at all.
- **A HEIC, GIF or other such kind sent as a photo** gets the new sentence too: the bytes decide, not the way.
- **A picture over 5 MB is brought to 2400 px before it waits**: the bucket where photos wait takes 5 MB, and no bucket changes. One of a visit is so shrunk twice.
- **The name in "não foi enviado"**: a picture with no name is "O arquivo".

## Verified, and where

- On the agent's machine: everything above.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, sent or read.

## Not verified

- That n8n and Evolution hand over a picture sent as a file with its base64: the invented messages have it.
- A HEIC of a real iPhone: the ones sent had its first bytes and invented ones after. The AVIF, GIF and TIFF were real.
- A real iPhone, its "Arquivos" and its share sheet, which may turn a HEIC into a JPEG or not.
- Safari and Firefox: the pages were read in Chromium. Text at 200% was set on the page, not in the settings of the browser.
- Whether production was built: known only after the merge.

## Hosted database

Nothing applied.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 33,500 (33,400 before this phase).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 53 (24 SQL, 29 TypeScript), unchanged in number.
- Files in `supabase/migrations`: 27, unchanged.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None, but for what "Deviations" says.

## Questions for the coordinator

- A JPEG that already fits (1600 px for a visit, 2400 px for a record) is kept byte for byte, by the rule of phase 28. WhatsApp takes the data of the camera out of a photo, but not out of a file: a small JPEG sent as a file keeps it, the place where it was taken included. It is in a private bucket, read by whoever reads the record or the visit. Should it be taken out?
- Files over about 3.3 MB get no answer through WhatsApp (asked in phase 28 too).

## Follow-ups for the owner

The acceptance script:

1. On a computer: "Conta e mais" in the menu at the side; "Calendário" opens from it.
2. On the iPhone, in "Arquivos", share a picture to the contact of My Brain in WhatsApp, saying what it is: the answer says the record, "com 1 arquivo".

Use a picture under 3 MB.
