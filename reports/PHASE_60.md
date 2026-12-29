# Phase 60 report

## Header

- Phase: 60 — "Casa" (loop 3)
- Version: 4.16.0 (média)
- Date: 2026-12-29
- Pull requests: one, with this file in it: "Phase 60: "Casa", shorter, and a list written in the page (4.16.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| "Tarefas": "Sua vez", "Com …", "Próximos 7 dias", "Feitas", "Divisão da casa"; two columns on a computer | done | `src/app/lar/chores.tsx`, `chore-lists.tsx`, `src/lib/chores.ts` |
| A chore opened by its title: "Registrar como feita" first, then "Editar", two forms | done | `RegisterDone` in `src/app/lar/chore-form.tsx` |
| "Compras": the field in the page, the quantity, "Comprados hoje", "Comprados antes", "Comprar de novo" | done | `src/app/lar/shopping.tsx`, `src/lib/shopping.ts` |
| "Datas": one list with its filter | done | `src/app/lar/dates.tsx`, `date-form.tsx`, `src/lib/dates.ts` |
| "Desfazer" after an item, a date or a chore is saved, and "Mudou depois disso. Não desfiz." | done | `whileSaying` in `src/lib/house.ts`, `src/app/lar/actions.ts` |
| To record | done | `DECISIONS.md`, nine lines; `docs/REDESIGN.md`, items 67 to 75, and section 26; `CLAUDE.md`, 79 lines |
| Lint, types, `npm test`, build | clean; 567 of 567 | |
| pgTAP | done | 1,886 tests in 35 files, on an empty local database; no SQL changed |

## Where everything of 4.15.0 is now

| In 4.15.0 | Now |
| --- | --- |
| "Agora", one list with whose turn in each line | "Sua vez" and "Com …"; "sem vez definida" where nobody knows |
| "… paradas há mais de 15 dias", "Rever" | the same line, at the end of what is due |
| "Mais opções" of a chore: "Outra pessoa ou outro dia", "Editar", "Excluir" | what its title opens: "Registrar como feita", then "Editar", and the bin at its foot |
| The clock, the circle | the same, in the same line |
| "Próximos 7 dias", every other chore, "Ver inativas" | the same; "Todas as N tarefas" |
| The sentence on "Vez de" and "costuma ser" | in the form of a chore, at "Quem faz" |
| What was done, one line for each; the undo of what was recorded today, for any day | "Feitas", one line for each person and day, with the undo in it |
| "Divisão da casa", 30 days or 12 months, by chore | the same; the period is one link that changes it |
| "Novo item" (the pill, and its sheet) | the field at the top of "Compras" |
| The pencil of an item, its circle | the same |
| "Ver comprados": back to the list, delete | "Comprados hoje" (the circle puts it back) and "Comprados antes" (both controls) |
| The three examples of an empty list | the same, only while there is no "Comprar de novo"; each goes on the list at once |
| The date of the day, in a card | "A próxima data" |
| "Vencimentos", a block of its own; its files and purchase | in the one list, by day, with how many files; the purchase and the whole day are in the record that it opens |
| "Só meu", "Nosso" | "só seu"; nothing is said of what is of both |
| "Em seguida", "Mais adiante" by month, "Ver as que já passaram" | "Próximos 30 dias", "Mais adiante", "Já passaram" |
| The pencil of a date, "Excluir" | what its title opens |
| "O que venceu ou está no prazo de aviso também aparece em Hoje." | taken away: the line in "Hoje" leads here |

Gone from the code, as nothing uses it: `Starters`, `DateFeature`, `Expiries` and its row, and the form of a new item. `AddMany` stays (the checklist of a trip), and `AddRow` (the subcategories).

## Checks of this phase

Production build against the local database, invented rows, two invented members and one person who is no member, a fixed "today" (2026-12-28). 4.15.0 ran beside it where the two are compared. Ten times each. The app was then broken on purpose, in the checks' own copy, in twenty-four sets of faults, and what must be hidden was shown on purpose; the last column says whether the check noticed. Of the 285 kinds of line that the checks have, 248 were seen to fail; the other 37 are mostly further lines of a check that failed before them.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| **Everything that 4.15.0 shows in "Casa", in the page of now**: every chore, item, date and record that expires, and who did how many of each chore, for each member | nothing lost | noticed |
| Who is no member: nothing of the house in the text or the HTML of the three pages, and no filter | 10/10 | noticed, by opening them as a member |
| "Sua vez" beside "Para você" of "Hoje", line by line, for each member, in six states: no turn known, a fixed owner, all of one, none, late by 1, 7, 8, 15 and 16 days | equal | noticed |
| The quantity: 69 cases, 32 split and 37 all a name | unit tests | |
| Ten items at 40 ms a key, with answers of 800 ms: none lost, none twice, the order right, the focus always in the field | 10/10 | noticed |
| No network, and a refusal by the database: the text comes back, or waits in the list, with its reason; tried again, in order | 10/10 | noticed |
| "Desfazer" of an item: new, there already with and without a new quantity, ticked in between, from a chip, pressed twice, offline, changed by the other | 10/10 | noticed |
| Ticked and put back three times: one row. Ticked by both: one row. Put back when its name is there: said, both as they were | 10/10 | noticed in part: that there is one row is a rule of the database, which did not change |
| "Comprar de novo" with 0, 2, 3, 8, 16 and 300 bought; one name with and without its accent; the turn of 12 months, to the minute | 10/10 | noticed |
| "Comprados hoje" at 23:59 and 00:01, and an item ticked at 00:01 in a page opened the day before | 10/10 | noticed |
| "Datas": a day with both kinds, two dates today, the turn of the year, 29 February, the filter by address, back and forward, an old address | 10/10 | noticed |
| **A private record, never seen by the other: not in the list, in a count or in the HTML** | 10/10 | noticed, by making the record of both |
| The panel: next and previous through both blocks; "Registrar" with something typed in "Editar"; the line that leaves while it is open; "Conversa" over it; 1279 and 1280 px | 10/10 | noticed |
| A chore, a date and an item saved and undone, and changed by the other in between: "Mudou depois disso. Não desfiz." | 10/10 | noticed |
| 390 x 844: "Tarefas" 1.89 screens and 1.76 for the other member (1.9 asked); "Datas" 1.65 and 1.44 (1.7); "Compras" with its field and nine items in the first (six) | 10/10 | noticed |
| 1440 x 900: each page without scrolling | 10/10 | noticed |
| Fifteen sizes, with a name of 120 letters, a quantity of 60 and forty items: 320 to 1920 px, touch at 1180, the conversation docked, the panel, 200% of text | nothing goes sideways | noticed |
| Every control with a name, no two buttons with one, 44 px on a phone, a heading for each part, the focus after a line leaves | 10/10 | noticed |
| Reduced motion: nothing moves for more than 150 ms | 10/10 | noticed |
| "Hoje", "Pendências", "Lembretes", "Registros" and "Conta e mais" beside 4.15.0: words, links and picture | equal, but for the address of "Vencimentos" and the number of the version; what failed once is below | noticed |

Of the database and of time, both built the same way, 40 readings each, one after the other:

| | Reads | First part | Page |
| --- | --- | --- | --- |
| "Tarefas" | 12, as before | 33 ms, 34 before | 171 KB, 231 before |
| "Compras" | **8, 7 before** | 26 ms, as before | 120 KB, 147 before |
| "Datas" | 7, as before | 24 ms, 28 before | 105 KB, 178 before |

"Compras" has one read more, side by side with the others: what was bought in twelve months, for "Comprar de novo".

What they showed, and was put right:

- **The second tap of a double tap on a name of "Comprar de novo" put another name on the list**, the one that had taken its place.
- **"Já passaram" said "em -40 dias"** of a date that is over. It was seen by reading the page, and not by a check; it has a unit test now.
- **Who pressed "Desfazer" and went on writing lost the focus of the field**, which went to the line that came back.
- **A tick that failed was said at the foot of the page**, and not in its line, as the rest of the app does.
- **Twelve buttons had the same name for a screen reader**, "Voltar para a lista": each says its item now.
- **"Sua vez" had its count beside its name, and "Com Otávio" at the right**, one under the other. It was seen in the pictures; both are at the right now.
- **Checks that could not fail**: on a phone, the widths and the lengths were compared with a window that grows when something does not fit; the division was looked for by names that other blocks have too; one line in the tint was told by something that is not the tint. They were made again, seen to fail, and passed.

Seen, and left as it was:

- **The tint of what was just saved fades in 600 ms with reduced motion too**, in the whole app, since before this phase. It is a colour and nothing moves, so the check leaves it out.
- **"Para arrumar" could not be counted three times in some 60 openings of "Conta e mais"**, in 4.15.0 and here, while many pages opened at once. The page says so, and the next opening counts.
- **The picture of "Hoje" on a computer differed once in ten**, by 10 bytes in 154,000, with the same words and links; in the runs before it was equal. I did not find why.

### The checks of the phases before

All of phases 39 to 59, on the build of this version. What failed, one by one:

- **They looked for the "Casa" of before**: the button of "Compras" on a phone, its dialog that takes one item after the other, "Lista", a panel where there was a dialog, a ticked item that folds where it was. They were adapted, in phases 39, 40, 41, 42 and 56, and passed. One line was left as it is: phase 41 asks that nothing in the page adds what the button added, and "Compras" now has only that.
- **As in the versions before**: phase 41, 36/37 on what a first screen shows (the same with 4.15.0, run again beside it), 50/56 twice on the bar of "Lançamentos" and 70/80 on a pill; phase 45, 319/320, a text that only a screen reader has; phase 47, the contrast of a grey, 0/4; phase 55, a file let go on the page, 0/10; "sizes", 36/37 at 200% of text; phase 58, the first part of "Hoje" beside 4.13.0, 38 ms and 36. Beside 4.15.0 it is 39 ms and 39, in two runs of 60.
- **Once, and not again**: the focus after a cost is deleted, phase 57, 2/4 with the rows of other parts coming and going; it passed in three runs by itself, in both versions.

## What the pictures showed

936 pictures of every state, in the folder `fase-60` of the audit, beside the 884 of `fase-59`: of the 1,760 image files that both have, 1,509 are the same pixel by pixel. No page goes sideways, and none has an error in its console but where a failure was made on purpose.

- Outside "Casa", the pages are the same. What differs is what a picture has of its moment (an hour, the moment drawn by "Para lembrar", the order of two things saved in the same minute) or the rows that the state before left in the invented household; the version and its news; and the sentence in the dialog of a chore.
- Gone: "Mais opções" of a chore, and its "Outra pessoa ou outro dia". New: 28 states of "Casa", at the two sizes.
- The pictures of "Tarefas" were taken again after its counts were put in line. Those, and three of "Lançamentos" that need a day before the 28th, were taken with the local clock set to the 28th and the 27th.

## Deviations

- **Near dates keep the day of the week** ("em 11 dias · sexta · 9 anos"), as in 4.15.0; far ones say the year first.
- **A date that is over says its year and its kind.**
- **What cannot be saved while others wait stays in the page**, as "ainda não foi salvo", with "Tentar de novo" and "Desistir": the brief gives the text back to the field, which is done only when the field is empty and nothing waits behind it.
- **An item is in the list as soon as it is sent**, and has its controls once it is saved.
- **The second tap of a double tap on a name of "Comprar de novo" does nothing**: it would fall on the name that takes its place.
- **"Todas as N tarefas", "Ver mais dias", "Comprados antes" and "Por tarefa" are the app's own controls**, and not underlined words.
- **"Nova tarefa" and "Nova data" stay in their sheet.**
- **The dialog of a chore opened in "Hoje" and in "Pendências" has the sentence of "Quem faz" too**: it is one form in the whole app. The two pages are as they were.
- **"Tomate na lista (2 kg)"**: the line of an item that was just added says its quantity in parentheses.
- **The subject of the conversation in "Datas" does not say the filter**, which the brief allows and does not ask.

- **The two members' counts stand at the right in "Tarefas"** also on a phone, where a block with a button to create has it beside its name in the rest of the app.

## Verified, and where

- On the agent's machine: everything above, in Chrome.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge. pgTAP is not in CI.
- On production: nothing was opened, called or saved.

## Not verified

- **A real iPhone**: that its keyboard stays open between two items, and that "enviar" of it adds. What was checked is that the focus never leaves the field, which is what keeps it open.
- A real screen reader: what it is told was read from the page.
- Safari and Firefox.

## Hosted database

Nothing applied, and nothing read.

## Weight

| | 4.15.0 | 4.16.0 |
| --- | --- | --- |
| Lines under `src/` (`.ts`, `.tsx`, `.css`) | 48,772 | 49,860 |
| Dependencies | 18 (9 + 9) | 18 (9 + 9) |
| Test files | 88 (35 SQL, 53 TypeScript) | 91 (35 SQL, 56 TypeScript) |
| Unit tests | 548 | 567 |
| Migrations | 42 | 42 |
| CI jobs | 1 | 1 |

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

1. Should the subject of the conversation say the filter of "Datas"?

## Follow-ups for the owner

On a real iPhone, in "Compras":

1. Write five items, one after the other, with "enviar" of the keyboard: it must not close between them.
2. The same with the "+" beside the field.
3. Write "2 kg de tomate", then "3 Corações": the first has its quantity apart, the second is all a name.
4. Tick an item, and press "Desfazer".

And look, for a week, at whether "Comprar de novo" offers what is really bought often: it counts the last twelve months.
