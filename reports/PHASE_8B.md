# Phase 8B report

## Header

- Phase: 8B — a Casa that shows who does what, and dates that stand out
- Date: 2026-12-22 (UTC)
- Pull requests: #498 the chores; #499 the dates, the shopping item and the rest of the conversation; and the one that adds this file
- Commit on `main` after the merge of #499: `b905f17d7fadf76afe6c0ad3c8201422510b67ed`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. The database files | done | `supabase/migrations/20261222170947_phase8b_house.sql`: same length (6,349) and md5 as the statement in the hosted project's migration history. `supabase/tests/house_division_test.sql`: 25 assertions. pgTAP: 9 files, 297 assertions, pass |
| 2. Casa, the chores: what is for now, the division, the next seven days, all the others | done | `src/app/lar/chores.tsx` |
| 2. "Quem faz" in the form | done | `src/app/lar/chore-fields.tsx`; a save without the field leaves the owner as it is |
| 2. The words of a turn, on Casa and on Hoje | done | `turnText` in `src/lib/house.ts`, with a test |
| 2. The bar, in HTML and CSS | done | `barParts` in `src/lib/house.ts`, with a test |
| 3. Datas: the next date, "Em seguida", "Mais adiante", "Já passaram" | done | `src/app/lar/dates.tsx`, `DateFeature` in `src/components/block.tsx` |
| 3. "O ano está certo", and the words of an age | done | `ageText` and `saveDate` in `src/lib/house.ts`, with a test; Hoje says the age too |
| 4. An item can be edited | done | `updateItem` in `src/app/lar/actions.ts`, `saveItem` in `src/lib/house.ts` |
| 4. The recurring cost and the purchase in instalments stay as they are | done | A line in `DECISIONS.md` |
| 5. The conversation | done | `src/lib/ai/house-tools.ts`: turns in `house_chores`, the new `house_division`, `who` in `chore_save`, `year_known` in `date_save`, `turning` in the date tools. Three lines more in the prompt |
| The answer to the question of the Phase 8A report | done | The prompt and the result of the tool say "Confirmar" and "Agora não" |
| `CLAUDE.md`, `DECISIONS.md` | done | 78 lines; one line per decision |

## The fault to guard against

Production build (`next build`, `next start`), local Supabase, invented data, a stand-in for the assistant, Chromium. No reload in any row, no error in the console. Run on the code of #499.

Saves (every save and every page request held for 60 to 300 ms, 1440 px):

| Page | Conversation | Saved ten times and seen | A message changes the page | "Desfazer" changes it back | Sent, page changed at once: answer arrived | …and the page reached shows what it saved |
| --- | --- | --- | --- | --- | --- | --- |
| Casa, Compras | closed | 10/10 | yes | yes | 5/5 | 5/5 |
| Casa, Compras | open | 10/10 | yes | yes | 5/5 | 5/5 |
| Casa, Datas | closed | 10/10 | yes | yes | 5/5 | 5/5 |
| Casa, Datas | open | 10/10 | yes | yes | 5/5 | 5/5 |
| Hoje (a note) | closed | 10/10 | yes | yes | 5/5 | 5/5 |
| Hoje (a note) | open | 10/10 | yes | yes | 5/5 | 5/5 |

Chores ticked in "Agora". Each of the ten was checked for four things: it leaves "Agora", it is in "Feitas recentemente", the member's count beside the bar changes, and that chore's turn changes. The width of the bar was measured before the first and after the last.

| Page | Conversation | Ticked: all four | "Desfazer": all four back | The bar |
| --- | --- | --- | --- | --- |
| Casa, Tarefas | closed | 10/10 | 10/10 | the part of who ticked went from 266 to 315 px |
| Casa, Tarefas | open (the other member) | 10/10 | 10/10 | the first member's part went from 182 to 139 px |
| Hoje (chores) | closed | 10/10 | 1/1 | not on this page |
| Hoje (chores) | open | 10/10 | 1/1 | not on this page |

## Deviations

- A row of "Próximos 7 dias" has its date where the others have the Tick, so it is marked as done from its menu ("Registrar como feita").
- "Todas as tarefas" also says whose turn it is.
- "Feitas recentemente" also shows what was recorded today for a day more than fourteen days ago, because it is where that can be undone; the list can then pass twenty rows. Its titles are not struck through.
- The rows of the chores no longer say when each was last done.
- On a computer, the right column of Casa can be more than a screen longer than the left when many chores were done.
- The conversation has no tool that changes an existing chore or date, and none was added: `who` and `year_known` are taken only when one is created. For an existing chore the assistant is told to say that this is chosen in the app.
- A new shopping name that is already on the list is refused in the dialog, which the prompt did not ask.
- "amanhã" is said in place of "em 1 dia", and the next date says its year only when it is more than a year away.

## Verified, and where

- On the agent's machine, on a production build with invented data, by script in Chromium:
  - the two tables above;
  - the division when one member did everything, when nobody did anything, with completions without an author, and with 180 against 1 (no part under 8 px), at 320, 390 and 1280 px;
  - a date today, two on the same day, one tomorrow, only dates that are behind, and none at all, at the same three widths, without sideways scrolling;
  - "O ano está certo": off for an existing date, hidden and saved false for "Uma vez", and the age seen once ticked;
  - an item's quantity changed and cleared, its name changed, and a repeated name refused;
  - the keyboard alone on the three views, with the dialogs opened by Enter and closed by Escape, the focus back on the row;
  - text at 200% on the three views and on Hoje, at the three widths;
  - each new or changed tool, called by the stand-in, with a member's name, an unknown name and no name.
- Lint, type check and unit tests on both parts (60 now, 54 before); pgTAP on a database built from nothing, before #498 (no SQL changed after it).
- Found and fixed on the way: with text at 200% the names under the bar broke in the middle of a word.
- In CI: lint, type check, unit tests and build, green on both pull requests. The two Netlify checks of the old app fail, as they did on the pull requests of Phase 8A: they build `casa/`, which no longer exists.
- On production: signed out, after #499 (commit `b905f17`, deployment successful): `/login` and the manifest 200; `/`, `/lar`, its Datas and Compras, `/pendencias` and `/api/conversa` 307 to `/login`. Nothing was opened signed in, so the new views were not seen there.

## Not verified

- With the real assistant: only what the tools take and return was seen, not whether the model picks them well nor the words of its answers.
- On a real phone, and in any browser but Chromium.
- With a screen reader.
- Signed in on production: nobody signed in.

## Hosted database

Nothing applied. One read was made, of the migration history only (`supabase_migrations.schema_migrations`), to compare the file with what is there; no row of the owner's data was read.

## Weight

- Lines of code at the root, excluding lockfiles, maps and documents: about 21,750 (21,000 before).
- Dependencies in `package.json`: 17 (8 + 9); none added.
- Test files: 14 (9 SQL, 5 TypeScript).
- Files in `supabase/migrations`: 12.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None beyond the deviations above.

## Questions for the coordinator

None. The two failing Netlify checks could be switched off by the owner (below).

## Follow-ups for the owner

- The acceptance script, on the phone and on the computer:
  1. Casa: tick a chore of "Agora". It goes to "Feitas recentemente", under "Hoje", and the bar grows; "Desfazer" puts it back.
  2. "Divisão da casa": choose "12 meses", open "Por tarefa".
  3. "Próximos 7 dias": read whose turn each one is. Edit a chore and choose "Quem faz": the row says "com" and the name.
  4. Datas: the next date is first. Edit one, put the real year, tick "O ano está certo": it says the age.
  5. Compras: edit the quantity of an item.
  6. In the conversation: "de quem é a vez de lavar o banheiro?" and "quem fez mais tarefas este mês?".
- Tick "O ano está certo" on the dates whose year is right: none has it yet, so no age shows until then.
- Disconnect the old Casa site in Netlify from this repository, if its failing checks are a nuisance.
