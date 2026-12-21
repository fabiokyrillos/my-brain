# Phase 3B.1 report

## Header

- Phase: 3B.1 — a select that shows the old value after saving
- Date: 2026-12-21
- Pull requests: #457 My Brain v2, Phase 3B.1: forms show what was saved; #458 Phase 3B.1 report: production check and merge commit
- Commit on `main` after the merge of #457: `ae3f1ac258cd7c7edb99e53edd69dc067a903653` (the merge of #458 adds only this file's update)

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. Reproduce first | done | On the code of `fbb3491`, production build, local stack: category changed and saved → the row's header and the database had the new one, the select in the still-open form showed the old one. "Salvar" again without touching anything → the database went back to the old category. The same happened with the payment method and with the bank. |
| 1. The coordinator's reading | confirmed | React applies a select's `defaultValue` when it mounts; a later `defaultValue` is ignored (`react-dom`, the select's update path), and the form reset after the action goes back to the option marked at mount. Text, date and amount fields of the edit form showed the saved value already. |
| 2. The edit form shows what was saved | done | `src/components/fields.tsx`: `Select` carries `key={value ?? ""}`, so it mounts again when the saved value changes. The form stays open. One line, for every form that uses `Select`. |
| 3. The same defect elsewhere | done | The two lists below. |

Found wrong and fixed:

- `/financas`, edit form: category, payment method, bank; the same selects on an income.
- `/financas`, filters: after "Limpar" and after moving to another month the selects kept the old filters over an unfiltered list; after a click on a category of the month they showed no filter over a filtered list. The form now has a key made of the filters in use.
- `/registros`, edit form: "Tipo", "Área" and "De quem" went back in the same way. A second save turned "Nosso" back into "Só meu".
- `/registros`, filters after "Limpar": same as `/financas`, same fix.
- `/lembretes`, edit form: "Repetição" and "De quem", same as `/registros`.
- `/lembretes`, edit form, "Data": after "Concluir" on a recurring reminder, when the page had been reached through the menu, the field kept the old date, and a save would have sent it back. The form has a key made of the due date.
- "Limpar" on both filter forms, with choices made but not sent: the address does not change, so nothing was cleared. `src/components/clear-link.tsx` resets the form on the click.

Checked and found right:

- `/financas/novo`: selects prefilled from "Lançar"; after a refused send, category, method, bank, number of instalments and "valor total" stay as typed (the form already mounts again on each try).
- Recorrências, the switch: shown state and database agree over three presses.
- `/financas`, edit form, a refused save (an amount that is not a number): the fields return to what is saved.
- `/financas/importar`: its selects are controlled (`value`), and a new preview mounts again. Read in the code, not run in this round.

## Deviations

- `/registros` and `/lembretes` changed too: they share `Select`, and the prompt asks for the defect wherever a select is filled with `defaultValue`.
- The date of a recurring reminder is not a select. It is in one of those forms, with the same consequence, and takes one attribute.

## Verified, and where

- On the agent's machine, local Supabase stack (the five migrations applied), one fictitious member, invented rows, `next build` + `next start`, Chromium through Playwright at 390 px. One script of 33 checks, run on the code before and after the fix: 22 failed before, 0 after; no page error.
  - Category, method and bank: changed and saved → the select shows the new value; saved again untouched → the database keeps it. A bank cleared to "—" stays cleared.
  - Card to PIX: the select shows PIX, the bank field is gone and the bank is empty in the database. Back to the card: the select shows Cartão and the bank field returns, empty.
  - Filters of `/financas` after "Limpar", after another month, after a category link, and "Limpar" with choices not sent.
  - `/registros`, `/lembretes`, Recorrências and `/financas/novo`, as listed above.
  - `npm run lint`, `npm run typecheck`, `npm test` (12/12), `npm run build`: exit 0.
- In CI: on #457 head `fdb6c52`, `app` success (lint, typecheck, `npm test`, build) and `casa` success; squash-merged as `ae3f1ac`.
- On production (2026-12-21, 14:46 UTC):
  - Through the Vercel connector: deployment `dpl_7z4E23sHKPriedtbCYdcZwJ5Y2eq`, target production, commit `ae3f1ac`, state `READY`, aliased to `mybrain.maracatutech.com.br`.
  - `https://mybrain.maracatutech.com.br/financas` signed out: 307 to `/login`; the login page answers 200, title "Entrar · My Brain".
  - Nothing was signed in to or saved.

## Not verified

- The fix on production with a signed-in member: nothing was signed in to or saved there. The owner's check is below.
- Browsers other than Chromium.
- `npx supabase test db` was not run: no SQL changed.

## Hosted database

Nothing applied. No query of any kind was run on the hosted project.

## Weight

- This phase: `src/` +27 / −11 in five files (one new, 12 lines); `DECISIONS.md` +1; this report.
- Dependencies in `package.json`: 15 (7 + 8); none added.
- Test files: 3; none added (the browser script stayed outside the repository).
- Files in `supabase/migrations`: 5.
- CI jobs: 2.

## Anything built that the prompt did not ask for

- "Limpar" also drops filter choices not sent yet.

## Questions for the coordinator

None.

## Follow-ups for the owner

- On `/financas`, open a transaction, change its category and press "Salvar". Expect: the select shows the new category. Press "Salvar" again. Expect: the category stays.
- A row, an entry or a reminder edited and saved twice in a row before this fix may have gone back to its old category, method, bank, area or "Só meu"/"Nosso". Look again at the ones edited that way.
