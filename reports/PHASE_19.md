# Phase 19 report

## Header

- Phase: 19 — "Todo mês" with what each thing costs, and three small corrections
- Version: 3.2.0 (média)
- Date: 2026-12-23 (UTC)
- Pull requests: #552 "Todo mês", its SQL file and the version; #553 leaving a dialog, open folds, a kind with nothing; the third one, with this file, corrects sizes
- Commit on `main` after the merge of #553: `2cb0f662`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. A press outside leaves; what was changed is asked about first | done | `src/components/dialog.tsx`, `src/components/unsaved.ts`, `src/lib/form-changes.ts` with its test |
| 2. An open fold says something else | done | `Fold` in `src/components/disclosure.tsx`, `src/lib/folds.ts` with its test; the list is below |
| 3. A kind with nothing is not shown | done | `src/app/financas/lancamentos/page.tsx`, `months.tsx`, `onlyKind` in `src/lib/money-views.ts` with its test |
| 4. "Todo mês": head, rows, folds, dialog, "Nova" | done | `src/app/financas/futuro/recurring.tsx`, `src/lib/recurring.ts` with its test |
| 4. Saving, a name twice, the notice, "Pausar", "Apagar" | done | `saveRecurring`, `setRecurringActive`, `deleteRecurring` in `src/app/financas/actions.ts` |
| The SQL of the appendix, as given | done | `supabase/migrations/20261223211826_phase19_recurring.sql`, `supabase/tests/recurring_test.sql` (46 tests) |
| Version, changelog, `DECISIONS.md`, `CLAUDE.md` (79 lines) | done | in #552, #553 and the third |
| Lint, types, `npm test`, build, pgTAP | done | clean; 223 unit tests; 616 pgTAP tests in 16 files |

## The fault to guard against

Production build of the code of the third pull request, against the local Supabase: two invented members and a third account that is not one, invented transactions and recurring costs, Chromium. Ten rounds; amounts, days and months differ in each. What a row, the head and a dialog must say is worked out by the check from the raw rows, with nothing of the app's code.

| What was done | Result |
| --- | --- |
| Twelve recurring costs (fixed and variable, on a day and on the card, paid every month, two months missing, three months old, never paid, other capitals and spaces, first paid this month, two paused): each row's amount, words, current month, missing months and place; the average and "N de M já pagas" | 10/10 |
| No switch and no "Lançar agora" in a row | 10/10 |
| The dialog of each of the twelve: figures, sentence, fields, "Pausar" or "Reativar" | 10/10 |
| "Ver mês a mês": "Lançamentos" with the search, "Despesas", twelve months, the columns | 10/10 |
| "Lançar agora": a fixed one brings its last amount, a variable one none | 10/10 |
| One not yet paid, launched from there: "pago em …", the head counts one more; the other member sees the same | 10/10 |
| The name of another, in other capitals or with spaces: refused; one that no expense has: saved, with the notice, no amount; changed back: the amounts return | 10/10 |
| "Pausar", "Reativar" | 10/10 |
| "Apagar": gone, every transaction the same before and after | 10/10 |
| "Nova": saved, in its place by day; the account that is not a member sees nothing and saves nothing | 10/10 |
| Leaving, at 1280 px and at 390 px with touch, ten dialogs (a transaction, many at once, a recurring cost, a tip, a place, a trip, a record, purchases for a trip, the photo of a visit, the photo of a tip): untouched, outside, Esc, "x" and "Cancelar" close at once and the focus goes back | 10/10 |
| The same, with something changed: each asks, on "Continuar editando", which keeps what was typed, as Esc does; "Descartar" closes and saves nothing; put back as it was, no question; after a save, no question and the focus is not lost | 10/10 |
| Every fold, at 390 and 1280 px, pressed and with the keyboard: its two labels | 10/10 |
| "Lançamentos" with only expenses, only incomes, both, neither, in the three views, at 390 and 1280 px: figures and series | 10/10 |
| Rows, head, "Nova", dialog and question at 320, 390 and 1280 px, and at 320 and 390 px with text at 200%, an amount of seven figures and a name of 60 characters: nothing cut, over another, out of its card, no amount in two lines | 10/10 |
| "Nova", the fold, a row, its dialog, the question, "Pausar" and "Reativar" with the keyboard alone | 10/10 |

Once, not ten times: every control of the app that opens a dialog (those above, and a chore, a date, a shopping item, a reminder, a stop, a booking, a city, a visit, a moment, a country, a state, "Registros completos", "Escolher capa"), at both widths: a press outside closes it untouched, and one field changed asks; the links "Ver mês a mês" and "Lançar agora", and "Pausar", ask too.

Faults of the app that the checks found, corrected in the third pull request: with text at 200%, a name of 60 characters left 40 px for the fields at 320 px, and the foot passed the screen; "Continuar editando" broke in the middle of a word; the amount beside "já pagas" broke in two lines; at 320 px the two buttons of the dialog stood one over the other.

A check that failed for a reason of its own, and was corrected and run again whole: in two of the ten rounds the transaction of one round was found by the search of another, as one name began with the other.

## The folds

| Closed | Open | Where |
| --- | --- | --- |
| Ver as N categorias | Ver menos | "Mês", "Análise" |
| Ver os N pagadores | Ver menos | "Mês" |
| Ver as N compras | Ver menos | "Futuro" |
| Ver as N recorrências | Ver menos | "Futuro" |
| Ver as N descrições (categorias, pagadores) | Ver menos | "Lançamentos", "Agrupado" |
| Ver as N viagens | Ver menos | "Viagens", "Custos" |
| Ver as N pausadas (Ver a pausada) | Esconder as N pausadas (Esconder a pausada) | "Futuro" |
| Ver os N lançamentos por vir (o lançamento) | Esconder os N lançamentos por vir | "Lançamentos", and choosing there |
| Ver os N lançamentos (o lançamento) | Esconder os N lançamentos | "Conferir antes de mudar" |
| Ver os números em tabela | Esconder os números em tabela | every chart |
| Ver comprados | Esconder comprados | "Compras" |
| Ver concluídos | Esconder concluídos | "Lembretes" |
| Ver quais | Esconder | "Viagens", "Custos" |
| Ignorados (N) | Esconder os ignorados | "Importar fatura" |
| Todas as tarefas (N) | Esconder as outras tarefas | "Tarefas" |
| Por tarefa | Esconder a divisão por tarefa | "Tarefas" |
| Já passaram (N) | Esconder as que já passaram | "Datas" |
| Ainda não fomos N | Esconder onde não fomos | "Onde já estivemos" |
| Versões anteriores | Esconder as versões anteriores | "Novidades" |
| Outra pessoa ou outro dia; Registrar como feita | Fechar | the menu of a chore |
| Copiar de outra viagem | Fechar | the checklist of a trip |
| Guardar um momento | Fechar | "Retrospectiva" |

"Ver encerradas" is a link to another address, whose pair, "Só em aberto", was already there. The singular forms are the same code, and were not opened one by one.

## Deviations

- **"Nova" opens its form in the block**, not in a dialog: that is where the app puts every form that creates.
- **How many months are missing** is `months_counted` less `months_paid`: the functions do not give it. It is the one figure worked out in code, with a test.
- **No day and another way to pay than the card**: the row says only the way to pay, as "no cartão" would be false.
- **Left out when there is nothing to say**: the amount of the head while nothing is paid, the average while there is none, a figure of the dialog without a value. With all of them paused, "Todas estão pausadas.".
- **A variable cost first paid this month has a dash**: it has no complete month to make an average of.
- **The fold reads "Ver as N recorrências"**, as in the acceptance script, not "Ver as N".
- **The large view of a photo has a field, its caption**, so it follows the rule of the forms: a press outside closes it, and it asks only when the caption was changed.
- **Links inside a dialog, "Pausar" and the photo before or after ask too**: each would lose what was typed. "Apagar" keeps only its two presses.
- **A kind with only transactions still to come in the period** has no figure, as the figures stop at today; "Mês a mês" draws it.
- **"Mês a mês" with one series because only one kind has something** does not say what was left.

## Verified, and where

- On the agent's machine: everything above.
- In CI: lint, type check, unit tests and build, green on #552 and #553 before each merge, made by the script that refuses otherwise.
- On production: nothing was opened.

## Not verified

- Anything on production, and with the owner's data.
- That the functions of the hosted project are the ones of the file: the brief says so, and the hosted project was not read.
- A real phone, Safari, Firefox, a screen reader. "Voltar" of a phone was imitated by closing the dialog as the browser does.
- `TalkPanel`, the jar and "Rever o ano" were not changed, and were only opened.

## Hosted database

Nothing applied by this phase's work. The migration `20261223211826` was applied by the owner before it began.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 28,900 (28,200 before this phase).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 39 (16 SQL, 23 TypeScript).
- Files in `supabase/migrations`: 20, one more.
- CI jobs: 1.

## Anything built that the prompt did not ask for

- A press that began inside a dialog and ended outside, as a selection dragged too far, does not leave it.
- With large text on a narrow phone, the name and the foot of every dialog take less room.

## Questions for the coordinator

None.

## Follow-ups for the owner

The acceptance script:

1. "Futuro", "Todo mês": the monthly cost at the top; each row with its amount and whether it was paid this month.
2. Press one: the average, the last amount, in how many months it was paid. "Ver mês a mês" shows the months; back, "Lançar agora" opens the form filled.
3. "Ver as … recorrências": open, it reads "Ver menos".
4. Open a transaction, change its category and click outside: the app asks before discarding. With nothing changed, it just closes.
5. Search something that has only expenses: only "Gasto" is shown.
