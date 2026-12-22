# Phase 7.2 report

## Header

- Phase: 7.2 — months to come, editing in a dialog, Finanças on a computer, categories, and lighter lists in Nós
- Date: 2026-12-22 (UTC)
- Pull requests: #490 the dialog; #491 Finanças; #492 Nós; and the one that adds this file
- Commit on `main` after the merge of #492: `f6cc75902666c51c8d10d64e62dfc32d2eafd03c`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. A period that has not come yet | done | `src/app/financas/page.tsx`, `periodState` in `src/lib/finance.ts`; notice, "já lançado" labels, categories, chart and list with the future included. |
| 1. The current period | done | Still stops at today; "Ainda por vir neste período" and the closed "Ver os N lançamentos por vir". |
| 2. Editing opens a dialog | done | `src/components/edit-dialog.tsx` (native `<dialog>`), `Row` prop `edit`; the list of forms is below. |
| 2. "Excluir" quieter than "Salvar" | done | `src/components/delete-form.tsx`, `confirm-button.tsx`: quiet text with a bin at the left, two presses. |
| 3. Finanças on a computer | done | Figures beside "Por categoria", then the transactions as a `<table>` across the page. |
| 4. The category filter | done | `categoriesOf` in `src/lib/finance.ts`, `src/app/financas/kind-category.tsx`. |
| 5. Lighter lists in Nós | done | `src/app/nos/places.tsx`, `trips.tsx`, `cities.tsx`, `page.tsx`, `regions.tsx`; `Row` prop `roomy`, `Badge`, `Segments`, `SearchBar`, `Feature`. |
| 5. The second ring on a pressed tab | done | `src/components/focus-ring.tsx`. The browser draws the ring again on what the mouse pressed as soon as any key goes down, Shift and Print Screen included. Reproduced before, gone after. |
| Tests | done | The period's state, the categories to choose from, the short dates. `npm test`: 53 pass. |
| `CLAUDE.md`, `DECISIONS.md` | done | 79 lines; one line per decision. |

### Forms and the dialog

- **Moved into the dialog**: transaction, chore, important date, reminder, entry (Registros), moment, place, visit, trip, stop, booking, city, tip.
- **Edited in place, one field each**: board note, checklist item. Photo captions stay in the dialog that already shows the photo.
- **Not moved, because there is nothing to move**: a recurrence, a purchase in instalments and a shopping item have no edit form, and no action writes their fields. This phase could add none.
- **Not moved, because they create**: every "Novo…" form opens where it did.

## Deviations

- **Order of the pull requests**: the dialog went first, since the rows of the new table open it.
- **Entry, moment, trip and city** also went into the dialog, to keep one pattern per action.
- **The dialog does not close with a press outside it**: that would lose what was typed. While the second press of "Excluir" is awaited, the first Escape only takes that back.
- **A period to come has no "Sobrou" or "Faltou"**, and the table of the chart totals it apart ("Total até hoje", "Já lançado, por vir").
- **Between 1024 and 1279 px the filters of Finanças take two lines.** They did not fit in one.
- **The category filter carries the category's id** in the address, as two kinds may share a name. An old address with a name is ignored.
- **"Parcelamentos"** had the same empty column and got the same order as "Período".
- **A trip's checklist keeps the short row.** Everything else in Nós has the roomy one.
- **Inside a grey block the track of the segmented control is `line`, not `surface`**, or it would not be seen.
- **Under 360 px, and with the browser's text setting enlarged, the second and third lines wrap** instead of being cut. At 390 px they are cut, as asked.
- **Moments, visits, stops and bookings have the pencil, not the chevron**: they open nothing.
- **"Na próxima viagem", in Cidades, may hold a city of a later trip**: `cities_overview` tells the next arrival, not the trip.
- **A trip without dates** stands in "Depois", or alone under "Viagens sem data". A trip under way has "Agora" in place of "Próxima viagem".
- **Flags** also left the page of a city, the stops and the lists of countries and states: Windows draws them as two letters. They stay in the fields where a country is chosen.
- **"N no potinho" is not shown when it is zero**, and the years of the Retrospectiva only when there is more than one.

## Verified, and where

- **On the agent's machine**: a production build, Chromium, a local Supabase stack with the repository's migrations and invented rows.
  - **The dialog**, on a transaction at 320, 390 and 1280 px: open, save, refused save (what was typed stays), delete with two presses, Escape, the keyboard alone, the focus back on the row, text at 200%. The twelve other kinds of form: opened, saved and read back from the database at 390 px.
  - **One save repeated ten times** on Lembretes, under its `loading.tsx`: shown without a reload 10 of 10.
  - **Finanças**, at 320, 390, 1024 and 1280 px: a month and a year to come with instalments, the current month with rows to come, a past month, a period across today, editing inside "por vir", the filter with each Tipo, "Limpar", "Voltar", the table by keyboard and by a press on the row.
  - **Nós**, at 320, 390 and 1280 px: every list, long names, the two blocks of the search, the filters, the next trip as one link, the ring by mouse and by keyboard. At 390 and 1280: a trip under way, only an undated trip, one item, nothing. Text at 200% on the four lists: no sideways scroll.
  - Lint, type check, `npm test` and the build on each pull request.
- **In CI**: `app` green on each before its merge. The first run of #492 failed in the build, as the runner could not fetch the Google Fonts files; the failed job was run once more, unchanged, and passed. The checks of the Netlify site `casa-amor-fluxo` fail on every pull request, as before.
- **On production**, signed out: after #492, `dpl_7zaQftDT9wqgFNphpiXe5PbZCR3N`, commit `f6cc759`, `READY`, `gru1`. `/login` and the manifest: 200. `/`, `/financas`, `/nos`, `/lar`: 307 to `/login`.

## Not verified

- **Nothing signed in on production**: the owner's own months, places and trips were not seen.
- **No real phone, no browser but Chromium, no screen reader.**
- **Text at 200%** was tried by doubling the page's own text size. That the cut lines wrap with the browser's setting enlarged follows from the rule in the code and was not seen.
- `npx supabase test db` was not run: no SQL changed.

## Hosted database

Nothing applied.

## Weight

- `src/` in this phase: 1,646 lines added, 820 removed.
- Lines of code at the root, excluding lockfiles, maps and documents: about 19,700 (18,900 before).
- Dependencies in `package.json`: 17 (8 + 9); none added.
- Test files: 12 (8 SQL, 4 TypeScript).
- Files in `supabase/migrations`: 11.
- CI jobs: 1.

## Anything built that the prompt did not ask for

- None beyond the deviations above.

## Questions for the coordinator

- **Should a recurrence, a purchase in instalments and a shopping item be editable?** Each needs a new action.
- **With text at 200% on a phone, the title "Nós" breaks letter by letter beside its button**, and "Novo momento" covers part of it. It comes from the page head of Phase 7 and was left as it is. Should the button go under the title there?

## Follow-ups for the owner

On the phone, then on the computer:

1. Finanças, a month of 2027: the notice, an amount, categories and the instalments.
2. The current month: "Ainda por vir neste período" and "Ver os N lançamentos por vir".
3. Press a transaction: a dialog. Change the category; "Salvar" closes it and the row has changed. Open it again: "Excluir" is small, at the left. Close with "Cancelar".
4. In the filter, "Receitas": only income categories are offered.
5. On the computer: the figures beside "Por categoria", the transactions as a table across the page, no empty column.
6. Nós: Lugares (search a dish in the same field), Viagens (the next trip on top), Cidades (by country, no "nenhuma dica").
7. Edit a chore of the house and a reminder: the same dialog.
