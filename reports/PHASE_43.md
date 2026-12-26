# Phase 43 report

## Header

- Phase: 43 — the coordinator's answers to loop 1
- Version: 4.1.1 (pequena)
- Date: 2026-12-26
- Pull requests: one, with this file in it: "Phase 43: acertos (4.1.1)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Left from phase 42

- Phase 42 was merged as one pull request, #589, commit `f0f57fdc` of `main`, and production was built from it in one deployment (its state was read on Vercel; the app in production was not opened).
- Its three questions got the reading that changes the least: item 12 below.

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. No folder of the owner's computer in `docs/REDESIGN.md` | done | section 10; no file of the repository names one |
| 2. Money in at zero is plain ink, with no "+" | done | `cameIn` in `src/components/figure.tsx`, used by the totals of "Mês", "Sai da conta", "Lançamentos", "Agrupado", the payers and the year |
| 3. Side information that is open stays open | done | no change of code; the specification was corrected (4.2) |
| 4. "Mais opções" stays in place | done | no change |
| 5. A sheet that holds only buttons is as high as what it holds, up to the half | done | `fit` in `Sheet` and `globals.css`; the table below |
| 6. The words of phase 40 | done | no change |
| 7. `staleTimes` at five minutes | done | no change |
| 8. Launch images | done | not made |
| 9. The pill shows "Momento" | done | `short` of an `Opener`; its name is still "Guardar um momento" |
| 10. "Importar fatura" in the head of the sheet "Lançar", on a phone | done | `aside` of a `Sheet`; it stays in the "⋯" and in "Conta e mais" |
| 11. Totals by category over months that are not in a row | done | no change; written down |
| 12. The questions of phase 42 | done | no line for a usual month (no function gives it); a limit is not drawn over the months (it has no history); the bar of a list stays the part of the whole |
| Each answer in `DECISIONS.md` and in "Decided after loop 1" of `docs/REDESIGN.md` | done | section 11 of it |
| Lint, types, `npm test`, build, pgTAP | done | clean; 440 unit tests; pgTAP 1,471 tests on an empty local database |
| No SQL, no dependency | done | nothing under `supabase/`; `package.json` changed only in its version |

## Every sheet that holds only buttons

Heights in px, measured in the built app at 4.1.0 and now. The screen is 568 px high at 320 (half: 284) and 844 at 390 (half: 422).

| Sheet | 320: before, now | 390: before, now | 320, text at 200% | 390, text at 200% |
| --- | --- | --- | --- | --- |
| "Mais ações" of "Mês", "Análise" | 284, 130 | 422, 130 | 284, 284 | 422, 260 |
| "Mais ações" of "Lançamentos" | 284, 186 | 422, 186 | 284, 284 | 422, 372 |
| "Mais ações" of "Datas" | 284, 130 | 422, 130 | 284, 284 | 422, 260 |
| "Mais ações" of a trip, "Roteiro" | 284, 186 | 422, 186 | 284, 284 | 422, 372 |
| "Mais ações" of a trip, "Checklist" | 284, 186 | 422, 186 | 284, 284 | 422, 398 |
| "Mudar a cidade ou a capa" | 284, 130 | 422, 130 | 284, 284 | 422, 364 |
| "Mais opções" of a purchase in instalments | 284, 130 | 422, 130 | 284, 266 | 422, 266 |
| the same, with "Apagar" pressed once | 284, 152 | 422, 152 | 284, 284 | 422, 304 |
| "Mais opções" of an import | 284, 158 | 422, 134 | 284, 266 | 422, 276 |
| the same, with "Desfazer importação" pressed once | 284, 180 | 422, 156 | 284, 284 | 422, 320 |
| "Mais opções" of a paused task | 284, 134 | 422, 130 | 284, 260 | 422, 260 |

Where one reaches the half, what does not fit scrolls. "Mais ações" of "Futuro" is the same component as that of "Mês".

## The fault to guard against

Production build against the local database, two invented members. What is expected was worked out by the check.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| Each sheet above, at the four sizes: as high as its contents, up to the half | 48/48 | 9/48 |
| Never over the half; at the foot; as wide as the screen; no field in it; nothing out of its side; no bar to press, as it has one height | 48/48 each | not broken |
| Every control of it comes whole into view, and nothing covers it | 48/48 | not broken |
| Dragged up it stays, a little down it comes back; it leaves by a drag, Escape, "Fechar", a press outside and "Voltar", the page stays, and the focus goes back to what opened it | 10/10 each | not broken |
| What has a choice or a field keeps the half: the pickers, the filters, the menu of a task, "Copiar de outra viagem" | 12/12 | not broken |
| Months and years with nothing received: "R$ 0,00" with no "+", in ink | 30/30 | 0/30 |
| Those with something: "+" and green | 30/30; 10/10 | not broken |
| The pill shows "Momento"; its name is "Guardar um momento"; it opens its form | 10/10 each | 0/10; not broken |
| "Importar fatura" from "Lançar" with the keyboard alone, from the four tabs, at 320 and 390 px and with text at 200%: reached, with its ring, and it leads to the page; "Voltar" leads back to the tab | 10/10 each | 0/10 |
| With something written in the form, it is asked about first | 4/4 | 0/4 |
| The head of that sheet: nothing over another thing, and 44 px to press; the form still has the focus | 10/10 each | not broken |
| On a computer it stays beside "Lançar", and is not in the box | 10/10 | not broken |
| The standing flows, keyboard, sizes, contrast and reduced motion, and the checks of phases 39 to 41 | all passed; three things are said below | broken in their own phases |

Three things of the runs:

- The first run found **a fault of this phase**: the head of every sheet had grown for the button of "Lançar", and at 320 px with text at 200% "Adicionar compras" had 76 px left to see its list in, where 4.1.0 has 110. The height is now only of the head that has the button; every sheet measures as in 4.1.0 again, and all the checks of the sheets ran again on the final build.
- Two checks each failed once and passed when they ran again: that a list refused twice says so once (17/18, then 18/18), and that the figure of what came in is there (38/40, then 40/40 twice: the page was read while its shapes still stood). No cause in the app was found.
- A check of phase 39 expected half of the screen for the three menus that are now as high as their buttons; it was changed to expect that.

## What the pictures showed

738 pictures (369 states at the two sizes), against those of phase 42 of the same day: the same states, none missing, none "NOT TAKEN", no page error outside the pictures of failure, nothing sideways. 717 are the same in words, headings, things to press and taps. The others are the five small sheets, "Novidades", and what is drawn by chance or has an id in its address.

Compared pixel by pixel too. What differs: the version at the foot of the rail; the five small sheets; the zeros of a month with nothing received; the pill of "Retrospectiva"; "Novidades"; what is drawn by chance; the hours of the conversations and of the imports; the secret link of the calendar. In two pictures some edges of a reduced image or a map tile differ with nothing to see. No state of the pictures shows the sheet "Lançar" on a phone: its head was looked at apart, at 320 and 390 px and with text at 200%.

The base screens were looked at at both sizes: nothing cut and nothing over another thing.

## Deviations

- **The menu of a task that is not paused keeps the fixed half**: "Outra pessoa ou outro dia" opens a form in it, with two fields. That of a paused task has only "Editar", and is as high as it is.
- **"Importar fatura" in the head of the sheet is of a phone only.** The answer was to a question about the phone; on a computer the button stands beside "Lançar", in view.
- At 320 px that button goes to a line of its own under "Novo lançamento"; from 390 px on it is in the same line.

## Verified, and where

- On the agent's machine: everything above, on a production build against a local database, with two invented members.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- A real iPhone, and a real screen reader.

## Hosted database

Nothing applied, and nothing called.

## Weight

- Lines of code under `src/` (TypeScript and CSS): 41,225 (41,186 before).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 71 (29 SQL, 42 TypeScript), unchanged.
- Files in `supabase/migrations`: 34, unchanged.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

1. The menu of a task with its form ("Outra pessoa ou outro dia"): should it too be as high as what it holds, and grow when the form opens?

## Follow-ups for the owner

What to look at on the phone:

1. Finanças, "⋯": the menu has the height of its button, and does not cover the page.
2. Finanças, "+ Lançar": "Importar fatura" is beside "Novo lançamento".
3. Nós, "Retrospectiva": the button says "Momento".
