# Phase 64 report

## Header

- Phase: 64 — a new transaction, and a tip
- Version: 4.20.0 (média)
- Date: 2026-12-30
- Pull requests: one, with this file in it: "Phase 64: launch with an amount and a name, a tip with its photo (4.20.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation
- Time: some 25 minutes to build, and 65 to check, photograph and write

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The migration of the appendix, and its pgTAP tests | done: byte for byte, applied to the local database only | `supabase/tests/launch_suggestions_test.sql`, 46 tests |
| "Novo lançamento", in the sheet and in the page | done | `src/app/financas/novo/` (`new-form.tsx`, `choice.tsx`, `name-field.tsx`), `src/lib/launch.ts`, `src/app/api/lancar/route.ts` |
| A tip | done | `TipView` in `src/app/nos/cities.tsx`, `tip-photos.tsx`, `TipDone` in `src/components/tick.tsx` |
| "Desfazer" of "Criar" and "Descartar", and of "Escolher outro dia" | done, with no SQL | `reopenSuggestion` in `src/lib/data.ts` |
| `fileClass`, `OutLink`, `monthAfter` | gone; nothing used them | |
| To record | done | `DECISIONS.md`, six lines; `docs/REDESIGN.md`, items 98 and 99, and section 30; the eight rules in `CLAUDE.md`, under "Process", which has 79 lines |
| Lint, types, `npm test`, build | clean; 624 of 624 pass | on the agent's machine, and in CI |
| pgTAP | 38 files, 1,975 tests pass | local stack, empty database |

## Where everything of 4.19.0 is now

Every word, name of a control and field of the two pages was read in both versions, on a phone and on a computer. Nothing is without a place. What is not there word for word:

| In 4.19.0 | Now |
| --- | --- |
| "Descrição" | "O que foi?" |
| "Categoria" and "Forma de pagamento", two lists | "Categoria" and "Como pagou?", with buttons; that of an income in "Mais detalhes" |
| "Data" | "Quando?": "Hoje", "Ontem", "Outro dia" |
| "Parcelado", "Em quantas vezes" | "Em quantas vezes?": "À vista", "2x", "3x", "10x", "Outra" |
| "O valor acima é": "valor da parcela", "valor total" | "R$ 1.200,00 é": "Cada parcela", "O total" |
| "De quem (opcional)", in sight | "De quem veio?", and the same field under "Outra pessoa" |
| Subcategory, bank, "Repetir todo mês até", in sight | "Mais detalhes" |
| The tick of a tip | "Já fizemos", "Ainda não fizemos" |
| "1 foto" | the photo itself, in the head |

## Checks of this phase

Production build against the local database, invented rows, by the eight rules. 4.19.0 ran beside it where the two are compared.

| What was done | Result |
| --- | --- |
| **What is sent and what is written, beside 4.19.0**: 22 launches (each way of paying, a bank, instalments by the total and by each, 48 of them, repeated, a subcategory, other days, three incomes, two copies, a recurring cost, an address with everything) | equal, field by field and row by row, 10/10; the fault put in was noticed |
| **Pressed twice, by the mouse and by Enter, also with a slow network; the answer lost; offline** | one, one and none, 10/10; the fault was noticed. "Desfazer" takes away all of it and nothing else |
| **"Criar", "Descartar", "Escolher outro dia" with "Desfazer"**, in "Pendências" and in the conversation; the reminder changed, done, put off or deleted meanwhile; pressed twice; the answer lost | 10/10; the fault was noticed |
| Custom: chosen, typed whole, typed fast, a part of a name, by hand before and after, another name after, the kind changed, instalments; answers out of order, refused, cut, none; a household with nothing launched | 3/3 |
| Arrows, Enter, Escape, how many there are; a name of 300 letters; "Outra" of each row; past midnight | 3/3 |
| The seven ways in; refused at a field, and in "Mais detalhes", which opens by itself | 3/3 |
| A known coffee on a phone of 375 x 667 and of 390 x 844: amount, three letters, one press, "Lançar" | 3/3, with no scrolling |
| A tip with 0, 1, 3 and 10 photos, done or not, bare or full, by each member; a photo added; the viewer; done, undone, offline; from a city and from a trip; who is no member, and who has no session | 3/3 |
| The six sizes, both pages, with everything open | nothing goes sideways and nothing is cut, 3/3 |
| Reads of the database | a new transaction 7 → 9 (the categories in order of use, and the last payers); a tip 10 → 10 |

What the checks showed, and was put right before the merge:

- **An income could not be edited beside the list**: its field of who paid is also drawn by the server, and had been given a function that only the browser can have. Found by a group of phase 56, which passes again.
- **After a refusal, the first letter typed in a field was lost**, in the fields that React fills. The mark of a refused field is let go later now (`src/components/problems.tsx`), for every form.

Of the phases before, once each: the groups that launch, edit, duplicate or undo a transaction (39, 41, 48, 56, 59 and the common flows), and those of the photos and the undo of a tip (61, 62). They pass, those of a launch and of a tip with one photo adapted to the new form and to the photo in the head, but for these, none of them from this phase unless it says so:

- 39, "the common ones first": the order of the old form. **From this phase.**
- 41, "lançamento": looks for a button that says only "Lançar"; the same flow passes in 39 and in the common ones. **From this phase.**
- 41, a reminder, the names in the bars, and the pill of "Hoje"; 39, "Registrar visita" and "Editar" of a reminder: what phases 60 to 63 changed, as in the report of phase 63.
- 56, a dialog that is looked for in "Lembretes", and 62, a photo of a trip whose row cannot be read: they fail in 4.19.0 too, run beside this one.

Each page that uses a shared part that changed was opened once, on a phone and on a computer, with a form refused where it has one: 16 pages and "Entrar". The states of the two pages were photographed at the two sizes (31 of each, in `fase-64`) and looked at.

## Deviations

- **"Pelo costume de vocês" is said beside each answer that custom filled**, not once, as the drawing has it: the brief says so.
- **With no card, the line of "Mais detalhes" is "Subcategoria e repetir"**: there is no bank to ask then, as in 4.19.0.
- **A tip that is done says "Feita", with no day**: the table keeps none. "Imperdível" then goes to the line of facts.
- **"Tirar foto" stays beside "Adicionar" on a phone**: 4.19.0 had it, and with several photos to choose some phones offer no camera.
- **The answers not chosen are the outlined pills of the app**, not the beige of the drawing.
- **"Confirmar" and "Agora não" keep their words in the conversation.**
- **A name of up to 300 letters is cut to two lines among the suggestions**, and is whole in the field.
- The answer lost shows "Não consegui preparar o formulário. Se você tinha acabado de salvar alguma coisa, veja se ela já está aqui", as in 4.19.0.

## Verified, and where

- On the agent's machine: everything above, in Chrome.
- In CI: lint, types, unit tests and build, on the pull request, before its merge. pgTAP is not in CI.
- On production: nothing was opened, called or saved.

## Not verified

- **A real iPhone**: the names under "O que foi?" with the keyboard open, the keyboard going when one is pressed, "Lançar" over it; the photo of a tip under the clock; "Tirar foto".
- A real screen reader: what it is told was read from the page.
- That the function of the hosted project is the one of the appendix: it was not read.

## Hosted database

Nothing applied, and nothing read. The owner had applied the one migration before the phase.

## Weight

| | 4.19.0 | 4.20.0 |
| --- | --- | --- |
| Lines under `src/` (`.ts`, `.tsx`, `.css`) | 54,876 | 55,776 |
| Dependencies | 18 (9 + 9) | 18 (9 + 9) |
| Test files | 99 (37 SQL, 62 TypeScript) | 101 (38 SQL, 63 TypeScript) |
| Unit tests | 611 | 624 |
| Migrations | 44 | 45 |
| CI jobs | 1 | 1 |

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

- A name with two spaces inside ("Mercado  Bom Dia") is another name for `launch_suggestions`, and is listed under the same words as the right one, with nothing that tells them apart. "Para arrumar" joins them. Should the function read them as one? It asks for SQL, so nothing was done.

## Follow-ups for the owner

- Look at the three things of "A real iPhone", above.
