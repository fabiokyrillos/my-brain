# Phase 63 report

## Header

- Phase: 63 — records, reminders, "Pendências", the account and "Entrar" (loop 3)
- Version: 4.19.0 (média)
- Date: 2026-12-29
- Pull requests: one, with this file in it: "Phase 63: keep in seconds, reminders by day, one button for each thing (4.19.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The migration of the appendix, and its pgTAP tests | done: the file equals the appendix byte for byte; applied to the local database only | `supabase/migrations/20261229201500_phase63_visit_once.sql`, `supabase/tests/visit_once_test.sql` |
| "Guardar" | done | `src/app/registros/new-entry.tsx`, `about-fields.tsx`, `src/components/whose-field.tsx`, `more-details.tsx` |
| "Registros" | done | `src/app/registros/list.tsx`, `page.tsx`, `area-chips.tsx` |
| A record | done | `src/app/registros/record.tsx`, `src/lib/entries.ts` |
| "Lembretes" in four groups, and their words | done, with its tests | `src/lib/reminder-days.ts`, `src/app/lembretes/reminder-lists.tsx` |
| "Novo lembrete" | done | `src/app/lembretes/new-reminder.tsx` |
| "Pendências": one button and "⋯" | done | `src/app/pendencias/page.tsx`, `ways.tsx` |
| "Ferramentas" in "Finanças"; "Conta" | done | `src/app/financas/tools.tsx`, `src/app/mais/page.tsx` |
| "Entrar" | done | `src/app/login/page.tsx`, `login-form.tsx` |
| The two corrections of phase 62: a visit sent again; the words of the jar | done | `recordVisit` in `src/lib/us.ts`, `openJar` in `src/app/nos/actions.ts`, `src/app/nos/jar.tsx` |
| To record | done | `DECISIONS.md`, nine lines; `docs/REDESIGN.md`, items 92 to 97, and section 29, with every page and its phase; `CLAUDE.md`, 79 lines |
| Lint, types, `npm test`, build | clean; 611 of 611 pass | on the agent's machine, and in CI |
| pgTAP | 37 files, 1,929 tests pass | local stack, empty database |

## Where everything of 4.18.0 is now

Every page of the phase was read in both versions, by each member, on a phone and on a computer, with every line, menu and dialog opened (some 400 controls, fields and titles in each), and by a person who is no member. Nothing is without a place. What is not there word for word:

| In 4.18.0 | Now |
| --- | --- |
| "Novo registro", "Salvar" | "Guardar" |
| "Resumo (opcional)" | "Título (opcional)", in "Mais detalhes" |
| "De quem", a list of two | "Só meu" and "Nosso", side by side |
| "Tirar foto", "Anexar arquivo" | "Foto", "Arquivo" |
| How many in each area, on a phone | in the head of each group; on a computer in the areas too |
| The icon of the type and the badge "Nosso" of a record | the word of the type; the mark of "Nosso" at the end of the line |
| "Em aberto", one list | "Atrasados", "Hoje", "Esta semana", "Mais adiante" |
| "Antigos", in "Lembretes" | one line, "2 parados há mais de 15 dias", with "Rever", to "Pendências" |
| The full date of each reminder, with the year | the words of its group; a screen reader hears the whole date |
| "Editar" of a reminder | its title |
| "Ver concluídos", a fold | the same words, in the "⋯", in a dialog with "Reabrir" and "Excluir" |
| "Confirmar" of a suggestion | "Criar"; "Escolher outro dia" when its moment has passed |
| Up to five buttons in "Pendências" | one, and the others in its "⋯", with the same words |
| "Conta e mais", with the name of the person as its title | "Conta", with the name under it, and with whom the house is |
| "Atalhos": "Importar fatura", "Registros completos", "Para arrumar", "Subcategorias" | "Ferramentas" of "Finanças", from its three tabs |
| "Atalhos": "Cidades e dicas", "Mapa de lugares" | gone from there, as the brief asks: tabs of "Nós" |
| "Calendário" | "Calendário no celular" |
| "My Brain 4.18.0 · Novidades" | "Novidades", with the version under it, on a computer too |
| On a computer, "Importar fatura" in sight in "Finanças" | the first of "Ferramentas", beside it |

Gone from the code, as nothing uses it: `WordRow` (`card.tsx`), `ask` of `Chips` (`tabs.tsx`), `AccountHead` (`heads.tsx`), the props of `VersionLink`.

## The household as it is: 3 records with no file, 12 reminders

Made in the checks, with two suggestions and one chore that waits, and each page looked at on a phone and on a computer:

- **"Registros"** is three lines, "Ontem" and "Dezembro", each with its day at the left. No areas, only the search and "Filtrar". Half of the screen is empty, and is left so.
- **A record** whose text is its title says "Nota de 27 de dezembro", and the words are once, on the yellow paper.
- **"Guardar"** is seen whole, with its button, and with room for the keyboard.
- **"Lembretes"**: "Atrasados" (2, and "2 parados há mais de 15 dias"), "Hoje" (1), "Esta semana" (3), "Mais adiante" (3, two of them in the first screen of a phone). Before it was one list of twelve full dates. On a computer the four are in two columns, and all of them are in half of the window.
- **"Pendências"**: five things, five buttons, in one screen of a phone. "Escolher outro dia" is long, and gives the words beside it three lines.
- **"Conta"** is half a screen.

## Checks of this phase

Production build against the local database, invented rows, two invented members and one person who is no member, a fixed "now". 4.18.0 ran beside it where the two are compared. Each was done ten times, all of them once more on the last commit; the one of the log is a run at a time. The app was then broken on purpose, in the checks' own copy, in seven sets of faults; the last column says whether the check noticed. What only says that something is on the screen was not seen failing in each of its texts.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| **Everything that 4.18.0 shows and does in these pages, in the pages of now**, for each member, on a phone and on a computer; for who is none, nothing of the household in the text or in the HTML | nothing without a place; the table above | noticed, by looking as a member |
| **What is sent and what is written, beside 4.18.0**: `createEntry` (six cases), `updateEntry` (four), `createReminder`, `updateReminder` (four): the fields of the form and the row, column by column | equal, 10/10 | noticed: people, area, repeat and notes left out |
| **"Guardar"** with only the text; with everything; "Mais detalhes" closed again says what was filled in, and it is sent | 10/10 | noticed |
| Refused: no text; a wrong day under "Mais detalhes", which opens on that field, and saves nothing | 10/10 | noticed: left closed |
| For something of the house, and of a purchase: the day in sight, with the focus | 10/10 | noticed |
| A photo, ten files of which some fail, offline before it is saved, the answer lost, pressed twice, left in the middle, back and forward | one record each time; 10/10 | noticed: a new id at each press; the loss of a file not said; no question when leaving |
| A line of the list and a record, four kinds of them, seen by the two: its day, its title, its text once, whose it is, what expires; editing | 10/10 | noticed: the text written twice, another weekday, always "Nosso" |
| **The groups of the reminders and their words**, against a second reckoning made only for this: nine days (the week that crosses the year, a Sunday, the end of February, the change of the hour in Lisbon) at 0:00, 10:00 and 23:59, for a member in São Paulo and one in Lisbon | 1,134 of 1,134 | noticed: the Sunday, the 15 days, the year |
| 0, 1, 12 and 300 reminders; "Ver os N" | 10/10 | noticed |
| Done, put off, edited, deleted, each with "Desfazer": the same reminder again, with its id and when it was last sent; the other member deletes it meanwhile | 10/10 | noticed |
| One that repeats goes to its next; it has no "Adiar" | 10/10 | noticed |
| **"Novo lembrete"**: the days offered on each day of the week and the hours at 8:59, 9:00, 17:59 and 23:30; a moment that has passed and an instalment of a card refused; its button, its "Desfazer" | 10/10 | noticed |
| **"Pendências"**: each way out of a chore, an old reminder and a suggestion, with its "Desfazer" where there was one; a suggestion whose moment has passed makes one reminder, with what it had, and no second one; the last thing settled | 10/10 | noticed |
| **"Ferramentas"** from the three tabs, each of the four, and the way back to the tab | 10/10 | noticed |
| "Conta e mais" in no text of any page, and in no file of the app but the old "Novidades" | 10/10 | noticed |
| **"Entrar"**: right, wrong, empty, offline, by the keyboard; what a password manager looks for; the password in no page, address or log; hidden again when it is sent; nothing of another page before it | 10/10 | noticed |
| **A visit whose answer is lost, sent again: one visit**, its place and its dishes once, its photo in it; two forms are two visits | 10/10 | noticed: two visits |
| **The jar with 0, 1 and 40 papers**: nothing of them in the page or what comes with it, nor in a trip; its papers when it is opened; no answer, and again; who is no member gets none | 10/10 | noticed |
| The first screens, 390 x 844 and 1440 x 900, as the brief asks | 10/10 | noticed, by pushing the page down |
| Fifteen sizes, from 320 to 1920 px, touch, a phone on its side, the conversation docked, 200% of text, a title of 200 letters, with and without spaces | nothing goes sideways, nothing is cut in a form | noticed |
| Every control with a name, no two with one in a list; 44 px on a phone; the headings in order | 10/10 | noticed |
| Contrast | 5.31:1 at the least | noticed |
| Reduced motion | nothing moves | noticed |
| What is "Só meu" is told to the other in no page, and in no number | 10/10 | noticed, by looking as the one whose it is |
| "Hoje", "Casa", "Nós", "Finanças" and the four tools beside 4.18.0 | the same words, but for the new names, and the same pixels but for those words | noticed, by one word |

Of the database, of time and of weight, both built the same way, one beside the other. The script and the style are those that the page names, as they travel (brotli); the reads are the same in every page, and two fewer in "Conta":

| Page | First part, ms | Whole, ms | Reads of the database | The page itself, KB | Script and style, KB |
| --- | --- | --- | --- | --- | --- |
| "Entrar" | 6 → 6 | 6 → 6 | 0 → 0 | 22 → 15 | 233.9 → 226.7 |
| "Hoje" | 10 → 10 | 77 → 77 | 18 → 18 | 161 → 163 | 258.5 → 261.0 |
| "Registros" | 11 → 10 | 53 → 56 | 10 → 10 | 248 → 214 | 264.7 → 267.3 |
| "Guardar" | 11 → 9 | 50 → 53 | 10 → 10 | 267 → 232 | 266.0 → 268.9 |
| A record | 10 → 10 | 62 → 64 | 14 → 14 | 283 → 236 | |
| "Lembretes" | 10 → 9 | 28 → 28 | 6 → 6 | 149 → 89 | 253.2 → 249.4 |
| "Pendências" | 9 → 8 | 26 → 27 | 7 → 7 | 99 → 83 | 250.8 → 246.5 |
| "Conta" | 9 → 9 | 48 → 23 | 9 → 7 | 100 → 59 | 248.3 → 234.2 |
| "Finanças" | 12 → 10 | 104 → 104 | 23 → 23 | 313 → 293 | 282.0 → 276.5 |
| "Lançamentos" | 13 → 11 | 99 → 100 | 24 → 24 | 776 → 755 | 306.1 → 300.8 |
| "Análise" | 13 → 10 | 73 → 73 | 15 → 15 | 318 → 295 | |
| "Casa", "Compras" | 10 → 9 | 26 → 26 | 8 → 8 | 116 → 96 | |
| "Retrospectiva" | 9 → 9 | 57 → 57 | 11 → 11 | 173 → 152 | 305.1 → 305.5 |

"Hoje" and "Registros" have some 3 KB more of script. What they open is what grew: the form of a reminder and that of a record have "Mais detalhes" and the two halves now, and a reminder that is deleted can come back. It was not traced file by file.

Three checks of this phase proved nothing at first, and only the faults showed it: that of the log of the password read an empty file, that of what stands before "Entrar" had been broken in the wrong place, and none read the words of a record. They were made again, and then noticed.

What they showed, and was put right:

- **"Entrar" showed the frame of "Hoje" first** ("Carregando hoje"), in 4.18.0 too: the shape of waiting of the first page was that of every page with none of its own. "Hoje" and its frame have a folder of their own now, with the same address.
- **A line of a record went sideways at 200% of text**, when it says when it expires.
- **"Escolher outro dia" did not say of what** to a screen reader.
- **A moment that had passed was judged by a clock that could not be another**, and a test of it proved nothing.

### The checks of the phases before

The groups of phases 38 to 62, each at least once, on this build. All pass but these:

| Phase | What fails | Why |
| --- | --- | --- |
| 58, 60 | The comparisons, word by word, of "Registros", "Lembretes", "Pendências" and "Conta" with an older version; "Adiar" in the line of "Pendências"; a reminder whose hour has gone, in its place in the list | The pages of this phase, compared with 4.18.0 in the table above |
| 39, 41, 45, always | "Editar" of a reminder, looked for in its line; the day of a new reminder typed into a field that is always there | Its title opens it now, and the day is chosen by "Amanhã", "Sábado" and "Outra". The same flows are in the checks of this phase |
| 41, 43, 45, 56 | "Mais ações" and "Importar fatura" in the bars of "Finanças"; "Voltar" of its four pages leading to "Conta e mais" | "Ferramentas" |
| 39 | "Filtrar" of "Registros" is no box in the middle of a computer | It opens under its button, as that of "Lançamentos" does |
| 40 | The way to the account, by its old name | The check was adapted, and passes 10/10 |
| 54 to 57 | "Sent, byte for byte" and "every figure", beside 4.9.0 to 4.12.0 | Those versions are no longer at hand, and 4.18.0 has not the pages that the checks look for in them: **these comparisons say nothing in this phase**. The review of a statement and "Todo mês" were changed in no file of theirs but for the name of the way back |
| 59 | The words of the prompt; "the only new tool is `month_usual`" | The names of places in the prompt; 4.18.0 has that tool already |
| 60 | The words of "Hoje" | The number of the version |
| 39, 40, 41, 45, 47, 54, 57, 58, always | "Registrar visita" with no field to type in; "Quero ir" with nothing; old addresses measured scrolled down; a text of "Compromissos" at 1440 px; the hour of a reminder at 200%; the contrast of a grey, 0 of 4; the words of "Retrospectiva"; "delete: the focus goes to the line that took its place"; "refused: the page stands", "the first screen", "the count says all of them", "told" | The same, with their reasons, in the report of phase 62 or in its run |

Two failed with everything running and pass when run again: a photo of a trip whose row cannot be read, and a visit pressed twice. The checks of the board had been run with its notes folded, which they do not expect; with them open they pass. "Casa" was measured as slower by a check of phase 60, and is not (table above).

## What the pictures showed

Every state that the tools of the audit know, at the two sizes, on the same day and with the same household as `fase-62`: 999 entries, no error of a page, nothing sideways. The names are those of before where the state is the same; new are the ones of "Ferramentas", "Novo lembrete", "Mais detalhes" and the "⋯" of "Pendências", and "Registros completos" is under "Ferramentas" now.

- **"Hoje", "Casa", "Nós", "Finanças" and the conversation are those of `fase-62`, pixel by pixel, but for**: "Conta" in the rail and the number of the version; the button "Ferramentas" and the whole words of "Registros completos" in the bars; the groups of a checklist, which come in one order or another between two pictures of `fase-62` too, as the invented rows are made at the same instant; the hours of messages of the day; and two states of "Hoje", one that was taken with the household as it is late in the evening and one a moment later than before.
- **The phase's own**, each looked at on a phone and on a computer. In the first screen of a phone "Lembretes" shows eight things and their groups where it showed ten full dates cut by the button; "Pendências" is seen whole, with seven things, where it showed three and fourteen buttons.
- **In the panel of a computer "Mais detalhes" was squeezed in half of its width**, beside "Só meu" and "Nosso". It was put right, and every check of this phase was run again.
- One picture came with a font of the machine in the place of that of the app (the dialog of a chore), and was right when it was taken again. It was not seen in any other.
- **"E-mail ou senha incorretos." is said twice**, at the field and in the notice, as in 4.18.0.

## Deviations

- **With 12 records or fewer the search keeps "Filtrar" beside it**; only the areas go. The brief says "only the search", and without "Filtrar" the kind, the person and the days would have had no way to be asked for.
- **"Criar" and "Escolher outro dia" of a suggestion have no "Desfazer"**, and neither has "Descartar": as in 4.18.0. The reminder that was made can be deleted in "Lembretes".
- **A household reminder of the other member can be deleted, and has no "Desfazer"**: only its owner may write it again, by a rule of the database. The line says "Excluído." and nothing more.
- **"Compromissos" keeps "Importar fatura" by itself**, in its "⋯" on a phone: it is a page inside "Finanças", not one of its three tabs.
- **On a computer "Ferramentas" took the place of "Importar fatura"**, which was in sight; the statement is one press further away. "Registros completos até novembro de 2026" is then written whole in "Lançamentos", where it was "Até nov. 2026": there is room for it.
- **"Novo lembrete" opens in a dialog on a computer**, and the editing of one beside the list, as in the other areas.
- **The words of the assistant changed only where they named a place** ("Conta e mais", "Novo registro").
- **"Hoje" was moved to a folder of its own in the code**; see "What they showed". Its address, its words and its reads are the same.
- **"Entrar" empties the e-mail after a wrong password**, as in 4.18.0: nothing was to change in how one signs in.
- **With a visit sent again whose words had changed meanwhile, the first words are kept**, as the function of the database does it.

## Verified, and where

- On the agent's machine: everything above, in Chrome, with fingers sent by the browser.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge. pgTAP is not in CI.
- On production: nothing was opened, called or saved.

## Not verified

- **A real iPhone**: "Foto" and its camera, the keyboard over "Guardar" and "Novo lembrete", the colour of the top of "Entrar", a password manager.
- **A real Android**: there "Foto" and "Câmera" are two controls, as the choice of several photos has no camera there; it was seen only with the name of an Android browser.
- A real screen reader: what it is told was read from the page.
- That the function of the hosted project is the one of the appendix: it was not read.

## Hosted database

Nothing applied, and nothing read. The owner had applied the one migration before the phase.

## Weight

| | 4.18.0 | 4.19.0 |
| --- | --- | --- |
| Lines under `src/` (`.ts`, `.tsx`, `.css`) | 53,802 | 54,876 |
| Dependencies | 18 (9 + 9) | 18 (9 + 9) |
| Test files | 97 (36 SQL, 61 TypeScript) | 99 (37 SQL, 62 TypeScript) |
| Unit tests | 599 | 611 |
| Migrations | 43 | 44 |
| CI jobs | 1 | 1 |

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

1. `fileClass`, `OutLink` and `monthAfter` are used by nothing, and were not in 4.18.0 either. They were left, as they are not of this phase. Should they go?
2. Ten pages keep the content of before (the list is at the end of section 29 of `docs/REDESIGN.md`). Is any of them wanted in a next phase?
3. Should "Criar" of a suggestion have "Desfazer"? It would put the suggestion back, which is a write that the app does not do today.

## Follow-ups for the owner

On a real iPhone:

1. Sign out and in again: the password that the phone keeps must be offered as before.
2. "Registros", "Guardar": a sentence, "Foto" with the camera, "Guardar". The record must open with its photo.
3. "Lembretes", "Novo lembrete": "Sábado", "Outra", 14:30. The button must say the day and the hour, and WhatsApp must send it then.
4. "Finanças", "Ferramentas", each of the four, and back.
