# Phase 52 report

## Header

- Phase: 52 — "Compras do mês" in fewer lines (loop 3)
- Version: 4.8.1 (pequena)
- Date: 2026-12-27
- Pull requests: one, with this file in it: "Phase 52: "Compras do mês" in fewer lines (4.8.1)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Left from phase 51

- Phase 51 was merged as one pull request, #598, commit `0e942463` of `main`. Its three questions are answered by this phase.

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. A comparison is one line, and opens the rest when it is pressed | done | `comparedWords` and `comparedWith` in `src/lib/finance.ts`; `Compared` in `src/app/financas/page.tsx`; `LineFold` in `src/components/fold.tsx` |
| 1. One sentence under the figures | done | `untilTodayWords` in `src/lib/finance.ts` |
| 2. "R$ … ainda vencem este mês" with nothing spent | done | `countingWords` in `src/lib/limits.ts`; `src/app/financas/where.tsx` |
| 3. The focus when the conversation closes, and since when it was lost | done | `giveFocusBack` and `gone` in `src/components/shell.tsx`; `TalkButton` in `src/components/desk-bar.tsx`; since 4.3.0, below |
| To record | done | `DECISIONS.md`, five lines; `docs/REDESIGN.md`, section 11, items 32 to 34, and section 18; `CLAUDE.md`, 79 lines |
| Lint, types, `npm test`, build | done | clean; 490 unit tests, one more |
| pgTAP | done | 1,736 tests on an empty local database, as in phase 51; no SQL in this phase |

## The focus: since when, and why

**Since 4.3.0** (phase 45). Measured with the conversation opened on one page and closed on another with Ctrl + J, twenty times each way:

| | The page is there before the closing | The page arrives after the closing |
| --- | --- | --- |
| 4.2.0 | "Conversa" 20/20 | "Conversa" 20/20 |
| 4.3.0 | "Conversa" 20/20 | nothing 20/20 |
| 4.8.0 | "Conversa" 20/20 | nothing 20/20 |
| 4.8.1 | "Conversa" 20/20 | "Conversa" 20/20 |

Until 4.2.0 the button was in the rail, which outlives a page. Since 4.3.0 each page has its own, in its bar, and so has the shape that a page has while it is on its way. The closing put the focus on the button of that shape; when the page arrived, the shape went away and the focus with it. That is why it came and went: it depended on which of the two came first.

Now a button "Conversa" that goes away with the focus on it hands it to the one of the page that takes its place or, if there is none, to the main content.

## Height of "Compras do mês"

The household of the pictures, today (27 December), both figures compared twice:

| | 4.8.0 | 4.8.1 |
| --- | --- | --- |
| The current month, 390 px | 321 px | 324 px |
| The current month, 1440 px | 290 px | 271 px |
| November and October, 390 px | 233 px | 276 px |
| November and October, 1440 px | 210 px | 227 px |

**On a phone the card is not lower.** It has fewer lines of words, but each comparison is now something to press, and the lines are 32 px apart, where they followed one another as text does. They can be no nearer: under that, the 44 px of one line lie over the words of the next. With other rows the current month goes from 381 or 399 px to 382 at 390 px, from 327 or 343 to 307 at 1440 px, and from 524 to 382 at 320 px; with one comparison and one chip on each figure, from 315 to 332 at 390 px. What stands above the card did not move, and what stands under it moves by the same number.

## Checks of this phase

Production build against the local database, invented rows, two invented members, a fixed "today" (2026-12-26 where no other is said). 4.8.0 was run beside it. "Broken on purpose": the result with the thing broken in the checks' own copy.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| Each comparison in its words, and what it opens, worked out from the check's own read | 52/52 | 0/52 |
| The same comparison, percentage, look and amount as in 4.8.0: current month; a month over | 26/26; 52/52 | 0/26; 2/52 |
| One line at 390 and at 1440 px: current month; a month over | 40/40 each; 25/25 each | 4/40 each; 10/25 each |
| One line at 390, 1024, 1280 and 1440 px with the longest words ("mais de 10 vezes fevereiro de 2026") | 20/20 each | 0/20 each |
| Two lines at most at 320 px, and at 320, 390 and 1440 px with text at 200%, with the same words | 20/20 each | 20/20, and 4/20 at 320 px with text at 200% |
| Spent more, a warning; less, good; received the other way round; the arrow and the word say it without colour | 22/22 each; 44/44 each | 0/22 each; 0/44 each |
| Equal: "igual a novembro", in plain ink | 20/20 | the arrow: 0/30 |
| Pressed with a finger, or with a mouse: opens the amount that 4.8.0 showed, and only that one | 68/68 each | 10/68 each |
| Pressed again: closes. A mouse over it opens nothing | 20/20 each; 20/20 | 0/20 each; not broken |
| Tab reaches each, in their order, with the ring; Enter and Space open; Space and Escape close, and the focus stays | 20/20; 68/68 each | Enter and Space: 34/68 |
| A screen reader has each line as a control, closed or open, by its words, and the amount only once it is open | 40/40 each | 20/40; 10/40 |
| 44 px high on a phone, 32 on a computer | 40/40 | 20/40 |
| "Totais e comparações até hoje, dia 26." exactly when a comparison is made; else "Os totais contam só até hoje." | 26/26 each | 0/26 each |
| A single comparison: one line and one chip on each figure, and its reason | 20/20 each | the words: 0/40 |
| Nothing compared: the card of 4.8.0, word for word, on 26 and on 31 December | 40/40 | not broken |
| `month_to_date` refused: the card of 4.8.0, word for word and pixel by pixel; with the records complete until today, its comparisons | 10/10 each; 10/10 | not broken |
| Its sums a cent apart from those shown (forced): nothing compared | 20/20 | not broken |
| On 31 December, 31 March (of 2027 and of 2028), 1 January and 29 February: the words, the day and the amount | 40/40 each day | 0/40 each day |
| A month over, and one to come: all but the card, word for word that of 4.8.0 | 80/80 | not broken |
| Only something to come: "R$ … ainda vencem este mês", with no "contando" | 84/84 | 0/84 |
| Something spent too: "contando R$ … que ainda vencem este mês" | 84/84 | not broken |
| At 390 × 844 the card begins where it did; with no card of attention, it and its name are on the first screen (it begins at 651 px, the bar at 844) | 10/10; 5/5 | 0/10; 0/5 |
| 320 to 1440 px, text at 100% and 200%, one comparison open: both cards whole, ten states | 10/10 each | not broken |
| Every word of the card at 4.5:1 or more (the lowest: 6.53) | 10/10 | not broken |
| The reads of a page: those of 4.8.0, one by one | 10/10 | not broken |
| The conversation opened on each of the six areas and closed on another with Ctrl + J, with the "x" of the panel, with Escape, with the button "Conversa", and closed after the browser's back: the focus on "Conversa" of the page that is there | 20/20 from each area, each way | with the page arriving after the closing: none; else all |
| Closed on the same page, in the four ways: on "Conversa" | 20/20 each | not broken |
| Where that button is not: on the main content | 20/20 | not broken |
| On a phone, closed with back, with its button and with Escape: the sheet closes, the page stays, the focus on what opened it | 20/20 each | not broken |

What they showed, or had wrong:

- **A fault of this phase, found by the check of the screen reader and put right**: depending on the moment, a line was named "29% a menosque novembro", without the space, as the space began a piece of the text. It is now between the two pieces.
- **At 1,024 and at 1,100 px of width the open panel lies over the button "Conversa"**, in 4.8.0 as now, so a mouse cannot press it there; Ctrl + J, Escape and the "x" close it. That way was checked at 1280, 1366, 1440 and 1920 px. Not touched.
- Amounts of nine figures pass the edge of "Para onde foi" at 320 px with text at 200%, as in the versions before.

### The checks of the phases before

Run whole on this version: flows and their undo, keyboard, sizes, contrast, reduced motion, and what phases 39 to 50 checked. The one of the conversation that phase 51 reported as failing now and then passed. What did not pass at first:

- A chore whose tick the database refuses says so in its row: 4/5 once, then 25/25 in five more runs. What it was, was not seen.
- Amounts of nine figures at 320 px with text at 200%: 2/4, as before.
- Not run: the parts that compare with versions before 4.8.0, as in phase 51, and the checks of phase 51 itself, whose words this phase changed: those of this phase were made from them.

## What the pictures showed

740 pictures were taken, and compared with those of phase 51 and, as those are of 26 December and the days change what a household has, with 4.8.0 taken again on 27 December, the same day as these: none missing, none new, none not taken, no error of a page outside the pictures of a failure, nothing sideways. Phase 51 had two more, "Ver os 2 lançamentos por vir" opened, which 4.8.0 does not give on the 27th either: only one is still to come that day.

- 704 states of the 740 are the same in words, headings, things to press, taps and height. "Resumo" is what differs by this phase: four more things to press where two comparisons of each figure are made, and two where one is; 26 words fewer in the current month; 3 px higher on a phone and 19 px lower on a computer. What stands above the card did not move.
- In a month over with a single comparison the page of a phone is 59 px higher, and one of a computer 31.
- "Novidades" has the new version, and the rail of a computer its number.
- The rest was not made by this phase: the moment of "Para lembrar", the paper out of the jar, times and ids.
- Three pictures were caught at another moment. "Exportar" after a failure has no style in the 4.8.0 set, and is right in this one. A title of "Para arrumar" was taken before its font had come. "Registros" by the area "Saúde" was taken with the mark of waiting still on the filter; pressed again twenty times, it settles 20/20.
- The script of each page is 1 to 2 KB larger. "Resumo" on a phone reads 326 KB against 311, and phase 50 read 325 against the 311 of phases 49 and 51: it goes with two more files asked for in the time of the measure, and not with this version.

Looked at one by one: "Resumo" at both sizes and November on a phone, whole, beside those of phase 51; the pictures that differ with no plain reason; 16 base screens at both sizes, on one sheet. On a phone the card is read down one column, with each amount at the right of its name, where 4.8.0 had two columns of broken lines; on a computer the same, and "De quem veio" comes up by 19 px. The rest was compared by the script, not by eye.

## Deviations

- **The figures are one under the other when something is compared and half the card has no room for a line**: at 390 px a comparison needs some 185 to 230 px and half the card has 153. The name and the value of a figure then share a line, which is where the room comes from. A month that compares nothing is as it was.
- **The lines of a phone are 44 px targets that share their edges**: 32 px from one to the next; on a computer 32 px targets, 24 px apart. With 44 px of its own for each, the card would be 48 px higher.
- **A category with nothing spent that already passes its usual by what is to come** says "Já passou R$ … do costume: R$ … ainda vencem este mês", with a colon in the place of ", contando".
- **"contando" stays on a phone in the line of a limit, also with nothing spent**: "Faltam R$ …, contando R$ … que ainda vencem este mês". What counts there is what is left, not the zero. In the table, where the words stand under the name, they have no "contando".
- **On the last day of a month with a comparison** the sentence is "Totais e comparações até hoje, dia 31."; with none there is no sentence, as in 4.8.0.
- **When `month_to_date` cannot be read and the records are complete until the end of the current month**, the card compares as 4.8.0 did, now in one line, which opens "1 a 26 de novembro: R$ …".
- **Closed on the page where it was opened, the focus goes to what was pressed to open it**, as before, when that is not the button "Conversa" and is still there. The brief asks for the button on any page; sending the focus of a keyboard away from the link that opened it would lose a place that was not lost.
- **The browser's back does not close the conversation of a computer**: it changes the page and the panel stays, as before. It was checked by going back and closing it there. On a phone it closes the sheet, and the focus goes to what opened it.

## Verified, and where

- On the agent's machine: everything above, in Chrome. The days other than today were made by moving the clock of the server and of the local database.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- A real iPhone, and a real screen reader: what one is told was read from the accessibility tree of Chrome.
- Safari and Firefox.

## Hosted database

Nothing applied, and nothing read.

## Weight

- Lines of code under `src/` (TypeScript and CSS): 43,528 (43,437 before).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 77 (33 SQL, 44 TypeScript), unchanged.
- Files in `supabase/migrations`: 39, unchanged.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

1. On a phone the card is as high as it was in the current month, and 43 px higher in a month that is over (above). Is that right, or should the two comparisons of a figure be pressed as one, and open both amounts, so that the lines can be nearer?
2. In a window of about 1,024 to 1,100 px the panel of the conversation lies over the button "Conversa". Should a coming phase put it right?

## Follow-ups for the owner

On the phone, in Finanças, "Resumo", this month:

1. In "Compras do mês", press "… a menos que novembro": the amount of the other month opens under it, and closes when another is pressed.
2. On the computer, open the conversation, go to another page and close it with Ctrl + J: the button "Conversa" has the ring.
