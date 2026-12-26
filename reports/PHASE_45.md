# Phase 45 report

## Header

- Phase: 45 — the computer's frame and its own scale
- Version: 4.3.0 (média)
- Date: 2026-12-26
- Pull requests: one, with this file in it: "Phase 45: the computer's frame and its own scale (4.3.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Left from phase 44

- Phase 44 was merged as one pull request, #591, commit `20a2cfaa` of `main`, and production was built from it in one deployment (its state was read on Vercel; the app in production was not opened).

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The rail, 232 px, on night, with the areas and the pages of the one in use, 32 px each | done | `nav.tsx`; `src/lib/areas.ts`, tested, says the pages once for the rail and for the tabs of a phone |
| "Pendências" with its count, "Conta e mais" and the version at its foot | done | the same |
| The row of segments leaves the page on a computer | done | `Tabs` with `rail` |
| The top bar, 56 px, always in view: name, way back, trail | done | `desk-bar.tsx` |
| The period and the badge of the records in it, in Finanças | done, but for "Análise" and "Compromissos" (below) | `PeriodPicker` with `bar`, `complete-until.tsx` |
| The main action, the secondary ones or a "⋯", the bell, "Conversa" (Ctrl + J) | done | `desk-bar.tsx`, by each control's `dock` |
| The large title is not repeated under the bar | done | `PageHead` |
| The compact scale, by the tokens and the primitives | done | `globals.css`: other values of the same tokens |
| The page fluid up to 1600 px, 24 px of padding, never under 640 px | done | checked |
| Under 1024 px, and on a touch screen, the frame of a phone | done | `phone:` and `desk:`, `src/lib/computer.ts` |
| Hover: a ground and a cursor where something is pressed | done | the grounds of before, now on the rail and the bar too |
| Not built: search palette, "Detalhe", folding the rail, new shortcuts, dragged widths, the member's menu, a third column | done | none of them is there |
| Lint, types, `npm test`, build, pgTAP | done | clean; 450 unit tests; pgTAP 1,471 tests on an empty local database |
| No SQL, no dependency | done | nothing under `supabase/`; `package.json` changed only in its version |

## The first screen of a computer, 1440 x 900

| Page | Before | Now |
| --- | --- | --- |
| "Lançamentos", the current month | 2 rows | 14 rows |
| "Lançamentos", November and August | 4 rows | 14 rows |
| "Lançamentos", in the order of the largest | 2 rows | 13 rows (the order's own line takes one) |
| "Resumo" | | the panel ends at 253 px, "Faturas do mês" at 402 px, the head of "Para onde foi" at 295 px, with 11 of its rows |

## Every action of a phone, on a computer

74 of 74: each was found at 1440 and at 1024 px, pressed, and answered.

| Page | Action | On a phone | At 1440 px | At 1024 px |
| --- | --- | --- | --- | --- |
| Hoje | Nova nota | pill | bar | bar |
| Finanças: Resumo | Lançar / Importar fatura | pill / "⋯" | bar / bar | bar / "⋯" |
| Lançamentos, the list | Lançar / Importar fatura, Selecionar | pill / "⋯" | bar / "⋯" | bar / "⋯" |
| Lançamentos, "Mês a mês" and "Agrupado" | Lançar / Importar fatura | pill / "⋯" | bar / bar | bar / "⋯" |
| Análise | Lançar / Importar fatura | pill / "⋯" | bar / bar | bar / bar |
| Compromissos | Lançar / Importar fatura, Nova recorrência | pill / "⋯" | bar / bar | bar / "⋯" |
| Casa | Nova tarefa; Novo item; Nova data / Novo vencimento | pill / "⋯" | bar | bar |
| Nós: viagens, cidades, lugares, retrospectiva | Nova viagem; Nova cidade; Nova visita; Adicionar lugar; Guardar um momento | pill | bar | bar |
| A trip, a city, a tip, a place | its "Editar" / Nova dica, Nova visita | top / pill | bar | bar |
| Registros | Novo registro; "Editar" of one | pill; top | bar; beside it | bar; beside it |
| Lembretes | Novo lembrete | pill | bar | bar |

## The fault to guard against

Production build against the local database, two invented members. 40 pages: every base screen, the inner pages, a city and a tip opened from a trip, an address that does not exist.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| 40 pages at 1024, 1280, 1440 and 1920 px, the conversation closed and open: nothing sideways, no text cut or out | 320/320 each | not broken |
| The bar is one row of 56 px, with all of it inside | 320/320 each | not broken |
| Nothing in it over another thing; the name is whole | 320/320 each | 301/320; 288/320 |
| It stays in view, with a line under it once the page has scrolled | 68/68 | 0/68 |
| The page has 640 to 1600 px, 24 px of padding, and begins under the bar and beside the rail | 320/320 each | not broken |
| The conversation is beside the page, or under 1280 px over it | 160/160 | not broken |
| The rail: one page in use, the right one, `aria-current`; its area lit; one navigation; no segments on the page | 40/40; 38/38; 40/40 | 15/40 (the first) |
| With the keyboard alone, ten pages of the rail one after the other, with a ring that is seen on night | 100/100 each | "the rail follows": 60/100 |
| The order of the keyboard: the way past, the rail, the bar, the page | 6/6 each | not broken |
| The period: before, after, the picker over the page, Escape with the focus back, a month chosen, the filters kept | 10/10 each | not broken |
| "Conversa": its button, Ctrl + J, the focus back, also when it is closed on another page | 10/10 each | the last: 0/10 |
| 4.2.0 and 4.3.0 side by side, 40 pages: the same amounts, each as many times | 40/40 | not broken |
| A browser's zoom at 200% at 1280 px; 768, 900 and 1023 px: the frame and the sizes of a phone, whole | 39/39; 117/117 | not broken |
| A touch screen of 1024 and 1280 px: the same | 78/78 each | 0/78 each |
| The table of sizes of the brief, measured, and in `rem` | 14/14 | not broken |
| No target under 24 px, and 8 px around a small one | 40/40 each | not broken |
| A ground and the hand over what can be pressed | 11/11 each | not broken |
| Every text 4.5:1 or more on a computer, whatever its size (the lowest: 5.31) | 37/37 | not broken |
| Marks that are not text: `sun` on `night` 10.68, `ink` on `sun` 10.98, an edge of a control on `paper` 4.11 and on `card` 4.40 | over 3:1 | not broken |
| The standing flows (launch, edit, delete, tick and undo, import and undo, change several and undo), keyboard, sizes, dialogs, and the checks of phases 39 to 44 | all passed | broken in their own phases |

Found by them and corrected: beside a record that is open, the bar of "Registros" scrolled away with the page.

The checks of before were changed where they looked for the tabs, the title or "Importar fatura" at their old place on a computer. One expectation changed: the focus that left through the "⋯" goes back to the "⋯", as on a phone since phase 41.

## What the pictures showed

742 pictures (371 states at the two sizes), against those of phase 44 of the same day: none missing, none "NOT TAKEN", no page error outside the pictures of failure, nothing sideways.

- **Phone, pixel by pixel:** of 742 files (each state in its first screen and whole), 687 are the same. The other 55 are: "Novidades" and the notice of it, and the version at the foot of "Conta e mais"; the hour (an import, a new record, the conversations); what is drawn by chance ("Para lembrar"); the secret link of the calendar; some pixels of a map tile; one picture of phase 44 that had come without a font; and the count of the bell in one picture of failure, which was 6 in phase 43, 7 in phase 44 and is 6 now.
- **Computer:** every picture changed, as the phase asks. The base screens were looked at. The page is shorter in all of them: "Lançamentos" 2,906 px before and 1,746 now, "Hoje" 1,402 and 1,208, "Compromissos" 2,025 and 1,700.
- Corrected after them: under a figure of "Resumo", the chip "sem comparação" touched it on a computer.

In the tools of the pictures one line changed: a step that does not find its control looks for it in the "⋯" of the computer's bar too.

## Deviations

- **"Análise" keeps its two years in the page, and the badge when a year of them is not complete.** They are what it compares, not a period of the page, and the bar would hold two fields.
- **"Compromissos" has no period in the bar**, as it has none: it begins at the next month.
- **In "Lançamentos" at 1440 px the secondary actions are in the "⋯"**: the period, the badge and three buttons do not fit in one row beside the rail. From 1536 px all of them are in view.
- **What the bar leaves out, in order:** the secondary actions go to the "⋯", then the badge of the records says less, then it and "Conversa" are only icons. The brief names the first only; without the others the name of the page was cut with the conversation open.
- **The table of "Lançamentos" has category and subcategory side by side** on a computer: one under the other a row could not be 36 px.
- **With a record open, the bar is that of "Registros"**, and the record keeps its title and its "Editar" beside the list, as it is not a page there.
- **"Novo item"** is now in the bar of "Compras" and of a checklist, as the main action of the page, and opens the sheet of the phone. In "Compras" the field at the end of the list stays too.
- **"Nova recorrência"** is said whole, where the head of the block said "Nova": it is the word of the phone.
- **The ways back "Todas as cidades" and "Todos os lugares"** are the trail now, "Nós › Cidades": the same addresses.

## Verified, and where

- On the agent's machine: everything above, on a production build against a local database, with two invented members, in Chrome.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- A real iPhone, a real tablet, and a real screen reader (the names, the order and `aria-current` were read from the page).
- A computer with both a mouse and a touch screen: which frame it has depends on which one its browser calls the main pointer.
- Safari and Firefox.

## Hosted database

Nothing applied, and nothing called.

## Weight

- Lines of code under `src/` (TypeScript and CSS): 42,000 (41,627 before).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 72 (29 SQL, 43 TypeScript), one more.
- Files in `supabase/migrations`: 34, unchanged.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

1. Should "Análise" have its two years in the bar?
2. At 1440 px "Lançamentos" keeps "Selecionar" in the "⋯". Should it be in view there, in the place of the words of the badge?
3. A tablet with a keyboard has the frame of a phone, however wide. Is that what is wanted?

## Follow-ups for the owner

On the computer:

1. The rail at the left: the pages of Finanças, Casa and Nós are under each area.
2. The bar at the top: the name, the month, "Lançar" and "Conversa" stay in view while the page moves.
3. "Lançamentos": how many rows fit now, and whether the letters are of a good size for you.
4. The conversation open beside a page (Ctrl + J).

On the phone: nothing should have changed. Say if something did.
