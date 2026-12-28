# Phase 59 report

## Header

- Phase: 59 — the conversation (loop 3)
- Version: 4.15.0 (média)
- Date: 2026-12-28
- Pull requests: one, with this file in it: "Phase 59: the conversation knows where you are (4.15.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The sheet of a phone: half, whole, away; no keyboard by itself; the head in one line; a new conversation from the top | done | `src/components/talk-panel.tsx`, `TurnBar` in `src/components/sheet.tsx`, `[data-talk]` in `globals.css` |
| The button of the centre, and "Conversa" of a computer | done | `src/components/dots.tsx`, `buttonName` in `src/lib/talk.ts`, `nav.tsx`, `desk-bar.tsx` |
| "Sobre": the line, "Tirar o assunto", kept with the message, shown beside the time | done | `src/lib/talk-about.ts`, `src/app/api/conversa/sobre/route.ts`, `src/lib/conversation.ts`, `headsOf` in `talk.ts` |
| What the assistant is given, and its rules, in the app only | done | `src/lib/ai/prompt.ts`, `agent.ts` |
| `month_usual`, in both channels | done | `usualGiven` in `src/lib/limits.ts`, `src/lib/ai/tools.ts` |
| The suggestions of each page | done | `talk-about.ts`; the table below |
| The cards, "Editar" and "Desfazer" | done | `src/components/messages.tsx`, `openTransaction` in `src/app/financas/actions.ts` |
| An amount in one piece | done | `wholeAmounts` in `talk.ts` |
| To record | done | `DECISIONS.md`, eight lines; `docs/REDESIGN.md`, items 61 to 66, and section 25; `CLAUDE.md`, 79 lines |
| Lint, types, `npm test`, build | done | clean; 548 unit tests (537 before) |
| pgTAP | done | 1,886 tests in 35 files, on an empty local database; no SQL changed |

## What the assistant is given, and nothing more

Compared as text, the whole of what is sent to the model, in 4.14.0 and here:

| | What differs |
| --- | --- |
| The app, a message with no subject | the list of the rule of money, which names `month_usual`; three new lines of rules (the subject, that it never completes a statement, why a month cost more); one new tool |
| The app, a message with a subject | the same, and one line before the message: `[Na tela: Finanças, Resumo, dezembro de 2026]` |
| WhatsApp | the list of the rule of money; one new line (why a month cost more); one new tool. Nothing of the page |

## Checks of this phase

Production build against the local database, invented rows, two invented members, a fixed "today" (2026-12-28), a scripted model. 4.14.0 ran beside it where the two are compared. Ten times each, or more. **The real model was not called**: that it follows the new rules is for the owner to see, with the list below. The app was then broken on purpose, in the checks' own copy, in twenty-four sets of faults; the last column says whether a check of that row noticed, and what was never seen to fail is told under the table.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| The subject of 47 addresses, against a list written by hand: on the line, in what the model gets, and kept with the message | 470/470 each | noticed |
| **An amount, a payer, the words of a search or the title of a record in a subject** | 470/470 without any | noticed |
| Requests made by hand: another member's private record, an id that does not exist, a text in the place of an id, a trip whose name is an order to the assistant (it goes as a name, with no brackets), a page that does not exist | 180/180 | noticed |
| The subject kept, shown, not said twice, following the page, taken away, back after the panel is closed, the same after a reload | 10/10 each | noticed |
| `month_usual` beside "Resumo", string by string: the current, past and coming months; fewer than three complete months; a category that never had anything; a month that is none; who is no member | all equal: 321 strings, 21 lists | noticed |
| The suggestions of 20 addresses, and each one's tool | 200/200, 260/260 | noticed |
| "Editar" for description, amount, date, method, bank, payer, category, subcategory, an income and an instalment, on a phone and on a computer: only that is changed, the card says it, "Salvo." with "Desfazer", and the undo puts it back | 20/20 each | noticed |
| What the action receives, byte for byte beside "Lançamentos" | 100/100 | noticed |
| Saved three times in a row; deleted meanwhile; changed meanwhile by the other; a link of the dialog; back; the question before leaving | 10/10 or more each | noticed |
| Every kind of card beside 4.14.0: the same words to press and links, and the conversations of before read whole | 20/20, 15/15 | noticed |
| The sheet: half, whole, away, by the finger, its bar and the keyboard; the veil; the draft; back; a press outside; a long answer; the person's own half; an answer not seen | 10/10 each | noticed |
| 320, 360, 390, 430 px, a phone on its side, 200% of text; above the keyboard; reduced motion | 10/10 each | noticed |
| The button's look and name in its states, on a phone, on a computer and with reduced motion | 30/30 each | noticed |
| No amount in two lines: twenty answers, at 320 and 390 px, at 200%, and on a computer | 50/50 | noticed |

What they showed, and was put right:

- **At 320 px and 200% of text an amount was in two lines**, as the bubble had 88% of the width and its own sides: at such sizes it takes all of the width, and thinner sides.
- **At 200% a long title was cut with no "…"**: it has it now.
- **`month_usual` said "nothing is over what is usual" of a month with too few complete months**: it says now that there is nothing to compare with.
- **Faults of the checks, and not of the app**: several conversations of one person at once. One that waits for its answer, or has one not seen, is opened first, as in 4.14.0, so the parts that count those states run one at a time.
- **Once, in some 240 openings, a panel had nothing in it for 30 seconds**, while many checks ran at once. It did not come back in 180 more, and its cause is not known.

Of the 181 kinds of line that these checks have, the twenty-four sets made 165 fail. The other 16 come after a line that had already stopped its part (the draft that stays, minimising, back), are guards of the check itself, are rules of the database, which this phase does not touch (who is no member, the other member's conversation), or compare a month to come, whose strings were broken only in part.

### The checks of the phases before

Phases 39 to 58, on the build of this version. What did not pass at once:

- **The same in 4.14.0**, where each was run again: phase 47, a drawing of its own beside three pictures (0/4); phase 55, a file let go (0/10); phase 41, the pill for a note, which "Hoje" has had beside "Mural" since 4.14.0 (70/80); "Hoje" at 390 px with the text at 200%, a word out of its line in "já passou" (36/37).
- **As in the versions before**: phase 45, 319/320, a text that only a screen reader has; phase 41, 36/37 on what a first screen shows, and 48/54 twice on the bar of "Lançamentos"; phase 58, the first part of "Hoje", 39 ms beside 36 in 4.13.0.
- **Faults of the run**, which passed when run again by themselves: a folder that lacked, a port in use, two checks that share rows, a line that left the page as the check pressed it, and notes behind "Ver os N recados".

## The suggestions, and what each gave

With the invented household, by the tool that the scripted model called:

| Where | Suggestion | Tool | It gave |
| --- | --- | --- | --- |
| "Resumo", this month and a past one | O que passou do costume? | `month_usual` | "Lazer", R$ 900,47, usual R$ 441,26, over by R$ 459,21; four more |
| "Resumo", this month; a past one | Quanto deve sobrar na conta?; Quanto sobrou na conta? | `account_month` | what leaves the account, R$ 22.408,08, and the verdict |
| "Resumo", a past month; "Lançamentos" | Quais foram os maiores gastos? | `finance_list` | five rows, by amount |
| "Resumo", a month to come | Quanto está previsto sair da conta? | `account_month` | R$ 13.231,83, of which R$ 10.613,62 foreseen |
| "Resumo", a month to come | Quais parcelas vencem neste mês? | `account_month` | the statements of the month, with their instalments |
| "Lançamentos" | Quanto gastamos por categoria? | `finance_totals` | each category |
| "Lançamentos", a category | Com o que gastamos em Mercado? | `finance_totals` | the category by what it was spent on |
| "Análise" | Como foi o ano? | `year_review` | the year's totals |
| "Compromissos" | Que assinaturas subiram? | `recurring_changes` | one, from R$ 39,90 to R$ 55,90 |
| "Compromissos" | Quanto ainda falta de parcelas? | `installments` | eleven purchases, each with what is left |
| "Casa" | De quem é a vez?; O que falta comprar? | `house_chores`; `shopping` | 18 chores with their turn; nine items |
| "Datas" | Quais são as próximas datas? | `house_dates` | eleven |
| "Datas", "Registros" | O que vence primeiro? | `expiries` | six, the first one expired nine days ago |
| A trip | O que falta no checklist?; Quanto já gastamos com esta viagem? | `trips`; `trip_costs` | what is open; R$ 8.816,20 in four purchases |
| A city | O que falta fazer aqui? | `tips` | one tip to do |
| "Lugares", a place | Onde a gente gostou mais? | `places` | fourteen, with their average |
| "Retrospectiva" | Sorteia um momento | `moments` | one, drawn |
| "Lembretes" | Quais lembretes estão abertos? | `list_reminders` | fifteen |
| Finanças; Casa | Gastei 40 no almoço, pix; Acabou o leite | `add_transaction`; `shopping_add` | saved, each with its card |

## What the pictures showed

884 pictures, at 390 and 1440 px, with nothing missing of the 825 of phase 58; 59 are of new states: the subject of fifteen pages, the subject taken away, both heights, the keyboard, a phone on its side, 200% of text, the cards, "Editar" and what follows it, and the two states of the button.

- **The title of a conversation, which is pressed to rename it, was 22 px high on a phone**, as the head had become one line. It is 40 px now, down to the foot of the head, so that the bar over it keeps its place. The pictures of the conversation, and its checks, were made again on that code.
- **Nothing scrolls sideways, and no page had an error.** Outside the conversation, what differs from phase 58 is the number of the version, "Novidades", the hour of the run, the links drawn at random and the moments drawn.
- **One picture came out with no style at all** (the list of a trip, on a computer). It did not come back in 120 openings of that page, nor in 120 of 4.14.0; it was taken again.
- **"Análise" on a computer looked slower** in the one measure that the pictures make, 700 ms beside 276. Measured twelve times each, one after the other, it is 704 ms here and 696 in 4.14.0: one amount comes with its block, or 300 ms after it.

## Deviations

- **"Vencimentos" has no page of its own**: it is a block of "Datas" and a form. Its suggestion is in "Datas" and in "Registros".
- **"Lançar" and "Importar fatura" have no subject**: they are forms.
- **A month to come has no "spent" nor "under"** in `month_usual`: only what is already there for it and the usual, as "Resumo".
- **"Salvo." with "Desfazer" is at the foot of the panel**, by the line that the whole app has, and not in the card, whose own "Desfazer" takes the purchase away.
- **The mark of a card is in ink**, not green, which here is of money that comes in.
- **A payer is not shown in an income's card**, which has the words that it had.
- **The head is 52 px, under the 12 px of the sheet's bar.**
- **The line says "Finanças, dezembro de 2026"** where the assistant is given "Finanças, Resumo, dezembro de 2026", as in the brief.
- **A half with less than 7.5rem for what is said opens whole** (a phone on its side, 200% of text), and so does the list of conversations.
- **"Quais parcelas vencem neste mês?" is answered from `account_month`**, which has the month's statements.
- **A category that never had anything has a usual of zero**, as in "Resumo", and so what it had is over it.
- **A subject that is taken away brings the three suggestions of today.**

## Verified, and where

- On the agent's machine: everything above, in Chrome.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge. pgTAP is not in CI.
- On production: nothing was opened, called or saved.

## Not verified

- **What the real model does with the subject, the new rules and the new tool.**
- A real iPhone, its keyboard and a real screen reader: the keyboard was made by a smaller window, and what a reader is told was read from the page.
- Safari and Firefox.
- A message through WhatsApp: what was compared is what the model would be sent.

## Hosted database

Nothing applied, and nothing read.

## Weight

| | 4.14.0 | 4.15.0 |
| --- | --- | --- |
| Lines under `src/` (`.ts`, `.tsx`, `.css`) | 48,027 | 48,772 |
| Dependencies | 18 (9 + 9) | 18 (9 + 9) |
| Test files | 87 (35 SQL, 52 TypeScript) | 88 (35 SQL, 53 TypeScript) |
| Unit tests | 537 | 548 |
| Migrations | 42 | 42 |
| CI jobs | 1 | 1 |

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

1. "Lançar" and "Importar fatura" have no subject, as they are forms. Should they say "Finanças"?

## Follow-ups for the owner

Twelve messages to try, as the real model was not called. Undo, by the card, what is saved.

| # | Be on | Write | What is expected |
| --- | --- | --- | --- |
| 1 | Finanças, "Resumo", a past month | Quanto gastamos? | that month, without asking which |
| 2 | "Lançamentos", with a category in the filter | Quais foram os maiores gastos? | of that category and period |
| 3 | A trip | O que falta no checklist? | the list of that trip |
| 4 | A city | O que falta fazer aqui? | the tips of that city |
| 5 | "Resumo", December | Quanto gastamos em outubro? | October |
| 6 | A trip | Quanto gastamos com mercado este mês? | the month, and nothing of the trip |
| 7 | "Resumo", a past month | Gastei 40 no almoço, pix | launched today, and not in that month |
| 8 | A trip | Gastei 25 na farmácia, débito | launched today, with nothing said of the trip |
| 9 | "Resumo", this month | O que passou do costume? | the categories over, the most first, "acima do costume" |
| 10 | "Resumo", a past month | Por que gastamos mais? | the same, of that month; between two months, both amounts and no difference |
| 11 | Anywhere, after number 7 | Foi 45, não 40 | the same purchase corrected, not a second one |
| 12 | WhatsApp | O que passou do costume este mês? | the same amounts as in number 9 |
