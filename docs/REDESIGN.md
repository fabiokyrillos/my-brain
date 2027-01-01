# My Brain: the redesign, as decided

Written by the coordinator (UX/UI lead) on 2026-12-25, after an audit by seven reviewers of the app at 3.17.1 (pictures of 369 states at two sizes, measures, the code). The owner approved the direction. This file decides; where a report in this folder says something else, this file wins.

## 1. What the owner asked for

Finanças first. A phone app that feels native and has a personality of its own, not a responsive site or a generic dashboard. A desktop designed for its space. What matters first, depth by interaction. The app speaks to the person and helps to read the data. Structural change, not cosmetic. No function, business rule or datum may be lost.

## 2. What the audit found, in short

- The product underneath is careful: honest data rules, undo after every change, accessibility in the code, state in the address, light loading. **Keep all of that.**
- The presentation uses one container (a grey rounded block), one row, one chart, one notice and one scale for everything, on both sizes. Nothing ranks above anything.
- Nothing answers the finger (no pressed state), nothing is fixed at the top, every tap cuts to a generic grey skeleton, sheets cut in and out.
- The desktop is the phone in one or two columns at the phone's scale.
- Non-text contrast fails in three places; warning and danger are one signal.

## 3. Decisions

1. **Visual direction: "Casa acesa"** (section 4). A warm paper ground, white cards that rise from it, one night panel per screen for the key figure, sun yellow as fill only.
2. **The phone target is the app installed on the Home Screen of an iPhone** (standalone, the newest iOS). Safari's bars do not count; the safe areas do; there is no reload and no pull to refresh.
3. **No new dependency.** Charts, sheets, gestures and motion are built here, on the platform and on the components that exist.
4. **Every figure shown comes from the database, or from a tested function of `src/lib` that already exists.** Motion never shows a value that the database did not give: a figure that changes is cross-faded or rolled between the two strings, never counted through the values between.
5. **The line with "Desfazer" keeps no timer.** It gains motion in and out.
6. **Gestures:** a sheet can be dragged; nothing else new. No swipe on a row, no press and hold, no swipe between areas. Every gesture has a visible control that does the same.
7. **Tabs inside an area are a segmented control** (section 5.7), never an underlined row, and they always fit.
8. **The skeleton does not shimmer.**
9. "Registros" and "Lembretes" stay areas. Finanças has three tabs since phase 44 (section 12).
10. Not built: a dark theme, push, a service worker, visual regression inside the repository, haptics.

## 4. Tokens

The token file already forbids any colour outside its list. The names below are roles; map the existing names onto them and remove what is left unused. Ratios were computed and must hold: text 4.5:1 or more, large text and non-text 3:1 or more.

### 4.1 Colour

| Token | Hex | Use |
|---|---|---|
| `paper` | `#fbf7ef` | the page ground |
| `card` | `#ffffff` | raised surfaces, fields |
| `sunken` | `#f3ede1` | wells, inset groups, side information |
| `well` | `#e6ddcc` | tracks of bars and segments, skeleton shapes. It is 1.26:1 on `paper`: the track of a bar that carries a meaning also has a 1 px `control` edge |
| `ink` | `#201a2b` | text, icons |
| `muted` | `#5c546b` | secondary text |
| `line` | `#ddd3c2` | hairlines; decoration only, never the only edge of a control |
| `control` | `#7d7589` | borders of fields and of choices |
| `night` | `#221b36` | the hero panel, the primary button, the selected state, the centre button of the bar |
| `night-raised` | `#352c4f` | a tile or a track inside a night panel |
| `on-night-muted` | `#b9b2cc` | secondary text on night |
| `sun` | `#ffc933` | fill on night; fill under ink. Never text or a lone mark on a light ground |
| `sun-tint` | `#ffe9a8` | "today" |
| `note` | `#fff0b3` | papers: anything a person wrote |
| `positive` / `positive-tint` | `#0b6b4a` / `#ddf3e7` | money in, a good result. Never "done" |
| `warning` / `warning-tint` / `warning-mark` | `#855000` / `#ffebc7` / `#c26a00` | something changed and can be acted on; the mark is for bars and edges only |
| `danger` / `danger-tint` | `#a8123e` / `#fde3e0` | failed, late, delete |
| `forecast` / `forecast-tint` | `#4b3fb3` / `#e9e6fb` | what is foreseen |
| `compare` | `#857f93` | the other period in a chart, drawn as an outline |
| chart series 1 to 6 | `#5b2be0`, `#9a8500`, `#1f4d12`, `#4585e0`, `#7a0a5e`, `#e84a72` | on `card` or `paper`, never on `sunken`; they replace the six map colours |

### 4.2 Meanings: each is a colour, an icon and a shape, never colour alone

| Meaning | Treatment |
|---|---|
| Key figure | white on the screen's one `night` panel, with a label above and one sentence |
| Secondary figure | `ink` on a card |
| Label of a figure | `muted`, the `overline` role, so that it never reads as a heading |
| Comparison | a chip beside the figure: `positive` or `warning` text, an arrow, the word ("a menos", "a mais"); when it cannot be made, ONE muted chip "sem comparação" |
| Forecast | `forecast` text, a 1.5 px dashed edge on `forecast-tint`, hatched in charts, and always the word |
| Warning | `warning` on `warning-tint`, a triangle, a 3 px `warning-mark` bar at the left |
| Danger or error | `danger` on `danger-tint`, an octagon with "!", a full 1.5 px border |
| Success of an action | the night line with a sun tick, with "Desfazer" |
| Note | `note`, the paper shadow, the tilt |
| Side information | `muted` on `sunken`, an "i"; closed only where it was closed before |
| You are here | `night` fill with white text (segments); a `sun` pill under an ink icon (the bar) |
| Count waiting | a night badge with a white digit; no longer yellow |

### 4.3 Type

Bricolage Grotesque for figures and titles, DM Sans for text, as today. Body weight falls to 400. Sizes in `rem`. The clamps that protect large text (`text-[min(…)]`) become a small family of `fit` utilities with the same effect.

| Role | Size / line | Weight | Face |
|---|---|---|---|
| `figure-xl` | 3rem / 3.25rem | 800 | Bricolage, tabular |
| `figure-l` | 2rem / 2.25rem | 800 | Bricolage, tabular |
| `figure-m` | 1.375rem / 1.75rem | 700 | Bricolage, tabular |
| `title-1` | 1.75rem / 2rem | 800 | Bricolage |
| `title-2` | 1.25rem / 1.5rem | 700 | Bricolage |
| `title-3` | 1.0625rem / 1.375rem | 700 | DM Sans |
| `body` | 1rem / 1.5rem | 400 | DM Sans |
| `body-strong` | 1rem / 1.5rem | 600 | DM Sans, tabular for amounts |
| `label` | 0.875rem / 1.25rem | 600 | DM Sans |
| `meta` | 0.8125rem / 1.125rem | 400 | DM Sans |
| `overline` | 0.75rem / 1rem, tracking 0.06em, uppercase | 700 | DM Sans |
| `nav` | 0.75rem / 0.875rem | 600 | DM Sans |

### 4.4 Shape, depth, space, motion

- **Radii:** 6 px (bars, tags), 12 px (fields, tiles), 16 px (cards), 24 px (panels, sheets), 32 px (the hero panel only), full (segments, chips, round buttons).
- **Elevation**, shadows tinted with ink `rgb(32 26 43)`: `e0` flat; `e1` card `0 1px 2px / .06, 0 2px 8px / .06` plus a 1 px `line` border; `e2` raised `0 2px 6px / .08, 0 10px 24px / .10`; `e3` sheet and dialog `0 -4px 12px / .08, 0 -16px 48px / .18` over a night scrim at 50%. A shadow is never the only edge: every raised surface also has a 1 px border.
- **Spacing:** 4 px base. 8 to 12 inside a group, 20 to 24 between groups of one subject, 40 between subjects. Rows 52 px, controls 44 px at least on touch.
- **Motion:** `instant` 80 ms (pressed), `fast` 160 ms (state, tick, chip), `base` 240 ms (expand, segment, card to detail), `slow` 360 ms (sheet in, hero in). Leaving uses the step below entering. Easings: standard `cubic-bezier(0.2, 0, 0, 1)`, enter `cubic-bezier(0.05, 0.7, 0.1, 1)`, exit `cubic-bezier(0.3, 0, 0.8, 0.15)`. No overshoot on money; the tick may overshoot.
- **Reduced motion:** slides and collapses become a 120 ms fade; nothing is removed that carries a state.

## 5. Components

### 5.1 Containers (they replace the one grey block)
- **Panel:** the hero of a screen; night; 24 or 32 px; one per screen at most.
- **Card:** white, `e1`, 16 px. Static, or pressable (lifts to `e2`, has a chevron), or selected (ink border).
- **Group:** no surface at all: a `title-2`, an optional action, rows on the ground. This is what most lists become.
- **Well:** `sunken`, 12 px: a form inside a page, a table, side information.
- **Paper:** as today (note yellow, tilt, paper shadow).
- Each has its waiting (a skeleton in its own shape), empty and failed states.

### 5.2 Figure
One component: label (`overline`), the value as the string the server gave, a size (`xl`, `l`, `m`), a `fit`, an optional comparison chip (better, worse, same, unknown), a forecast variant, an incomplete variant (one muted chip), pressable or not.

### 5.3 Row
One family: plain, with a lead (date, tick, icon tile, picture), with an amount, with a progress, with a trailing action; forecast, late, done, selected. **A pressable row looks pressable** (pressed state, chevron) and a static one does not. In a list whose rows all open the same kind of thing the chevron is not repeated on each: the pressed state says it. The row is the target; a second control inside it keeps 8 px clear.

### 5.4 Chip and badge
Split by job: choice chip (pressable, pill, 44 px), filter chip (with "×"), **status badge** (read only, 6 px corners, 24 px high, never a pill, so it stops looking like a button), count (night with a white digit).

### 5.5 Notice
By meaning: info, warning, danger, forecast; inline, banner or at a field; with at most one action. A notice is for something that changed and can be acted on. A standing state is a quiet badge where it belongs, not a banner.

### 5.6 Buttons
Primary (night, white, a sun icon), secondary (card with a 1.5 px ink border), **tonal** (sunken fill: for the many "Definir", "Mudar", "Selecionar" that are underlined text today), text link (inside a sentence only), destructive (danger; armed by a first press and **staying armed until it is pressed again or left**, with no timer), icon button (44 px, with a ground of its own when it stands alone). All with pressed, hover, focus, busy and disabled states.

### 5.7 Segments
A `well` track with a `night` thumb that slides (`base`). Equal widths, never scrolling sideways, never cut. They keep today's keyboard and focus behaviour.

### 5.8 Sheet
On top of the native `<dialog>` and all its rules of today. `e3`, 24 px top corners, a grabber that drags and a close button that does the same. Two heights: medium (about half: pickers, filters, a quick look) and large (about 92%: anything with a text field); one that holds only buttons, a row's menu or a confirmation with no field, is as high as what it holds, up to the half. It enters in `slow` and leaves in `base`, and follows the finger while dragged. The primary action stands in a foot that stays above the keyboard. With unsaved changes, leaving asks as it does today. From 1024 px the same content is a centred dialog or a panel at the right.

**What opens what:** something with children of its own is a page; input, a choice or a quick look at one thing is a sheet; more of what is already on screen expands in place; more than six fields, files or a review step is a flow of its own. A form never opens inside a list.

### 5.9 Charts
One primitive: geometry in a tested `src/lib/chart.ts` (ratios only, no arithmetic on money), an SVG plot with columns and a line, and one meter for every bar of progress (8 px high, a `well` track with a 1 px `control` edge, which is what reaches 3:1) with a marker for a limit, whole, and another for what is usual, broken. A bar's length means what its label says. A value above a limit is drawn past the marker. Reading by touch and drag on the phone, by hover on the desktop, by the arrow keys; a read-out of the chosen column; the table behind every chart stays.

## 6. The phone shell

- **Bottom bar:** as today (56 px and the safe area), with the conversation in its centre: three dots while an answer is under way, a dot of `sun` on its edge when one came (section 25).
- **Top:** each screen arrives with its large title in the content. Once the title has scrolled away, a fixed bar of 44 px appears with the screen's name, a back icon on deeper screens and one trailing control. The area's segments stick under it. **Never a second sticky row.**
- **The primary action has one place:** a labelled pill docked at the bottom right, 16 px above the bar ("+ Lançar", "+ Tarefa", "+ Item"…). It shrinks to its icon while the page scrolls down and returns when it scrolls up. In a sheet or a flow it is one full-width button in the foot. Secondary actions go to the "⋯" of the top.
- **Installed app:** `appleWebApp` metadata with the status bar style `default`, one theme colour (`paper`), the top padded by the safe area, no tap highlight, no callout and no text selection on the chrome, no overscroll glow on the root; when the app returns to the foreground after more than five minutes it reads its data again, never while a field is being edited.

## 7. Feedback, waiting, empty, failed

- **Done:** the tick fills (`fast`, may overshoot), the title is struck, the row holds 400 ms and collapses (`base`); the night line comes up with "Desfazer".
- **Saved:** the sheet leaves; the changed row's ground flashes `note` and fades in 600 ms; a new row is scrolled to.
- **Could not:** the control returns to its state and one danger line stays beside the thing that failed, with "Tentar de novo".
- **Waiting:** the frame, the title and the tabs do not move and are the page's own. A skeleton has the shape of its page and appears only after 150 ms. A screen seen a moment ago shows what it had and refreshes behind, where the framework allows it without a new dependency. From one of the four areas to another, a wait of more than 200 ms has the scene of the area in the place of the skeleton (section 34).
- **Empty:** one short sentence in the app's voice, one line of what the place is for, and the action itself as a button; controls with nothing to act on are not shown. The empty state of "Registros" is the model.
- **Failed:** the shell never goes. The part that failed shows a card that says what did not come, what is safe, and "Tentar de novo", in the first person ("Não consegui somar dezembro agora. Seus lançamentos estão guardados.").

## 8. The voice

First person, speaking to "vocês". One sentence per summary. Silent about what is normal. It never blames the person and never explains the interface.

## 9. What must survive, whatever changes

1. The honesty rules: a forecast marked, incomplete months told apart, no comparison on incomplete records.
2. The line with "Desfazer" after every change, and "Conferir antes de mudar" before a change of several.
3. The safety of an import: preview before saving, "Parece já lançado", "Esta fatura já foi importada antes", undoing an import.
4. Every chart with its table, every bar with its number in words, every total leading to its transactions, every icon beside a word or with a name.
5. Filters, order, view and period in the address, read by the server.
6. The native `<dialog>` and its rules: focus kept inside and returned, Escape, "Descartar as alterações?"; one focus ring; the skip link; Ctrl + J.
7. Sizes in `rem`, wrapping before shrinking, `min-h` instead of fixed heights, pinch zoom, text that still reaches 200% with the browser's zoom.
8. The ring as the one "done" control; the papers, the jar and "Rever o ano"; the coloured maps with their chips.
9. Tabular figures; ink for what was spent, and for a zero, and green with "+" for what came in.
10. The bar with the conversation in its centre; the sheet that keeps its draft; answers with their sources and their own "Desfazer".
11. The words of the app's `src/lib` that tests compare, unless a phase says which change.

## 10. The pictures of before

The folder of the audit, outside the repository, has 369 states at two sizes with their measures, and the one command that makes them again (about 16 minutes). Each phase makes a folder of its own with it before it is merged; it is how a change that nobody meant is seen. These tools stay outside the repository.

## 11. Decided after loop 1

The coordinator's answers to what the reports of phases 35 to 42 asked. Where a section above said something else, it was corrected.

1. No path of a computer is written in the repository: it says "the folder of the audit, outside the repository".
2. Money in at zero is plain ink, with no "+". Green is for money that came in.
3. Side information that was open stays open: a well of it is closed only where it was closed before.
4. "Mais opções" of an import and of a purchase in instalments stay in place: more of what is on the screen expands there.
5. A sheet that holds only buttons (a menu of a row, a confirmation), with no field, is as high as what it holds, up to the half. The two fixed heights stay for everything else.
6. The words of the empty and the failed states of phase 40 are approved as they are.
7. A page seen a moment ago is kept in the browser for five minutes (`staleTimes`).
8. Launch images of the installed app are not made.
9. The pill "Guardar um momento" shows "Momento"; its name for a screen reader stays "Guardar um momento".
10. On a phone, the sheet "Lançar" has "Importar fatura" in its head, which leads to the page. It stays in the "⋯" and in "Conta e mais".
11. The totals by category over months that are not in a row need a figure of the database, in a later loop. The sentence of "Onde mudou" stays.
12. From phase 42, by the reading that changes the least: no chart gets a line for a usual month until the database gives that figure; a limit has no history, so it is not drawn over the months; a bar of a list stays the part of the whole that its words say, short as it may be.
13. The two years of "Análise" stay in the page: they are what it compares.
14. A tablet with a keyboard keeps the frame of a phone, however wide it is.
15. The menu of a task that opens with its form keeps the half of the screen.
16. A usual month as a line in the charts comes with the months around it, in a later phase. A limit still has no history, and the bars of a list stay shares.
17. In the bar of a computer the badge of the records says less before any action goes to the "⋯": at 1440 px "Selecionar" is in view.
18. The table of the months has no row of total: months that are over and months that are foreseen do not add up to anything.
19. Timed on the hosted project by the coordinator: `month_series` takes about a quarter of a second for the eight months of "Resumo" and four tenths for the twelve of "Compromissos"; `finance_attention` about three tenths in the current month.
20. A cost of every month that is launched for a later day of the month is launched: "Pede atenção" does not ask for it.
21. The sentence of a cost that was not launched fits any name: "Falta lançar Escola em dezembro".
22. When the hero says that money lacks ("falta", "faltou", "deve faltar"), its figure has no sign: the label, the tag "Mês negativo" and the legend "Falta" carry it. A screen reader hears the label and the figure as one.
23. The bar of a category with no limit agrees with its word: in the current month it also has what is launched for the days to come, as the meter of a limit has. The share beside the name stays that of what was spent.
24. A month before the first of those that a usual is made of is not read against it: they all came after it.
25. In the table of "Para onde foi", the column "Do teto" keeps what is short, in two lines at most; what a limit counts of the days to come goes under the name of the category.
26. The two cards side by side in "Resumo" begin at the same line, and each ends where what it holds does.
27. "Compras do mês" says "sem comparação" once, in its head, when neither of its figures is compared and for the same reason.
28. As phase 49 left them: the scale of "Para onde foi" counts what is usual for every category that is shown; the column "Costume" has the amount also for a category with a limit; a usual of zero has a word and no tick.
29. A category with no limit that has something launched for the days to come of the current month says it under its name, "contando R$ … que ainda vencem este mês", as one with a limit does.
30. A category that has only something still to come is in the list of the current month, after those that have something spent: its amount spent as it is, zero, its piece and those words.
31. An amount of "Do teto" is drawn smaller to stay in one line down to 11 px. Under that the cell takes a second line instead.
32. A comparison of "Compras do mês" is one line, in the month under way and in one that is over: the arrow, the way and the other month by its name, "21% a menos que novembro". Pressed, it opens the amount of the other: "Até 26 de novembro: R$ …", or "Novembro: R$ …" (section 18).
33. The word follows the figure: a category with zero spent and something to come says "R$ … ainda vencem este mês"; "contando" is only for one that has something spent.
34. On a computer, closing the conversation puts the focus on the button "Conversa" of the page that is there or, if that button is not, on the main content.
35. In a list whose rows all open the same kind of thing, the chevron is not repeated on each row (section 5.3, corrected).
36. On a phone, "Lançamentos" shows no count of rows of each kind: how many there are in all stands beside the period, and a screen reader hears the rest with each figure.
37. In "Lançamentos" on a phone only the bar and the heading of the day stay while the list passes: not the tabs of the area, nor the chips (section 19).
38. A year in money has one place, "Análise". "Retrospectiva" is of the moments and has a way there (section 20). Item 11 is closed: the categories of months that are not in a row are compared, by `year_analysis`.
39. The first figure of a year is of the whole year until today; a comparison says its months.
40. The length of the page of "Lançamentos" stays as phase 53 left it.
41. A review shows first what needs a decision, and opens the rest at a touch (section 21).
42. A choice is repeated in other lines only when the person says so, and it can be undone.
43. A line does not move under the person's hand: its place in a table is chosen when the table is made.
44. The preview of a statement is read when the file is chosen. "Importar" is still the only thing that saves.
45. A computer edits a transaction beside its list (section 22).
46. The panel and the conversation have one place, one at a time.
47. The list is one stop of Tab.
48. Every head of a table that can be put in order sorts, and there is no other control for it.
49. A computer has one chart of the months ahead, with two views (section 23).
50. A table that is all in memory sorts by its heads as the one of "Lançamentos" does.
51. "Todo mês" opens by day on a computer.
52. The panel is of any list that edits.
53. Every save of a transaction or of a recurring cost can be undone.
54. "Hoje" is of the person who looks, and the other's things are one line (section 24).
55. What has no turn is of both.
56. The tone of being late has three steps, the same in the whole app.
57. To put off is one press, and is undone.
58. A thing that repeats is not put off.
59. Money on "Hoje" is one line, the same strings as "Resumo", and can be hidden on a device.
60. The amount that is hidden is not sent.
61. The conversation says what it is about, and sends nothing about the page that it does not say (section 25).
62. The words of the subject are made by the server.
63. What is on the page completes a question, and never what the person states.
64. A suggestion is something that the assistant can answer.
65. A comparison is with what is usual, and is made by the database.
66. The conversation of a phone opens at half, and calls no keyboard.
67. "Tarefas" has the turns of "Hoje", by the same rule (section 26).
68. The title of a line opens the thing, in "Casa" too.
69. The shopping list is written in the page, and not in a sheet: an exception to the pill (the checklist of a trip is the other, item 83), as its items come one after the other and what is already there has to be seen.
70. The newest item is first.
71. A quantity is taken out of what is typed only with a unit.
72. What was bought today stays in sight.
73. To buy again makes a new row, and the old ones are the memory of it.
74. Dates and what expires are one list, with a filter.
75. What expires still opens its record.
76. "Viagens" is one page (section 27).
77. "Resumo" of a trip changes with the moment.
78. In a trip, what has nothing is not there.
79. A paper in the jar never leaves it, in a trip either.
80. The photo of a trip is that of its first city, and says so (since phase 62, only when it has none of its own: item 85).
81. What stands for a photo has the colour and the outline of its place.
82. One viewer for every large photo.
83. The field of a list is written in the page in the checklist of a trip too, by the same code as "Compras".
84. A photo of the trip itself is for later, if the owner wants it: it needs the database. Made in phase 62.
85. A trip has its own photo, or that of its first city, or the outline of its place, in this order (section 28).
86. Wikimedia is asked for one city at a time, the one on the screen, after a press.
87. "Lugares" is one page, and its map is asked for.
88. A visit is a place, stars and a photo; the rest is optional, and said to be there.
89. The stars go in halves, and never round what is saved.
90. The head with a photo is that of whatever is known by its photo.
91. A paper is only its words on a phone.
92. A form asks what has no answer yet; the rest is in "Mais detalhes", with what it already is (section 29).
93. What is of an area is in that area. "Conta" is only of the account.
94. The reminders have four groups, by when, and each group has its own words for the day.
95. An old reminder is in "Pendências", and only there.
96. In "Pendências" each thing has one button, the likeliest answer, and a "⋯" for the others.
97. The papers of the jar are asked for when it opens.
98. A new transaction asks its questions with their likely answers as buttons, and what custom fills says so beside it until it is touched (section 30).
99. A tip has the head of what is known by its photo.
100. Which card is asked, and never guessed.
101. A trip has an album, and its cover may be one of it (section 31).
102. One page becomes another with one short motion, and none on the way back (section 31).

## 12. Finanças opens with what is left (phase 44)

1. The tabs are "Resumo", "Lançamentos" and "Análise". "Compromissos" (what "Futuro" was) is a page of its own, which "Resumo" leads to.
2. The one panel of "Resumo" says what is left in the account in the month, by `month_verdict` (section 14), and by `account_month` when that cannot be read; of a month to come, what is foreseen to leave it. What was received less what was bought is another figure, "Diferença", and is only in the sheet of the account, which says that it is not that.
3. A statement that is missing is said right under the panel, as a row of "Pede atenção" (section 16), and never only in the sheet; the figure then has the word "parcial" beside its name.
4. "Para onde foi" has each category once: against its limit when it has one, and else against the largest, in `compare` and then hatched for what is still to come, without a track, with a tick at what is usual for it (section 17). It is the one list where a bar is not the part that its percentage says: the brief of the phase asks for it.
5. What asks for attention (section 16), the account over the months and a usual month in the charts (section 15) came when the database gave them.

## 13. The computer has a frame and a scale of its own (phase 45)

1. **A computer** is a window of 1024 px or more with a fine pointer. Everything else, a touch screen of any width too, has the frame and the scale of a phone: so has a computer's browser with its zoom at 200%.
2. **The rail**, 232 px, on night: the areas, with the one in use on `sun`; under it its pages, 32 px each, the one in use white and bold; at the foot "Pendências", "Conta e mais" and the version. The tabs of an area are not on the page there.
3. **The bar**, 56 px, always in view, on `paper`, with a line under it once the page has scrolled: the way back and the area, the name, the period with the badge of the records, the actions, the bell and "Conversa". It is never in two rows: the badge says less, and then what does not fit goes to its "⋯".
4. **The compact scale** is only other values of the tokens of section 4: a row of a table 36 px, of a list in two lines 44, a control 32, the main action and a field 36, an icon in a row 28; body 14 / 20, label 13 / 18, meta 12 / 16, `title-2` 16 / 20; radii 12, 8 and 6. The figure of a hero stays large. No target is under 24 px.
5. **The page** is fluid up to 1600 px, with 24 px at its sides, and never under 640 px: where the conversation would make it so, it lies over the page.
6. The pane of details at the right and the first shortcuts came with phase 56, in "Lançamentos" (section 22). Not there yet: the search and command palette, a rail that folds, widths that are dragged, a menu of the member, a third column.

## 14. The verdict of the month (phase 46)

1. **The label** says how sure the figure is: "Sobrou" or "Faltou" of a month that is over, "Deve sobrar" or "Deve faltar" while something is still expected in or out, "Sobra" or "Falta" once nothing is. The figure is `left` of `month_verdict`, which counts the income still to come; when it lacks, the figure has no sign.
2. **The tag**, at the end of the label's line, or under it where there is no room: "Mês folgado" and "Mês justo" on `sun`, "Mês negativo" on white, in `danger`, with the octagon. None without a verdict: a statement is missing ("parcial"), there is no usual month, nothing comes in, or the month is to come.
3. **The bar** has for track the larger of what comes in and of what leaves. On it, in this order: what left (white), what falls due (hatched), what is foreseen (a dashed outline), what is left (`sun`). When more leaves than comes in, a mark is where the income ends, and what is past it is `danger`, with a line of white or a light ground, as `danger` alone does not reach 3:1 on `night`. It is the one meter, 8 px high, hidden from a screen reader.
4. **The legend** is what is read: each part above zero with its figure in full, one under the other on a phone, in one row where there is room.
5. **Under it**, of the current month only and in quiet type, what is left by what is already certain, when that is another figure. The usual income and the months it is made of are the last line of the sheet.
6. A month to come has no verdict and no bar: what is foreseen to leave is a floor. It says what a usual income would leave, as a forecast.

## 15. The months around (phase 47)

1. **The card "O que sai da conta"** of "Resumo" is the one chart of that page: eight months, two before the one that is shown. It stands after "Compras do mês" on a phone; on a computer, under the hero, beside "Para onde foi" where the two have 48rem, and over it where they have not. The way to "Compromissos" is its last line, also when the chart could not be read.
2. **A column** is what leaves the account in a month, in pieces from the line of zero: what left (full, `night`), what falls due (`night` stripes, a whole edge), what is foreseen (the stripes of a forecast, which lean the other way, and a dashed edge). They are told apart with no colour.
3. **The usual income** is a dashed line in `positive`, named at the end where no column passes it, else over the plot. With no usual month there is none.
4. **The read-out** is over the plot: the month, "Previsto" when some of it is, the figure, its parts above zero, and, of another month, "Abrir janeiro". Every month keeps the room of the one that says the most, so the plot stands still under a finger. It has no legend of its own.
5. **The month that the page shows** has a short mark under its name, apart from the bar of the chosen column, and keeps its name where others lose theirs.
6. **"Compromissos"** opens with the same chart, of twelve months from the next one. The chart of the instalments is the head of "Compras parceladas".

## 16. What asks for attention (phase 48)

1. **The card "Pede atenção"** of "Resumo" is there only when something asks for it: right under the panel on a phone, at the top of the right column on a computer. A month with nothing to say has no card and no word of it, and so has one with only transactions to put in order. What asks, and in which order, is said by `finance_attention` alone; the page has no threshold of its own.
2. **The head**: the triangle of a warning, the name, and how many rows it has, in a badge of `night`. What to put in order in the transactions is not counted.
3. **A row** is one sentence that leads to where the thing is solved, after an icon in `warning` that says its kind. Nothing in it is `danger`: the octagon stays for a failure and for what is late. A cost of every month that was not launched also has "Lançar", which opens the form with its name, category and way of paying, and the amount to be said.
4. **More than five rows**: the first five, and the others behind "Ver mais 3". The last one of all, in quiet type and with no icon, is what to put in order.
5. **It comes with the panel**, in the one wait of the page, as no place can be kept for what is often nothing: nothing moves when it comes. When it cannot be read it fails alone and says so in one quiet line, and a missing statement has its notice of before in its place.
6. Nothing left the place where it was: the mark of a passed limit in "Para onde foi", the notice of a price in "Compromissos", "Para arrumar" in "Conta e mais". The assistant is given the same sentences.

## 17. What is usual for each category (phase 49)

1. **What is usual** is the median of a category in the last six settled months, by `category_usual` alone. It is of today, whatever the month that is shown; a month before the first of those six has nothing of it. The page only reads the sign of `over_usual`.
2. **The tick**: a category with no limit has one on its bar, at what is usual for it, broken where the mark of a limit is whole. In the current month the bar goes on, hatched, with what is launched for the days to come, which the word counts too. Bars and ticks are on one scale: the largest of what the categories shown have and of what is usual for them. One with a limit is measured by it, and has no tick.
3. **The word**, only when a category with no limit is over: "R$ … acima do costume" of a month that is over, "Já passou R$ … do costume" of the current one, in `warning`, after the arrow up. Of what is normal, and of a month to come, nothing is said.
4. **The key** is one chip in the head of the group, there only when a tick is drawn: the tick and "costume". Pressed, it says which months it is made of.
5. **On a computer** the table has the column "Costume" from 38rem on; with less room it leaves, and the word stays, in one line that goes on under the amount. What is counted of the days to come, with a limit or with none, stands there in the same way, after the word of the usual when there is one. The column "Do teto" has two lines, and more only where an amount would be under 11 px.
6. When it cannot be read the group is as it was before, and nothing says so.

## 18. The month under way, compared (phase 51)

1. **"Compras do mês"** compares what was spent and what was received until today with the same days of the month before and of a year before, by `month_to_date`. The form is that of a month that is over, one line since phase 52: the arrow, the words of the percentage and the other month, "que novembro"; the year is said only when it is another one. Pressed, a line opens what it is compared with, "Até 26 de novembro: R$ …", and one is open at a time. The figures are side by side only where each has the room of the longest line.
2. **The looks**: less spent and more received in `positive`, the contrary in `warning`, no difference in plain ink. The arrow and the words say it without the colour.
3. **A shorter month** is counted to its last day, and what the line opens says which: "Até 28 de fevereiro: R$ …".
4. **What is not whole inside the records** is not compared, and the chip "sem comparação" says why: beside each figure, or once in the head when neither is compared.
5. **Under the figures**, one sentence: "Totais e comparações até hoje, dia 26." when a comparison is made, "Os totais contam só até hoje." when none is.

## 19. "Lançamentos" on a phone (phase 53)

1. **The top** has one row for each thing: the search with the filters, the period with how many there are, the two figures, the three views (36 px, with 44 for a finger). The words of the search are inside its field. The chips of the filters stand under the period.
2. **The list is by day** while its order is one of dates. The heading of a day stands on the ground of the page, with all that was spent in it and, with "+" and in `positive`, all that was received, by `finance_days`; a day cut between two pages says its whole total on both. When that cannot be read a day has only its name.
3. **A row** has the name in one line, which wraps with large text, a quiet line with no date, the instalment as a badge and the amount. By amount there are no days, and the date comes first in the quiet line.
4. **The order** is the first group of the filters, and a chip when it is not "Mais recentes". It is no filter: it is not counted, and "Limpar filtros" leaves it.
5. **The badge of the records** is in the head of the sheet of the period.
6. **While it scrolls**, the bar says "Lançamentos · dezembro" and has the search and the filters; the heading of the day stays under it until the next takes its place.
7. **What is to come** is one row in the look of a forecast at the head of the list, and opens by day too.
8. A computer has none of this: section 22 says what it has.

## 20. "Análise", the year in one place (phase 54)

1. **The two years** are the first line of a phone and in the bar of a computer.
2. **The hero** is one panel on night: "Sobrou" or "Faltou em 2026", with "até hoje" while the year is under way, and the figure with no sign; what came in and what went out, each the way to its list; and one sentence, "R$ … a mais que em 2025, de janeiro a novembro.", which says its months. What is left out and why is under the panel, closed.
3. **"Mês a mês"** has three kinds, "Gasto", "Recebido" and "Sobra". This year is columns; the other a whole line with a point in each month, broken where a month has nothing; what is usual a dashed line. The month under way is striped, and one to come has no column. The three are told apart without colour. The month that is chosen says both years, the usual and the difference, or why there is none; its room is that of the month that says the most. The table is one press away and ends with the months that are compared.
4. **"Para onde foi"** has two segments: "No ano", the five largest and the others by a press; "Contra 2025", the categories of the months that are compared, from the largest rise to the largest fall. **"O que vocês compraram"** has two: "Mais vezes" and "Maiores compras". A segment is in the address and waits for nothing.
5. **Then** "De quem veio", "As viagens", "Os extremos" and, last, "Se seguir no costume", in the look of a forecast.
6. **A computer** has the hero and the forecast at the left of the months, and under them three columns, or two where there is no room.
7. **Each block fails alone**; the hero and the months, which are one read, say it once.

## 21. "Importar fatura", the review of a statement (phase 55)

1. **The start** is one dashed area with one button, "Escolher arquivo", which reads the file at once; on a computer a file may be let go on it (`Surface`, `drop`). Under it, "Faturas importadas", by the month in which they are due; what is said of one only now and then (when, by whom, which file, "Desfazer importação") is behind its "⋯", in place.
2. **The invoice** is one card: what it is, its days, the total as the large figure, and "Vão entrar" beside "Ficam de fora", which follow each tick. "ver por quê" opens the reasons. "Trocar arquivo" and "ver por quê" are underlined words, by the drawing.
3. **A phone** has, in this order: "Falta a categoria de N linhas", the only part on the ground of a warning, whose lines have a button; "Prontas para entrar", a row for each purchase, with the tick and the row as two controls; "Parece já lançado"; and two closed parts (`GroupFold`), of which that of the earlier instalments is open when one of its purchases is not in the records.
4. **The sheet of a line** changes nothing before "Pronto". It has "Usar também nas outras N linhas desta loja" only when others of the shop would change, ticked from the start only when none of them has a category.
5. **A computer** has a table, whose categories and subcategories are native lists in the row, and beside it, always in view, the invoice and "Importar N linhas". The lines without a category are first, marked by colour and by the word "Escolha", and stay there when they have one.
6. **What is missing is said beside "Importar"**, and pressing it goes to the first such line, wherever it is.

## 22. "Lançamentos" on a computer (phase 56)

1. **The top** is a row with the search, "Filtrar" and the three views; the chips, only when there are any; and one line with the totals, at whose end stands what opens those to come. "Filtrar" opens the filters under itself, over the page and with nothing dimmed. A screen reader has the whole name of each figure.
2. **The table** has five columns, "Data", "Descrição", "Categoria", "Forma" and "Valor", and every row is one line of 36 px. The instalment and who paid stand after the description, in quiet type; "Forma" says the bank. What does not fit is cut, the description first, and is whole for a screen reader.
3. **The heads** stay in view under the bar, and each one sorts: A to Z first, then Z to A.
4. **The panel** opens from a window of 1280 px on, in the place and with the width of the conversation. Nothing is dimmed and the list goes on answering. "Salvar" leaves it open; the open row stands on `card` with an edge of `sun`. Under 1280 px, and from another page, the dialog stays.
5. **What was changed and not saved is asked about** before another row, another order, filter, view or month, "Conversa" or a way out. A row that a save takes off the list closes the panel, which says so, and the focus goes to the row in its place.
6. **The keys**: "/" for the search, ↑ and ↓, Home and End in the list, Enter to open, Space to choose in the selection, Esc to close. None acts while a field has the focus. The `title` of a control says its key.
7. **With text at 200%** a computer has no room for five columns: it has the rows of a phone, which open the panel's dialog.
8. **The conversation over the page**, from 1024 to 1279 px, begins under the bar.

## 23. "Compromissos" on a computer (phase 57)

Only where there is a mouse, a window of 1024 px and room for a table (38rem of page); a phone, a touch screen and very large text keep the page as it was.

1. **One card for the months ahead.** "Próximos 12 meses", with "Tudo o que sai" and "Só parcelas" as `SegmentPanels`: both are on the page, so a press asks nothing, and the month that was chosen is the same in the two (`SameMonth`). The chart is 150 px high at the left; at the right, after a rule, the month, its amount, its parts one under the other, the way to it and the way to the table, which opens under the two (`beside` of `ColumnChart`).
2. **Two tables.** Side by side from 70rem of page (`paired:`), else the purchases first, and only then with heads that stay in view. A line is 36 px. What a table adds up to is beside its name, and one line under it says of what (`figure` and `under` of `Block`).
3. **Every head sorts, in place.** The address says it (`ordem`, `ordem-mes`), and the server is not asked. "1 mudou de preço" is a press that puts those first, and a second one puts the days back.
4. **A recurring cost opens beside its table**, by the same `usePaneList` and `EditPane` as a transaction. The columns change when it comes and when it goes, and the pressed line stays where it was. A new one opens in the same place, empty.
5. **Nothing reminds of paying**: the column of the month says what was found, "pago" or "ainda não", and a missing month in its own words.

## 24. "Hoje" (phase 58)

Of the page before phase 69: what Hoje is now is in section 37.

1. **The order says whose day it is.** On a phone: the head; the news, when there is some; the line of money; "Para você"; the trip; "Mural"; "Próximos dias"; "Vencimentos"; "Registros" and the way back to the conversation. A computer with 60rem of page (`trio:`) has the head, the money and the trip side by side, and three columns under them; with less, two. It is one grid (`TodayGrid`), written in the order of a phone and read by rows. A part with nothing in it is not there, but for "Para você" and "Mural".
2. **"Para você"** is one list: what is late first, the longest first; then by the hour; then the chores; then the dates (`src/lib/today.ts`). What is with the other person is a `PersonFold` under it, closed, with the same lines.
3. **A line has three controls**: the circle ticks it, the title opens its dialog, the clock puts it off.
4. **How late it is has one tone** (`Lateness`, over `src/lib/late.ts`): quiet, `warning` up to seven days, `danger` from the eighth. No triangle: the words say how many days.
5. **To put off** (`PutOff`): a sheet as high as its choices on a phone, a panel of 19rem under the clock on a computer. "Amanhã", "Daqui a 3 dias", "Semana que vem", each with its day, and any other day in a field that opens in place. A press does it.
6. **The money is one card** that leads to "Resumo", with its words and its figure, and an eye beside it. Hidden, the figure is not in what the server sends. It never names a bill or a day to pay.
7. **The trip** is the one large yellow of the page (`sun`), from 30 days before it begins until its last day. All its text is in ink.

## 25. The conversation (phase 59)

1. **On a phone it opens at half**, by the two heights of any sheet, under a veil of 30%, so that the page is still seen. Dragged or by its bar it goes from one height to the other, or away. No keyboard comes by itself: a press on the field, or on a suggestion, makes it whole and brings it. It opens whole at an answer not seen, with more than fits in the half, for the list of conversations, and where the half has less than 7.5rem for what is said (a phone on its side, text at 200%). An answer that does not fit makes it whole, unless the person put it at half.
2. **The head is one line of 52 px**, under the bar that drags: the list, the title, how many messages, a new one, to minimise. The count goes before the title is cut. The day stands over the first message.
3. **"Sobre"** is one line over the field: "Sobre: **Finanças, dezembro de 2026**", with an "x" that takes it away until the panel is closed. It follows the page. It is shown again beside the time of a message, only where it changed.
4. **A new conversation begins at the top**, with one question at `title-3` and the suggestions of the page: at most three, the last one, where it makes sense, of something to keep. A press writes it, and sends nothing.
5. **What the assistant did is a card** (`raised`): a mark in ink, what it is, what is said of it in small type, the amount at the right in one piece, and its buttons side by side. A purchase and an income have "Editar" and "Desfazer"; the others, what they had. What was undone is one quiet line, and no card.
6. **"Editar" opens the dialog of a transaction over the conversation**, which stays as it was, with its draft.
7. **The button that opens it** has three states, in its look and in its name: at rest; three dots while an answer is under way, still under reduced motion; a dot of `sun` on its edge for an answer not seen. The button "Conversa" of a computer has the same.
8. **No amount is broken in two lines**, at 320 px and with text at 200% too: the bubble of an answer takes then all of the width.

## 26. "Casa" (phase 60)

1. **"Tarefas" says whose turn it is by where a line stands**: "Sua vez", then "Com Otávio", both open, the latest first. A line has its tick, its name and how late it is; "sem vez definida" only where nobody's turn is known. What stands still for more than 15 days is one quiet line that leads to "Pendências".
2. **Then what comes and what was done**: "Próximos 7 dias", with the day at the left; "Feitas", one line for each person and day, which opens in place to undo; "Divisão da casa" on a card, last. On a computer the first two parts are the left column and these the right one, and all of it fits a window of 1440 by 900.
3. **The title opens the chore**: a dialog, or the panel at the right from 1280 px. What stands first in it is "Registrar como feita", on a `well`, for who did it and when; the fields to edit are under it. They are two forms, and the first asks before it leaves something typed in the second.
4. **"Compras" is written at its top.** The field never leaves; Enter or "+" puts the item on the list at once, in the tint of what was just saved, and leaves the field empty with the focus in it, so that the keyboard of a phone stays. What could not be saved goes back to the field with its reason; when something else is already typed there, it waits in the list with "Tentar de novo".
5. **"Comprados hoje" is under the list, struck**; "Comprados antes" is behind a press; "Comprar de novo" offers what the house buys most, 8 names on a phone and 16 on a computer, and nothing with fewer than three.
6. **"Datas" is one list**: the next date on `sun`, "Venceu", "Próximos 30 dias", "Mais adiante", "Já passaram", with "Tudo", "Datas" and "Vencimentos" as a filter in the address. `warning` is only for what has expired or is inside its days of warning. "só seu" is said of a private record, and nothing of what is of both.
7. **Everything saved here can be undone**, and only while nobody changed it since: else "Mudou depois disso. Não desfiz."

## 27. Trips and photos (phase 61)

1. **"Viagens" opens with a photo**: the trip under way or the next one, in one large card, with what is left to do; then "Depois", and "Já fizemos" by year, six on a phone and nine on a computer, never less than the whole latest year up to ten. "Quanto custou cada uma" and "Onde já estivemos" are two ways out at the end, and the right column of a computer.
2. **The head of a trip is its photo**, from edge to edge on a phone, 40% of the window at most, and a band of 220 px on a computer. It is the one place, with the card of the next trip, where text stands over a photo: always on the ground of night `over-photo`, which was measured over a white, a black, a noisy and a very wide photo. "Roteiro", "Checklist" and "Custos" have only the name.
3. **"Resumo" says what the moment asks**: before, "Falta fazer", "Roteiro", the cost, "Dicas" and the notes; during, "Hoje" with its code in sight, what there is to do in the city, "Em seguida"; after, "Momentos" and "Por onde passaram". Between two stops, what comes next.
4. **"Roteiro" is a line of time**: the day, the city, the nights, and under it its bookings, one line each. A code is in the line on the day and on the day before; the rest is seen when the line is pressed.
5. **"Checklist" is written at its top**, with the group of the field in chips; the group that is open is the one of the field. What is done goes to the end of its group, struck.
6. **From 1280 px "Resumo" has three columns**, and they are the parts of the tabs, not copies.
7. **A large photo is seen in one way**: over everything, whole, on near-black. To the side it passes, down it closes, two fingers or a double tap make it larger, up to three times; the keyboard does the same. Only the ones beside it are read ahead.
8. **A tip or a city with no photo keeps its drawing; a trip with none is a quiet colour with the outline of its place**, and offers "Escolher foto".
## 28. Cities, places and "Retrospectiva" (phase 62)

1. "Cidades" has three weights: the next city, large; those with tips or a trip, as tiles; the others, one line each. A city with nothing never has the room of one with eleven tips.
2. The photos of the cities are chosen in a round, a page of its own: one city, one photo, one press, and the next is there while the last is saved. It is offered by a quiet card, which "Agora não" puts away until there are more cities with no photo.
3. A trip, a city and a place have the same head: the photo, a state in yellow, the name and one line. With no photo it is the outline of the place, or the icon of its kind.
4. "Lugares" opens on "Quero ir", because it is what is looked for before going out, and each line has "Fomos". The search and the filter work over both lists, and each result says which it is.
5. The map is beside the lists on a computer of 1280 px or more, and a line and its pin answer each other; on a phone nothing of it is loaded before "Mapa".
6. "Registrar visita" is seen whole on a phone. What was optional before still is, under "Mais detalhes", which opens by itself when something in it is refused.
7. In a place, the visits are lines of time and no cards; the line opens its editing.
8. "Retrospectiva" begins with the year and its moments. "Para lembrar" is only on a computer, and "O potinho" and "Em números" are two small cards at the end.
9. "Rever o ano" needs three moments out of the jar.

## 29. Records, reminders, "Pendências", the account and "Entrar" (phase 63)

1. "Guardar" is seen whole on a phone: the text, "Foto" and "Arquivo", whose it is, and its button. "Mais detalhes" says in its line what was filled in, sends the same open or closed, and opens by itself when something in it is refused. For something that expires, the day is in sight.
2. A line of "Registros" is a day, a title and one line of facts; its type is a word and no longer an icon. The search and "Filtrar" are one line, and the areas come only from thirteen records on.
3. A record begins with its title, and its words are on yellow paper. A title that is the text itself is not written twice.
4. "Lembretes" says when, in the words of its group: "há 3 dias", "18:30", "quarta, 10:00", "4 de janeiro, 14:30". The year is there only when it is needed.
5. "Novo lembrete" asks what, which day and what time, with buttons for the likeliest ones; its button says the answer: "Lembrar amanhã, 9:00".
6. "Ferramentas" of "Finanças" has the import, "Para arrumar", "Subcategorias" and until when the records are complete, from its three tabs.
7. "Entrar" has a picture of its own, drawn in the page, and nothing of another page comes before it.

## 30. A new transaction, and a tip (phase 64)

1. "Novo lançamento" is an amount, a name and three questions: "Categoria", "Como pagou?" ("De quem veio?" of an income) and "Quando?". Each has its likely answers as buttons, and "Outra" for the others. What is seldom given is in "Mais detalhes", whose line says what is in it.
2. Under "O que foi?" come the names that the household has already launched, with what each brings. One that is chosen, or typed whole, fills what is empty with what is usual for it, and "Pelo costume de vocês" stands beside each until it is touched.
3. The card asks "Em quantas vezes?" at once, and whether the amount is the total or each part. The button says what it does: "Lançar R$ 38,90", "Lançar em 10x".
4. On a computer the sheet has two columns, and all of it is in sight at 1440 x 900.
5. A tip is its first photo with its name over it, "Feita" or "Imperdível", and the facts; then "Já fizemos". With one photo there is no list of them; with none there is a place to add the first.
6. An answer to a suggestion has "Desfazer", in "Pendências" and in the conversation.

## 31. The album of a trip, and how one page becomes another (phase 65)

1. "Fotos" of a trip: the first thing after the tabs in one done, after what there is today in one under way, and in one to come only when it has some. Three squares in a row on a phone, up to six; four on a computer, up to eight. The last one says how many more there are and opens all of them, with "14 de 30".
2. With none, one large place to add, "várias de uma vez, até 30". The room left is said before, and what is over it is not sent, and is counted.
3. A photo opens in the viewer of the app, with "Usar como capa" first among what can be done.
4. "Qual cartão?" stands under "Como pagou?", "(opcional)", with a button for each card.
5. Into a detail: the content that comes goes up 12 px and fades in, 280 ms. The picture that was pressed grows into the head, 320 ms, and only that one, with the words over it at the end; the small one stands, stretched, until the large one is there.
6. To another area or tab, and by a link back: a fade from 40%, 160 ms. In every motion the bar of a phone, the rail, the top, the name of the page, its tabs, the pill and the line at the foot stay still.
7. Through the history, on a refresh, under a sheet or a dialog, and with reduced motion: nothing moves.
8. A press during a motion is obeyed, as nothing lies over the page. `MOVES`, in `src/components/moves.ts`, turns all of it off.
9. Since phase 65.1 the page that leaves goes at once, and no picture of it is taken: only the page that comes is animated, once it is on the screen and no longer its shapes, in every browser alike.
10. Since phase 65.2 the photo grows at the press and does not wait for the server: into the head of the page that is on its way, which comes to the screen at once, with its night under the words. When the page comes, the photo stays where it is, or goes on from where it was, the words fade in, and the large photo fades in over the small one. With no photo in the end, it fades to the stand-in, or away. This takes the place of the 400 ms of item 5.
11. Since phase 65.3 a photo that is opened grows out of its square into the viewer, 300 ms, while the ground darkens, with the buttons and the caption at the end; it goes back, 240 ms, from where the finger left it into the square of the photo that is then on the screen, which is empty until then. With that square out of the page, or more than half out of sight or under a bar, it goes down a little and fades: the page is never scrolled for it. The fingers are obeyed from the first moment.

## 32. What each city of a trip cost, and the past trips in cards (phase 66)

1. "Custos" of a trip of two different cities or more has "Por cidade" over "Com o quê", in the same rows: a press leaves only the purchases of that city, and one filter takes the place of the other. On a computer the purchases stand at the right.
2. A purchase of a day of two cities is asked about in one yellow strip under those rows, and nowhere else. The sheet that it opens stays open while there is something to say, and says in its foot what was done, as the line of the page is behind it.
3. The city of a purchase is a word of its line that is pressed, small to the eye and 44 px to the finger.
4. "Já fizemos" is a list or cards, by two icons beside its title. The cards are one grid, the latest first, with no year over them; on a computer they take the width of the page. A small copy that would blur gives way to the large one.

## 33. The trips in the order that is asked for (phase 66.1)

1. "Compras da viagem", "De qual cidade?", "Já fizemos" and "Quanto custou cada uma" have one line of three heads over their rows, "Data" and "Nome" at the left and "Valor" at the right, over the amounts, with the arrows of the tables. The first press gives the latest, the letter A or the largest; the next one turns it. A list of one line has none.
2. What goes by day has its days or its years over it; by name or by value it is one list, and each line says its own.
3. "Quanto custou cada uma" has the photo of each trip, its total or its cost of a day by two segments, a bar over the largest on the page, and may be cards, which have no bar. On a computer the list is as wide as is read at once, and the cards take the page.
4. It is a screen of its own, so its way back is "Viagens", as far down as it was.

## 34. A scene for each page, and the opening of the app (phases 67 and 67.1)

1. **The icon answers the press**, in the bar and in the rail: the sun turns, the wallet rocks, the house jumps, the heart beats, once and in half a second, and the yellow opens from the middle. It waits for nothing. The area in use does not move.
2. **A scene only where there is a wait, and it is of the page on its way**, by any link of a page, the bar, the rail or the tabs: Hoje the sun; Resumo the wallet, Lançamentos the card machine, Análise the bars, Compromissos the calendar; Tarefas the house, Compras the bag, Datas the cake; Viagens the balloon, Cidades the skyline, Lugares the cloche, Retrospectiva the jar; the tabs of a trip the suitcase; Registros the notebook; Lembretes the bell. Under it the name of the tab, or of the area where there is none. Never for a filter, a search, an order, a month or a segment; for one thing opened (a trip, a city, a place, a tip, a record), wherever it is opened from; for a form; in Conta and its pages, Pendências and Novidades; through the history; from a link of the conversation; or under a sheet that stays open.
3. **From the press:** a page that comes within 200 ms has none and fades in, as in section 31. After that, the scene in its circle, its name under it, on the plain ground, under the top and the tabs, which do not move, have the new one chosen from the press and stay in reach. In a trip it stands under the lower of the two places of its tabs, as "Resumo" has a photo over them, so that the circle stays where it is when the page comes. Where the tabs are in the rail, or leave no room for a circle of 64 px (a trip on a phone on its side), it has the place of the whole page. Seen, it stays 400 ms: the only time that a page waits for us. After 8 seconds, "Está demorando um pouco mais…".
4. **The page is there:** the circle opens in 420 ms and the page is seen through it; it can be pressed from the first moment. This takes the place of the fade of section 31; the two are never together. Another area or tab pressed changes the scene at once, and the 400 ms count from the first one that was seen; "Voltar", a failure or something open over the page takes it away with no motion.
5. **The drawings** are code (`scene-drawings.ts`, `scenes.css`), fetched when the app is idle with what shows them (`scene-stage.ts`): until then a press has the shapes of before. Only `transform`, `opacity` and `clip-path` move, each part an element of its own, so that the scripts of the page do not stop them; a cycle ends where it begins. The papers of the jar are always seven, and say nothing of how many there are.
6. **The opening**, only from the Home Screen and only when the app was closed: the circle turns as it comes, its check is drawn, a ring goes out, "My Brain" is written letter by letter, and after a short rest the yellow closes: 2.2 s, always, by CSS in the first HTML, with the page loading under it. A press anywhere closes it in 200 ms and does nothing on the page below. A name whose font has not come when its first letter does is in that of the phone, to the end.
7. **A second press in the same place** (24 px) within 350 ms of a page that a press brought does nothing, but in the bars and the tops, where two presses may be meant.
8. **Reduced motion:** the scene stands still, whole; no circle, no icon, no opening. `SCENES` in `src/lib/scenes.ts` turns all of this section off, apart from `MOVES`.

## 35. Work (phase 68)

1. "Trabalho" opens on what is open: "Atrasadas", "Hoje", "Próximas" and "Sem data", each line with its tick, who asked and the company, and its day at the end, late in the tones of what is late anywhere. A title takes the lines it needs.
2. The companies are cards over the list on a phone and at its right on a computer: the name, how many are open, how many are late. The one pressed is night, and a second press leaves it; the line then has no company, and the people of it are pills. One company alone has no card: its name is in the head.
3. Under them, the search, and "Abertas", "Reuniões" and "Feitas", all in the address. The last three meetings stand under what is open; their list goes by month.
4. A meeting has its name, company and day, who was there as pills, then "O que me pediram", "O que prometi" and "O que decidimos", and on a paper what was told, as it was told.
5. "Anotar reunião" is two steps in one page: what was told, then "O que entendi", each thing in a card to be corrected or taken out. Nothing is saved before the second.
6. Hoje has a block with what is late or of today, three lines at the most, and the way to all of it; with neither, one line with how many are open; with none open, nothing.
7. A demand is named by what is to be done, "Mesclar os relatórios", on its own page too, also when that is all that was said: never "Pedido de 27 de dezembro" (phase 68.1).
8. The area is in the rail after "Nós", and on a phone in "Conta" and in the block of Hoje, only for who has something of work; in "Conta" it is for both. Its scene is a computer that opens.

## 36. Signing in (phase 68.2)

1. "Entrar" is the night with the houses and the sun over them, and the form on the ground of the app: under the picture on a phone, at its right on a computer.
2. The sun has a face. It blinks; its eyes follow the length of the e-mail; on the password two hands come up from behind the houses and cover them; with the password shown the right hand opens its fingers and one eye looks out; while it is sent, a small "o", which stays when nobody answers; wrong, it shakes its head and is sad until something is typed; in, a hop that the page never waits for.
3. It is decoration: `aria-hidden`, no press, and nothing is said by it alone. It gets a length and a yes or no, never what was typed.
4. The eye is in the field, at its right, 44 px, "Mostrar senha" and "Esconder senha"; pressing it moves neither the focus nor the caret.
5. On a phone, with a field in focus, the picture goes from 272 to 168 px, so that the fields and "Entrar" stand over the keyboard. It never changes its size between a press and its click.
6. What went wrong is said once, in the notice: red with both fields marked when it is wrong, a warning with nothing marked when there were too many attempts or nobody answers. A field left empty is said at the field.
7. Reduced motion: every state, with no movement.

## 37. A cleaner Hoje (phase 69)

The measure of this page is what is not there. Whatever comes to it takes the place of something.

1. The head is the night of "Entrar", with its houses and its sun, one drawing for both. The sun is as high as what is done of the day; whole, it laughs. It moves only when something is ticked or put back, and says the same in words for a screen reader. On a computer the night stands under the bar.
2. Seven days, today first, each with its number and up to four dots: grey for what is open, yellow on the day chosen, rose for what is late. A day pressed changes the list and nothing else.
3. A line has one line: circle, name, at most how late it is or its hour, and the icon of its kind. No kind, company or area in words. What has nothing to tick has its icon in the place of the circle.
4. The name opens the sheet with "Adiar para" and "Editar". The clock comes to the line only under a mouse or the focus.
5. "Nada marcado", "Dia livre", "Tudo feito por hoje" with "Ver o que foi feito": one sentence each, on no ground.
6. The money and the trip are two tiles, side by side from 22rem of page, one under the other below that. The board is one paper, with the latest note; pressed, it opens in its place.
7. On a computer the list is the wider column, and the tiles and the paper stand at its right.

## 38. A cleaner Resumo (phase 70)

What "Resumo" is now; where it differs from the sections before, this one stands.

1. One answer: the month between its arrows, the words, the amount, and two bars on one scale, "Entra" and "Sai". What is still to come is hatched; what goes beyond what comes in has another colour. No sentence, no legend, no badge of the verdict. All of it but the month opens the sheet of the account.
2. The sheet has the rest: what came in and is still to come, who paid, what is left with what is certain alone, what goes out, the statements, until when the records are complete.
3. "Pede atenção" is one line with no amount, and "+2" when there are others. What is only to be put in order is never the first while there is another.
4. "Para onde foi" is a map of six blocks, in the tints of the places with ink on them, where every name and amount fits; else, or when chosen, the list with the limits. One comparison under its amount, and a press brings the next.
5. "Mês a mês" is eight bars with no axis and no table: the month after the one shown is chosen, its amount stands in the head, and a press on it opens the month.
6. On a computer two columns of one width: the panel, the line and the months; the map.

## 39. Cleaner Compromissos, Tarefas and Lembretes (phase 71)

Where it differs from the sections before, this one stands.

1. The map of "Para onde foi" has several arrangements of its six blocks, each with the least width that it needs; the page shows the first that fits, and the list only when none does.
2. "Compromissos" on a phone: one amount, that of the next month, over twelve small bars; then "Parcelas" or "Todo mês", never both. A purchase is a ring with how much of it is paid, its name, what it costs a month and until when; the rest is in its sheet. A cost is its day, its name, its amount, and a tick when it is paid; only what asks for something says more, and comes first. The computer keeps its chart and its two tables.
3. "Tarefas" is the strip and the line of "Hoje", with one list for the two. The letter at the end of a line says whose turn it is. The division, what was done, what stands still and every chore are four quiet lines, each of which opens the rest.
4. Each of the two has one colour, by the order of the members: the first yellow, the second lilac, wherever their letter or their part of a bar is.
5. "Lembretes" is the line of "Hoje" in its four groups, whose small titles have no count. The name opens what puts it off.

### Every page of the app, and the phase in which it was redone

| Page | Phase |
| --- | --- |
| "Entrar" | 63; its sun, the eye in the field and what an answer means, 68.2 |
| "Hoje" | 58; one list with seven days, 69 |
| "Pendências" | 63 |
| The conversation | 59 |
| "Finanças": "Resumo" | 44, 46 to 49, 51; one answer and the map, 70; the map on more phones, 71 |
| "Finanças": "Lançamentos" | 53 on a phone, 56 on a computer |
| "Finanças": "Análise" | 54 |
| "Finanças": "Compromissos" | 57; on a phone, 71 |
| "Finanças": "Importar fatura" | 55 |
| "Finanças": "Novo lançamento" | 64 |
| "Casa": "Tarefas", "Compras", "Datas" | 60; "Tarefas" in one list with seven days, 71 |
| "Nós": "Viagens", a trip | 61; its album, 65; its costs by city and the past trips in cards, 66; "Quanto custou cada uma", and the order of the lists, 66.1 |
| "Nós": a tip | 64 |
| "Nós": "Cidades", a city, "Lugares", a place, "Retrospectiva" | 62; the jar, 63 |
| "Trabalho", a meeting, "Anotar reunião", "Empresas" | 68 |
| "Registros", "Guardar", a record | 63; what is of work, 68 |
| "Lembretes" | 63; the line of "Hoje", 71 |
| "Conta" | 63 |

Not redone, page by page: "Para arrumar", "Subcategorias", "Calendário no celular", "Exportar meus dados", "Novidades", "Onde já estivemos", and the pages of an error and of an address that does not exist: they stay as they are, by the coordinator. They have the frame, the colours, the type and the controls of the redesign, which came to every page at once, and the content and the order of before.
