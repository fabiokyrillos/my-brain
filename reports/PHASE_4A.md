# Phase 4A report

## Header

- Phase: 4A — the house
- Date: 2026-12-21
- Pull requests: #459 My Brain v2, Phase 4A: the house; the second one, Phase 4A report: production check and merge commit, adds only this file's update
- Commit on `main` after the merge of #459: `b7d6becaac19f9131272df3ce1d710b95ee426fc`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| Migration file with exactly the appendix SQL | done | `supabase/migrations/20261221153034_phase4a_house.sql`, extracted by script from the prompt and compared byte for byte. Applied to a local stack only. |
| 1. `/lar`, navigation | done | `src/app/lar/`. "Casa" in the navigation, "Casa antiga" in the header. Five items on one line, nothing cut, no horizontal overflow at 390 and 320 px (the labels are one size smaller under 375 px). |
| 1.1 Tarefas | done | Late ones first, interval, state, last time and who. "Feita"; "Outra pessoa ou outro dia" (member and day, no future day); "Registradas hoje" at the top with "Desfazer"; new, edit, delete (the confirm says the history goes too); toggle for the inactive ones. |
| 1.2 Compras | done | Open items oldest first; "Comprado" in one tap; the form says when an item was already listed; "Comprados" collapsed, last 20, "Voltar para a lista" (says so when one with that name is open) and delete. |
| 1.3 Datas | done | Day and month in words, "faltam N dias" / "hoje" / "passou", kind; new, edit, delete. |
| 1. Block on Hoje | done | Chores late or due today and dates within seven days, linked to `/lar`; absent when there is none. |
| 1. Forms show what was saved | done | The edit forms mount again when any saved value changes. Checked: a select saved twice keeps its value; an open form follows "Feita" and "Desfazer". |
| 2. The eight tools, both channels | done | `src/lib/ai/house-tools.ts`. Titles and member names are read from the tables when the prompt is built. Every figure and date in a result is a ready string. |
| 2. Undo | done | Ids in `messages.data` (`completions`, `chores`, `items`, `bought`, `dates`), a chip for each with "Desfazer", and `undo_last`. |
| 2. Lists over ten lines on WhatsApp | done | The tool returns the first ten apart from the rest, with the count and a note to offer it. |
| 3. The morning message | done | `src/app/api/whatsapp/reminders/route.ts`, `morningMessage()` in `src/lib/house.ts`. One message per member, stored in the WhatsApp conversation with `announced_chores`. The n8n contract is unchanged. |
| pgTAP file | done | `supabase/tests/house_test.sql`, 46 checks. `supabase test db`: `Files=3, Tests=93, Result: PASS`. |
| `CLAUDE.md`, `DECISIONS.md` | done | 74 lines; nine decisions added. |

## Deviations

- `/lar` offers "Desfazer" for each chore's latest completion **recorded today**, in one box at the top (the chore itself moves down the list). Older completions, and those copied from the old app, have no undo button.
- Chore titles and date titles are unique, case and accents ignored, on the page and in the conversation: a chore is found by its title, so two with one title could never be told apart.
- A chore or a date about paying a card instalment or bill is refused, since the morning message would become the reminder the product rule forbids.
- An item taken off the list (`shopping_done` with `remove`) can be undone too. The prompt's list of ids did not cover it; its name and quantity are kept in the message.
- "cafe" when "café" is open counts as already listed: `shopping_add` ignores case only, so the code looks for the open item first.
- When `claim_due_reminders` fails, the route now logs it and still tries the house notices; before, it answered at once.
- `Turn` and the small schema helpers moved from `tools.ts` to `turn.ts`, so that `house-tools.ts` can share them.
- `supabase test db` was run with the global CLI (2.106.0) from a copy of `supabase/` with its own name and ports, because another project's local stack held the default ones.

## Verified, and where

- On the agent's machine: isolated local Supabase stack (the six migrations from an empty database), two fictitious members, invented rows, a scripted OpenAI mock, `next build` + `next start`, Chromium at 390 and 320 px.
  - `npm run lint`, `npm run typecheck`, `npm test` (12/12), `npm run build`: exit 0.
  - SQL tests: 93/93, on an empty stack and again on one holding other data.
  - WhatsApp door, 28 messages from two numbers: a chore done today, by the other member yesterday, by the second member; a title that does not exist, a part of a title that fits two, a future day, an unknown member (each refused, nothing saved); items added, already listed, bought, not found, all removed; a date with 142 days left, the same as the SQL function; a chore every 15 days due in 15 days; "Desfazer" after each kind.
  - Reminders route: one message per member with chores and dates; a second call returned nothing; nothing again after a completion was undone; with `claim_house_notices` made to fail, one log line and the due reminder still sent.
  - Pages: 42 browser checks, no page error.
  - Signed out: `/lar` → 307 to `/login`; both WhatsApp routes without the header → 401.
- In CI: on #459 head `6b3bc30`, `app` success (lint, typecheck, `npm test`, build) and `casa` success; squash-merged as `b7d6bec`; the run on `main` succeeded too.
- On production (2026-12-21, 16:00 UTC):
  - Through the Vercel connector: deployment `dpl_6Yn71HaK3WuHQHdb9MjkjtnbX8mY`, target production, commit `b7d6bec`, state `READY`, aliased to `mybrain.maracatutech.com.br`.
  - `/lar` signed out: 307 to `/login`; the login page answers 200, title "Entrar · My Brain".
  - `POST` without `x-brain-secret`: `/api/whatsapp/inbound` → 401, 0 bytes; `/api/whatsapp/reminders` → 401, 0 bytes.
  - Runtime logs, 16:05 UTC: no line at all, so no `claim_house_notices failed`. This log lists only what the code prints, and a call that works prints nothing: it is a good sign, not proof that n8n's call ran and claimed.
  - Nothing was signed in to or saved, and the reminders route was not called with the secret.

## Not verified

- **`service_role` rights on the new tables of the hosted project.** `claim_house_notices` runs with the caller's rights, so the secret key needs `select, update` on `chores` and `important_dates`, and `select` on `members`. The migration grants the tables to `authenticated` only. On the local image `service_role` gets no rights by default and the function fails with "permission denied"; the tests and the local stack grant them. The hosted project must be giving them by default, since the reminders door works there with the same pattern, but nothing was queried to confirm it. The message arriving on the members' phones is the confirmation. See Questions.
- The real model's choices: which tool it picks, how it matches "reguei" to a title, whether it asks when two fit, and "feito" after a morning message with one or several chores. The mock scripts the calls.
- The morning message on a real phone, and real voice notes.
- Browsers other than Chromium.

## Hosted database

Nothing applied. No query of any kind was run on the hosted project. The migration was applied there by the coordinator before this phase.

## Weight

- This phase: `src/` +1,290 / −70; the given migration 322; SQL tests 186; documents about 130. About 1,930 lines in all, about 1,600 without the given migration.
- Dependencies in `package.json`: 15 (7 + 8); none added.
- Test files: 4.
- Files in `supabase/migrations`: 6.
- CI jobs: 2.

## Anything built that the prompt did not ask for

- The undo of an item taken off the list, and the unique titles (see Deviations).

## Questions for the coordinator

- If no morning message arrived after the deploy, please run this on the hosted project; every column should be true. If one is false, the claim fails, one line is logged at each call and only the due reminders go out.

  ```sql
  select has_table_privilege('service_role', 'public.chores', 'select') as chores,
         has_table_privilege('service_role', 'public.chores', 'update') as chores_update,
         has_table_privilege('service_role', 'public.important_dates', 'select') as dates,
         has_table_privilege('service_role', 'public.important_dates', 'update') as dates_update,
         has_table_privilege('service_role', 'public.members', 'select') as members;
  ```

## Follow-ups for the owner

The deploy went live at 13:00 household time, after 08:00, so n8n's first call after it announces everything already late or due: the first "Casa hoje" message is expected on 2026-12-21 at about 13:05, not only the next morning. Those chores are not announced again until their next due date.

Acceptance script:

1. Open "Casa". Expect: the chores with the late ones first, each with its interval, its state and who did it last.
2. Press "Feita" on one. Expect: it moves down with its next date; "Desfazer" puts it back.
3. On WhatsApp, say you did one of the chores ("Reguei as plantas."). Expect: one line saying it was recorded for you, with the next date; the page shows it.
4. From the other member's phone, the same for another chore. Expect: recorded for that member.
5. Say the other member did a chore yesterday. Expect: recorded for that member, dated yesterday.
6. "Desfazer." Expect: the last completion is gone and the chore is back to its earlier date.
7. "Acabou o leite e o café." Expect: both on the list; the page shows them for both members.
8. "O que tem na lista de compras?" Expect: the open items.
9. "Comprei o leite." Expect: it leaves the list and appears under "Comprados".
10. "Bota ovos na lista" when eggs are already there. Expect: it says they were already listed and adds nothing.
11. "O aniversário da minha mãe é 12 de maio." Expect: saved as a yearly date; it shows in "Datas" with the days left.
12. "Quais são as próximas datas?" Expect: the list with the days left, matching the page.
13. "Cria uma tarefa: lavar o carro a cada 15 dias." Expect: the chore exists, due in fifteen days.
14. The next morning after 08:00. Expect: one WhatsApp message to each member with the chores that are due, and nothing repeated the day after for the same chore.
15. From the other member's phone, a question about something only the owner saved as "Só meu". Expect: nothing of it in the answer.
