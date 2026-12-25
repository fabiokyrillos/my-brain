# Phase 33 report

## Header

- Phase: 33 — the files, to keep outside too
- Version: 3.16.0 (média)
- Date: 2026-12-25
- Pull requests: one, with this file in it: #578 "Phase 33: anexos e fotos para guardar fora (3.16.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation. Phase 32 was merged as one pull request, #577, commit `7a9c688` of `main`, from which production was built, in one deployment (read from the checks of that commit on GitHub). Its report asks two questions, which stay asked: whether what is due later on the Sunday itself counts as late in the week, and whether a message without its place in the conversation is better sent than not

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 0. What was left from phase 32 | done | the last line of the header |
| 1. The page | done | `src/app/mais/exportar/page.tsx` (`Files`), `download.tsx`, now the link of both files; "O que não vai" and the first `LEIA-ME.txt` changed |
| 2. The file | done | `src/app/mais/exportar/anexos/route.ts`, `stored.ts` (reads one file from Storage), `src/lib/export-files.ts`, `src/lib/zip.ts` |
| Unit tests | done | `src/lib/export-files.test.ts` (6), `src/lib/zip.test.ts` (one more) |
| Version, changelog, `DECISIONS.md`, `CLAUDE.md` (79 lines) | done | in the four |
| Lint, types, `npm test`, build, pgTAP | done | clean; 395 unit tests; 1,336 pgTAP tests in 28 files |
| No SQL, no dependency | done | nothing under `supabase/`; `package.json` changed only in its version |

## How the file is sent

- The rows are read first, as the member, in pages of 500. With none, the address leads back to the page.
- The files are read from Storage with the member's own session and the publishable key, at most six at a time, and written in order: each with its size and checksum before it, then its bytes. `arquivos.csv` and `LEIA-ME.txt` come last, because they say how many came. The browser sets the pace: nothing more is read while it does not take what is ready.
- The first bytes leave only when the first file has been read. Until then a failure leads back to the page; after that it ends the connection, and the ZIP has no list at its end, so it does not open.
- The bytes of each file are compared with the size that Storage says, so that a read cut short is a failure and not a shorter file.

| Measured on the agent's machine, with the database and Storage on the same machine | |
| --- | --- |
| 2,000 files, 524.9 MB | whole, opens, the 2,000 with the right hash, 3 of 3 |
| Time | 10.0 to 10.7 s; the first byte after 0.08 to 0.17 s |
| Pace | 49 to 53 MB per second |
| Memory of the whole server | 114 MB before the first one, 148 MB at most during it; between 183 and 195 MB in the later ones, 4 MB above rest at most |
| The largest piece held | one file whole, 262 KB here (10 MB is the most that any bucket takes); at most six files at a time |
| 100 files of 5 MB, the most that a bucket of photos takes, 524 MB | 3.7 to 5.5 s, 95 to 140 MB per second; 296 MB at most, up to 94 MB above rest; 3 of 3 whole |

**How large a copy fits.** The host gives an answer 300 seconds (`maxDuration`). What decides is the slowest of three: Storage to the host, the host, and the member's connection. Only the last is known by its rate: 300 seconds are about 375 MB at 10 Mbit/s, 1.8 GB at 50 and 3.7 GB at 100. The pace of the host and of the hosted Storage was not measured. A copy that does not fit is a download that fails. The form of ZIP used here ends at 4 GB and 65,534 files, and one above that fails too.

## The fault to guard against

Production build against the local database and the local Storage: two invented members in different time zones and an account that is not one, each round with its own rows and files. What was expected was read from the tables and from Storage by the check's own SQL, with none of the app's code; the ZIP was opened by `unzip`, by a reader written for the check and, in two rounds, by the reader of File Explorer. Every request of the server went through a proxy that wrote it down and could refuse it, delay it or cut it.

| What was done, or seen | Result |
| --- | --- |
| The file of each member opens; every file they may read is at its place with the same hash as in Storage, and taken out by `unzip` too; the small copies; nothing of a private record of the other; nothing from `inbox/`, nor a leftover; `arquivos.csv` with one right line for each | 10/10 |
| The two members at the same moment | 10/10 |
| A file named by two rows, once; the old buckets in their own folders; spaces, accents, an emoji of several parts, 180 characters; an empty file; one of 10 MB | 10/10 |
| The same, taken out by the reader of File Explorer | 2/2 |
| Two rows whose file Storage does not have: "não encontrado", counted, and the rest whole | 10/10 |
| Failure before the first byte (Storage down; the first file refused, cut, or not let in; a list of rows refused): the page with its words, no file | 10/10 |
| Failure in the middle and at the last file (refused, not let in, cut in three ways): the download fails, and what was saved does not open | 10/10 |
| A slow file, whose size is not in the answer: whole | 10/10 |
| 2,000 files, 500 MB | 3/3, above |
| The same member twice: the same files. With none: the words, no button, and no ZIP by the address | 10/10 |
| No session, and an account that is not a member: no file, by the page and by its address | 10/10 |
| No path, name or id in what the server writes, only codes; Storage and rows only read; nothing written on a disk; nothing with the secret key; no call to the model; no connection but to the database and Storage | 10/10 |
| No row of the database and no object of Storage changes | 10/10 |
| The count of the page is the number of lines of `arquivos.csv`, that is of the files that come when none is missing | 10/10 |
| By the keyboard: the block reached after "Baixar agora", its focus seen, the file downloaded and whole; a screen reader is told the heading, the text, the count and the link | 10/10 |
| 320, 390 and 1280 px, and 320 and 390 with text at 200%, with files, with none and after a failure: nothing cut, over another or out of its card | 10/10 |
| "Baixar agora" and "Lembrar todo mês", side by side with the build of phase 32 on the same rows: the same page around the new block, the same file but for the line of its `LEIA-ME.txt` that this phase changes, the same reminder and "Desfazer" | 10/10 |

What the checks found in the app: `unzip` read the accents of a name wrong, though the ZIP said that they were in UTF-8, because the ZIP did not say that it was made on Unix. It says so now for these files, and the ten rounds were run after it. The other failures along the way were of the checks.

## Deviations

- **Storage refuses names with accents or an emoji**, when a file is sent and when it is read, so no such file can be there by its own door. For that row of the table, the proxy answered for such a name with the bytes of another file. A name that Storage refuses is told as "não encontrado".
- **"Não encontrado" is also what a member gets for a file that a row they read names and that the policies of Storage do not let them read.** Storage answers the two alike, on purpose, and the app cannot tell them apart. See the first question.
- **A visit has no name**, so its photos have the column `nome` empty; the name of an attachment is that of its file, when it has one; the id of an attachment is that of its record, that of a photo of a tip is the tip's.
- **A file named by two rows has the line of the first**, in the order records, visits, tips, cities.
- **Old photos of tips that are only an address (`legacy_url`) are not in the file nor in the count**: they are not files that a bucket and a path name. The first file has their addresses.
- **When the count cannot be read, the button is there without it**, instead of the page failing.
- **The session is renewed before the ZIP begins when less than five minutes of it are left**: once the file is on its way there is no way to give the browser a new one. Seen with a session of 200 seconds.
- **The code that sends "Baixar agora" moved to `send.ts`**, so that the two files are sent, and fail, by the same code.

## Verified, and where

- On the agent's machine: everything above.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- The hosted Storage: its pace, and whether it says the size of a file in its answer (when it does not, the app asks for it, which was seen here).
- How long the owner's own copy takes, and whether it fits in 300 seconds: how much there is was not looked at.
- The policies of the old app's bucket `experience-photos`, which is in no migration of this repository. Locally the check made one that lets members read it.
- macOS, and a phone's own way of saving and opening a ZIP.

## Hosted database

Nothing applied, and nothing called.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 36,790 (36,390 before this phase).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 64 (28 SQL, 36 TypeScript); 63 before.
- Files in `supabase/migrations`: 31, unchanged.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None, but for what "Deviations" says.

## Questions for the coordinator

1. If the first copy has many lines "não encontrado" in `experience-photos` or `tip-photos`, the policy of that bucket may not let the members read it. Should the page itself say how many did not come? Today only the ZIP says it.
2. If the owner's copy does not fit in 300 seconds, should it be divided, by folder or by year?

## Follow-ups for the owner

The acceptance script:

1. "Conta e mais", "Exportar meus dados", "Baixar anexos e fotos", on Wi-Fi.
2. Open the ZIP: the photos open, and `arquivos.csv` lists them. Look in `LEIA-ME.txt` for "Não encontrados".
3. Keep it with the other file.
