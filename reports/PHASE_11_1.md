# Phase 11.1 report

## Header

- Phase: 11.1 — Versions to follow, and Registros in sight
- Version: 2.22.0 (média)
- Date: 2026-12-23 (UTC)
- Pull requests: #525 versions to follow, and Registros on Hoje; which also brought this file; and the one that completed it after the merge
- Commit on `main` after the merge of #525: `e2cc4e9b`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. `VERSIONING.md` and `CHANGELOG.md`, as in the appendices | done | at the root; 29 versions |
| 1. `package.json` and the lock file at 2.22.0 | done | `package.json`, `package-lock.json` |
| 1. One line in `CLAUDE.md`, under 80; the header of `reports/TEMPLATE.md` | done | 79 lines |
| 1. The test that keeps them honest | done | `src/lib/releases.test.ts` |
| 2. "My Brain 2.22.0 · Novidades" at the end of "Conta e mais" and under "Sair" | done | `VersionLink` in `src/components/version.tsx` |
| 2. `/novidades`, made when the app is built | done | `src/app/novidades/page.tsx`, `next.config.ts`, `src/lib/releases.ts`, `VersionCard` in `src/components/card.tsx` |
| 2. The line on Hoje, once per version and device | done | `NewsLine` in `src/components/version.tsx` |
| 3. The block "Registros" on Hoje | done | `src/app/registros/latest.tsx` |
| Lint, types, `npm test`, build | done | clean; 132 pass |

## The fault to guard against

Production build against the local Supabase, invented members and records, Chromium, a stand-in for the model. Each row was run ten times. The higher version is a second build of the same code, numbered 2.23.0, behind the same address.

| What was done | Result |
| --- | --- |
| Ten records saved by the conversation with Hoje open, the panel closed for every other one: the last two each time, in order (five runs as a phone, five as a computer) | 10/10 |
| One deleted in Registros leaves the block, by the link "Hoje" and by the browser's "back" | 10/10, after a correction (below) |
| A private record of the other member is never in the block, nor in the page; one that was "Nosso" and is private again leaves it | 10/10 |
| The line: there until touched; gone after "Ver", still gone after a reload and in another tab; back with 2.23.0; not back with a lower version | 10/10 |
| The same after closing it, and after opening "Novidades" from the foot | 10/10 and 10/10 |
| A browser that refuses to keep anything: closing still puts the line away until the next load | 10/10 |
| `/novidades` signed out leads to the sign-in | 10/10 |
| Signed in: 5 versions, 29 with "Versões anteriores", as in the file; the foot, the page, the card "atual" and `package.json` say the same number; no request to another address | 10/10 |
| 320 px at 100% and 150%, 390 px at 200%, 1024 px at 200%, 1280 px at 100% and 150%: Hoje, "Conta e mais", "Novidades" | 10/10 each |
| 320 px at 200% | the line, the block and "Novidades" 10/10; "Conta e mais" has an older fault (below) |

- **The fault that the second row found**: the browser's "back" after deleting a record showed Hoje as it was, with that record in the new block. Deleting now clears what the browser keeps of the pages seen (`deleteEntry`). A renamed record was right already: 10/10.
- In the size checks the box of every piece of text and icon was compared with the others and with the screen; a summary cut with "…" is meant to be.
- The rows of the block were first run on a script that failed by itself (a wrong button, a sheet still closing, two scripts writing shared records at once); the numbers above are of whole runs after it was put right.

## Deviations

- **"Kept in the browser, as the app keeps a draft"**: the draft lives in the tab (`sessionStorage`), which would bring the line back in every new tab. The line is in `localStorage`, per device as asked.
- **The day in a row is when it happened**, as in Registros, though the order is of saving: "hoje", "ontem" and "amanhã" in words, any other as "14 dez".
- **At 320 px the line of Hoje takes two lines of text**; nothing is cut.
- **On a computer "Novidades" has no way back**, as the rail stays beside it.

## Verified, and where

- On the agent's machine: the table above; that the text of the changelog is in no file sent to the browser, only the number.
- In CI: lint, type check, unit tests and build, green on #525.
- On production, signed out, after #525: the deployment of `e2cc4e9b` succeeded; `/login` and the manifest 200; `/`, `/novidades`, `/registros` and `/mais` 307 to `/login`; the files sent to the browser hold 2.22.0 and no text of the changelog.

## Not verified

- Anything signed in on production: nobody signed in.
- A real phone, Safari and Firefox, a real screen reader. That iOS keeps `localStorage` for an app on the home screen was not tried.
- pgTAP was not run: no SQL changed.

## Hosted database

Nothing applied.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 24,070.
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 25 (10 SQL, 15 TypeScript).
- Files in `supabase/migrations`: 14, unchanged.
- CI jobs: 1.

## Anything built that the prompt did not ask for

- `src/app/novidades/loading.tsx`: without it the page would show the shape of Hoje while it comes.
- Two small tests: the steps between versions, and the day of a record on Hoje.

## Questions for the coordinator

- **"Conta e mais" at 320 px with text at 200%**: "Registros" and "Importar fatura" run under the arrow of their row. It was so before this phase and was left alone. Should it go in the next "pequena"?

## Follow-ups for the owner

- The acceptance script of the phase, on a phone and on a computer.
- If a deployment fails at the fonts, deploy again: on the agent's machine Google Fonts answered at times in a form that the build does not read, and a new try worked. It was not seen in CI.
