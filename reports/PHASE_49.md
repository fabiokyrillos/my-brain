# Phase 49 report

## Header

- Phase: 49 — what is usual for each category (the fourth of loop 3)
- Version: 4.7.0 (média)
- Date: 2026-12-26
- Pull requests: one, with this file in it: "Phase 49: what is usual for each category (4.7.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Left from phase 48

- Phase 48 was merged as one pull request, #595, commit `7b3411c3` of `main`. Its two questions are answered and recorded, in `DECISIONS.md` and as items 20 and 21 of section 11 of `docs/REDESIGN.md`.

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The migration, byte for byte | done | `20261226185301_phase49_category_usual.sql`: taken by a script from the brief, 8,574 bytes, equal to it in the commit |
| `supabase/tests/category_usual_test.sql` | done | 47 tests, with a "today" of their own |
| `finance_attention_test.sql`: a cost launched for a later day | done | 3 more tests, 63 in all |
| "Para onde foi": tick, word, key, column | done | `src/app/financas/where.tsx`; words and scale in `src/lib/limits.ts`, 4 more tests |
| One more read, beside those that the group waits for | done | `categoryUsual` in `src/app/financas/page.tsx`; refused, the group is that of 4.6.0 |
| "Falta lançar Escola em dezembro" | done | `src/lib/attention.ts`, for the card and the assistant |
| The page no longer moves when the card arrives | done | the page waits for the card and the hero together; shift measured below |
| Decisions and documents | done | `DECISIONS.md`; `docs/REDESIGN.md`, a new section 17; `CLAUDE.md`, 79 lines |
| Lint, types, `npm test`, build, pgTAP | done | clean; 480 unit tests; pgTAP 1,693 tests on an empty local database |

## Checks of this phase

Production build against the local database, invented rows, two invented members. The check asks `category_usual` by itself and compares its amounts as strings. "Broken on purpose": the result with the thing broken in the checks' own copy.

Five states: a mixed household (over, under and equal; over only by what is still to come; a usual of zero; a limit kept and one passed; a usual with nothing in the month; over by a cent); one with two settled months; one with a limit on everything; one with no expense in the settled months; amounts of nine figures. Each in the current month, November 2026, January 2027 and December 2025, at 320, 390, 1024, 1280, 1440 and 1920 px.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| Every tick at the ratio of its usual, on the scale of the group, to a pixel | 105/105 | 69/105 |
| Every bar on the same scale | 141/141 | 87/141 |
| No tick with no usual, with a usual of zero, or on a category with a limit | 84/84 | 66/84 |
| "R$ … acima do costume" in a month that is over: the amount of the database, letter for letter, after its arrow | 78/78 | 0/78 |
| "Já passou R$ … do costume" in the current one, the same | 78/78 | 0/78 |
| No word under, equal, with no usual, with a limit, or in a month to come | 222/222 | 123/222 |
| The key there only when a tick is drawn, and closed | 78/78 | 36/78 |
| The key reached by Tab and opened by the keyboard, with its months | 10/10 each | 10/10; 0/10 |
| Every category of the month, and none that has only a usual | 78/78 | not broken |
| "Costume" between "Do total" and "Do teto" where there is room for five columns, and else away | 39/39 | 39/39: with five columns forced at 1440 px it was the check of what is cut that told it |
| The amount of each in the column, or a dash | 57/57 | not broken |
| The word in one line in the table | 36/36 | 0/36 |
| A screen reader told the usual of each row that has a tick (read from the page) | 210/210 | 105/210 |
| With colour removed, what passed is told by an arrow and its words | 10/10 | 0/10 |
| Words at 4.5:1 or more (the lowest: 6.24) | 210/210 | not broken |
| Icons and ticks at 3:1 or more (the lowest: 4.38, a tick on its bar) | 192/192 | not broken |
| Nothing cut, over another or too small, the key open: 320, 390, 1280 and 1440 px at 100% and 200%, 1024 px | 4/4 each | 0/4 at 1440 px |
| `category_usual` refused: the page of 4.6.0, pixel by pixel | 30/30 | not broken |
| The limits refused: nothing of what is usual, and the page says that they were not read | 10/10 | 0/10 |
| Calls: one of `category_usual` and one of `finance_attention` a page | 10/10 | 0/10 |
| The card comes in the same moment as the hero, or never | 40/40 | 25/40 |
| What is under them does not move, and the shift is zero | 40/40 each | 25/40; 20/40 |
| The card refused: it says so by itself, the hero is whole, a missing statement is still told | 10/10 | 6/10 |
| The account refused: the card still comes | 10/10 | not broken |
| "Falta lançar …" for "Escola" and for "Condomínio", with the line under it as before | 10/10 | 0/10 |
| The same for the assistant | 10/10 | 0/10 |
| A cost launched for a later day of the month is not asked for | 10/10 | not broken |
| Without what is new, "Resumo" word for word as in 4.6.0, but for the sentence of a cost | 10/10 | not broken |
| Eight other pages beside 4.6.0, on a phone and on a computer, pixel by pixel | 16/16 | not broken |

Two are not as plain as the table says. Amounts of nine figures pass the edge of the group at 320 px with text at 200%: they did so in 4.6.0, on the same rows, and only what is new was counted. And in one run of five "Conta e mais" on a computer differed in 677 pixels; why was not seen, and it did not happen again.

"Pixel by pixel" is but for the number of the version, and for two things that 4.6.0 also shows against itself: at most 8 pixels, or a difference of at most 12 levels in 255 (the end of the fade of a card that the mouse has left). The second was let through after the first full run, when it failed a drawing. In two repeated runs one drawing failed because the local database dropped a connection, and the panel said so or fell back, as it should; with the connections of the check kept open it was 30/30 twice. Both versions were built in the same way, and the pages were drawn after the mouse had left them.

### The checks of the phases before

Run whole on this version: flows and their undo, keyboard, sizes, contrast, reduced motion, and what phases 39 to 48 checked. What did not pass at first:

- Three looked for what this phase changed, and were changed with it, then passed: the old sentence of a cost and the name of its link (phase 48, 0/10), and the length of the bars of "Para onde foi" against the largest amount alone (phase 42, 12/60; the check as first changed compared cents with reais and still failed; put right, 60/60 twice).
- Three failed in a full run, and passed by themselves with nothing changed: the focus after the conversation is closed on another page (6/10, then 10/10), the first opening of "Resumo" in 9 s (0/1), a new date lit once (9/10, then 10/10). The machine was short of memory; that this is the reason was not proved.
- One fails now and then in 4.6.0 too, built in the same way: on the way to "Sair", a control is replaced in the instant that the check presses it (3 runs of 4 in 4.6.0, 5 of 7 in 4.7.0). It is left as it is.
- One is older than this phase: "Compromissos" on a phone has 85.4% of its first screen with content, where 3.22.0 had 85.9% (36/37 screens).

The control was made only for the checks of this phase.

### Calls, movement, room

- **Calls to the database** of "Resumo": one more than 4.6.0, on the same rows: 22 and 24 where it had 21 and 23.
- **Movement**, from the moment the panel is there, with the read of the card or that of the account held back 1.5 s: 0 in 40 of 40 loads, with the card and without it. 4.6.0, in 16 loads: from 0.02 to 0.17 when the card came late, up to 0.11 when the account did, and up to 0.03 in a month with no card.
- **The price**: the page now waits for the account and for the card, and until then shows its waiting shape. Before, the rest of the page could come first. When either is slow, all of it is.
- **The table**: five columns at 1280 px (636 px of room); four at 1440 and 1920 px, where it stands beside the chart (386 and 582 px). At 1024 px it was already a list with bars, and still is.

## What the pictures showed

742 pictures were taken and compared with those of phase 48: none missing, none new, no error of a page, nothing sideways.

- "Resumo" differs where it should: the key "costume", the ticks, the words under a category, the bars on their new scale, and what these push down.
- "Novidades" has the new version. The number of the version is on every page of a computer; with the rail left out, 48 of its 371 whole pages differ.
- What else differs is drawn by chance or by the hour: the moment of "Para lembrar", the paper out of the jar, times, ids, the secret address of the calendar, and a ticked chore of Hoje taken before its row had folded.
- The second page of "Lançamentos" on a computer was taken before it had opened: the picture waits 0.9 s after the press. Pressed 60 times on this version it opened 60 times, in up to 3.0 s on this busy machine; 4.6.0, 30 of 30, in up to 2.2 s.

Looked at one by one: "Resumo" in the current month and in a past one, on a phone and on a computer, beside 4.6.0; and, outside the set, at 320, 390 (also at 200%), 1024, 1280, 1440 and 1920 px, with a month to come and the first month. The rest was compared by the script, not by eye.

## Deviations

- **"Faturas do mês" also comes with the page.** On a computer it still showed its waiting shape for a moment and then moved what was under it by 62 px, though its data was already there. It and the hero are now drawn with the page, with no wait of their own.
- **The scale counts what is usual for every category that is shown**, also of those with a limit, as the brief words it. So in some months no bar reaches the end.
- **The column "Costume" has the amount also for a category with a limit**: a dash named "sem costume" would not be true there. When no category has a usual there is no column.
- **With the limits unread nothing of what is usual is said**, as nobody knows which categories are measured by a limit.
- **A usual of zero has no tick but may have the word** ("Já passou R$ 145,90 do costume"), as `over_usual` is above zero.
- **The chip "costume" has no tick over the table**, which has no bars. At 320 px it goes under the name of the group, so that "Tetos" stays where it was.
- **The first line of the changelog says "cada barra sem teto"**, as a category with a limit has no mark.

## Verified, and where

- On the agent's machine: everything above, in Chrome.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- That the functions on the hosted project are the same as the migration: nothing was read from it, nor was `category_usual` timed there.
- The real model was not called: the assistant was given the sentence through a scripted one.
- A real iPhone, and a real screen reader (what it has was read from the page).
- Safari and Firefox.

## Hosted database

Nothing applied, and nothing read. The migration of this phase was already there, applied before it.

## Weight

- Lines of code under `src/` (TypeScript and CSS): 43,241 (43,089 before).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 76 (32 SQL, 44 TypeScript), one more.
- Files in `supabase/migrations`: 38, one more.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None, but for "Faturas do mês" (Deviations).

## Questions for the coordinator

1. In the current month the word counts what is launched for the days to come, and the bar only what was spent until today. So a bar can end before its tick and still say "Já passou R$ 80,49 do costume". Is that what is wanted?
2. What is usual is that of today also in an old month: December 2025 is read against June to November 2026. The key says so, once pressed. Is it enough?

## Follow-ups for the owner

On the phone, in Finanças, "Resumo":

1. "Para onde foi": each bar with no limit has a broken mark, at what you usually spend. Do the marks look right for the categories you know best?
2. Press "costume", beside "Tetos": it must say which months it is made of.
3. Look at a category that says "Já passou R$ … do costume". Is it one you would want to be told of?
4. Open the page a few times: nothing should jump once the panel is there.
5. If a bill of every month is launched for a later day of this month, "Pede atenção" must not ask for it.
