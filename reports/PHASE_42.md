# Phase 42 report

## Header

- Phase: 42 — charts and bars
- Version: 4.1.0 (média)
- Date: 2026-12-26
- Pull requests: one, with this file in it: "Phase 42: gráficos que dá para ler (4.1.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Left from phase 41

- Phase 41 was merged as one pull request, #588, commit `1d41a0bd` of `main`, and production was built from it in one deployment (its state was read on Vercel; the app in production was not opened).
- Its three questions (launch images; a shorter word for "Guardar um momento"; "Importar fatura" two taps away) are still open.

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| One chart primitive: tested geometry, ratios only | done | `src/lib/chart.ts`, 10 tests in `chart.test.ts` |
| An SVG plot with columns and a line, a labelled scale, a reference line where the data has one, a read-out of the chosen column | done | `src/components/column-chart.tsx`; the only reference that the data has is the other year, in "Análise" |
| Read by touch and drag, by hover and by the arrow keys | done | the same; the table of checks below |
| `ColumnChart` keeps its props and its table | done | two optional props added (`line` of a view, `coming`); each table equal to that of 4.0.0, cell by cell |
| One meter for every bar of progress, 8 px | done | `src/components/meter.tsx`; `bar.tsx` is gone |
| C14: a share is drawn as a share; a limit has a mark, and what passed it is beyond the mark in `danger` | done | `AmountRow` (`whole`), `limitPieces` |
| Charts of Finanças, Casa and the year in numbers moved, with the data they already receive | done | no read and no figure was added; Casa has one drawing, the division of the chores |
| A forecast is hatched and dashed in `forecast`; a month with incomplete records told apart as today | done | `hatched` in `globals.css`; an incomplete month keeps its dashed outline |
| Version, changelog, `CLAUDE.md`, `DECISIONS.md` | done | `CLAUDE.md` keeps 79 lines |
| Lint, types, `npm test`, build, pgTAP | done | clean; 440 unit tests; 1,471 pgTAP tests in 29 files |
| No SQL, no dependency | done | nothing under `supabase/`; `package.json` changed only in its version |

## What each length means now

| Bar | Before | Now |
| --- | --- | --- |
| Categories and payers of "Mês", "Agrupado", categories of "Em números", "Com o quê" of a trip | against the longest line, which was always full | the part of the total of that list, on a track that is the total |
| A limit | full once it was passed, however much | up to the limit, the mark is at the end; past it, the bar is what was spent, the mark is where the limit is, and the rest is red |
| What is still to come in a limit, or of a trip | a lighter fill | hatched, as in the charts |
| "Custos" of all trips | against the dearest, on a track | the same length with no track, as trips are never added up |
| Checklist, states of Brazil, division of the chores | a part of the whole | the same, 8 px high |

## The fault to guard against

Production build against the local database, two invented members, ten rounds with rows of its own each. The lengths were read from the drawing and compared with what the check worked out from its own rows.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| Each column is as long as its amount on the scale at its side, with refunds under zero and months with nothing | 600/600 | 159/480 |
| "Análise": each column, and each point of the line, at the amount of its year; the line breaks where a month is missing | 336/336; 336/336; 30/30 | 107/336; 125/336; not broken |
| Each line of a list is its part of the whole: categories, payers, "Agrupado", "Em números" | 60/60; 30/30; 60/60; 50/50 | 2/60; 1/30; 2/60; 0/50 |
| A category's bar is the percentage that its words say | 60/60 | 9/60 |
| Spent from nothing to 9.7 times the limit: the mark is at the limit; the bar ends in what was reached; what passed is past the mark, in red, and only it | 44/44 each | 22/44; 35/44; 26/44 |
| Trips: one against another; one trip's lines and what is still to come, as parts of its cost | 5/5; 3/3; 1/1 | not run |
| Checklist, states: the bar is the "3 de 8" beside it; the division of the chores is its counts | 14/14; 4/4 | 2/14; not broken |
| 24 months, with the arrow keys: each is reached, and what is said and what is written have the amounts of its rows | 240/240 | 30/240 |
| The plot does not move from a month to the next | 240/240 | not broken |
| Home, End, a page of a year, both ends, the link of the chosen month, the focus ring | 10/10 each | not broken |
| A finger along the plot reads month by month, and the page stays | 220/220; 10/10 | 10/220; not broken |
| A finger that goes down over the plot moves the page and chooses nothing; a tap chooses | 10/10 each | 6/10 each |
| The mouse reads the month under it, gives the chosen one back when it leaves, and a press keeps one | 40/40; 10/10; 10/10 | 0/40; not broken |
| 24 months, "Futuro" and "Análise" at 320, 390, 768 and 1280 px, and at 320 and 390 px with text at 200%: no name of a month over another, the scale apart from the plot, nothing out of the card | 30/30 each | not run |
| A month to come is hatched and dashed, and no other is; an incomplete month is a dashed outline | 24/24; 2/2 | 14/24; not broken |
| The table behind each chart, equal to that of 4.0.0 cell by cell | 32/32 | not run |
| Every mark that means something at 3:1 or more; the text of a chart at 4.5:1 or more | 16/16 (the lowest is 3.30:1); 4/4 | not run |

Always:

| What was done, or seen | Result |
| --- | --- |
| Launch, edit, delete a transaction; tick a chore and undo; import a statement and undo; change several and undo, seen in the database | pass |
| Every address with the keyboard alone, and nine dialogs | pass |
| 320, 390 and 1280 px, and 320 and 390 px with text at 200%; also in an empty household | pass |
| Every text on every address, as drawn, at 4.5:1 or more | pass |
| The checks of phases 39, 40 and 41 | pass; in one run 12 pages of the older build, which one of them compares with, took more than 9 s to open, and passed (37/37) when that part was run alone |

**Found by the checks and corrected:** the dashed edge of a hatched piece took 2 px from the length of the bar beside it, so a bar with something still to come was up to 3 px wrong.

**Found by looking and corrected:** the line that says that the records of a month are incomplete could take one line or two, and the plot moved under the finger.

## The pictures

`fase-42`: the same 369 states at the two sizes (738 pictures), none missing, none not taken; no error of the page outside the failure pictures; nothing scrolls sideways. Compared with `fase-41`, made on the same day.

What changed, all in the drawing:

| Where | What |
| --- | --- |
| The charts ("Mês a mês", "Futuro", "Análise") | up to 12 fewer things to press, as the buttons of the months are one control; 3 to 7 more words, the figures of the scale and of the read-out; pages 22 to 80 px shorter |
| The pages with bars (Finanças, "Em números", the costs of trips, the checklist, Casa) | 4 to 106 px taller, or 8 px shorter in Casa, as every bar is 8 px |
| "Novidades" | the new version |
| Everything else | the same, but for what differs between any two sets: the paper drawn by chance, the id of a new record, the hours of the conversations |

No heading and no figure changed. **Seen**, at both sizes: the four tabs of Finanças with their month, table and limit states, Casa, "Em números", the costs of all trips and of one, the checklist and the states of Brazil. Three states that had been taken a moment too early (a conversation still loading, a row still folding, a list still answering) were made again and are as before.

A first set was thrown away: the tool had taken for the build of the branch the one that had been broken on purpose for the control. It now always builds its own.

**The tools:** the states "um mês" and "outro mês" press the place of the month on the chart, in one tap, where they pressed its button (`lib/captures.mjs`). No state changed its name.

**What a page weighs:** 1 kB more script in the median, 5 at most. The largest paint moved 12 ms in the median on a phone (from 152 ms sooner to 56 ms later) and 2 ms on a computer; the reads are the same on all 38 pages.

## Deviations

- **The buttons of the months became one control.** A chart was up to 24 stops of the keyboard; now it is one, a slider, whose value is the month in the same words as before.
- **The amount over the chosen column is gone**, as it is in the read-out over the plot, in full and for each series.
- **24 months are in one row** at every width; under them only some months have their name.
- **"Futuro" is drawn hatched with no new word**: its title already says that it is what is committed ahead.
- **The segments of "Rever o ano"** stay as they are: they say which paper is being read, and are no amount.
- **A track is a whole; no track, no whole.** The brief asks that a length mean what its label says; the costs of trips side by side have no total by rule, so their bars have no track.

## Verified, and where

- On the agent's machine: everything above, on a production build against a local database, with two invented members.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- A real iPhone: the drag of a real finger, and the edge swipe beginning on a chart.
- A real screen reader. VoiceOver on a phone may not move a slider that is made by hand; there the table behind the chart is the way to every month.

## Hosted database

Nothing applied, and nothing called.

## Weight

- Lines of code under `src/` (TypeScript and CSS): 41,186 (40,918 before).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 71 (29 SQL, 42 TypeScript), one more.
- Files in `supabase/migrations`: 34, unchanged.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

1. A usual month as a reference line in "Mês a mês" and "Futuro" would say whether a month is high. It needs a figure from the database (the median that the forecast has, or another). Is it wanted, and which?
2. A limit over the months cannot be drawn, as a limit has no history. Is one wanted?
3. With shares instead of the longest line at full length, a list of many small categories has short bars. It is what the words say; is it what the owner wants to see?

## Follow-ups for the owner

What to look at on the phone:

1. "Lançamentos", "Mês a mês": put a finger on the columns and slide. The month and its amounts change over the chart, and the page stays.
2. The same with the finger going up or down: the page moves, and the month does not change.
3. Two years in the period: 24 months in one row, and each can still be read.
4. "Tetos do mês" with one that was passed: the mark is where the limit is, and the red is what passed it.
5. "Análise": the line is the other year.
6. "Futuro": what is still to come is hatched.
