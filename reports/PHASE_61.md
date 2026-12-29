# Phase 61 report

## Header

- Phase: 61 — trips and photos (loop 3)
- Version: 4.17.0 (média)
- Date: 2026-12-29
- Pull requests: one, with this file in it: "Phase 61: trips in one page, and photos over the whole screen (4.17.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| "Viagens" in one page: the next one, "Depois", "Já fizemos" by year, the two ways; the old addresses open it at their part | done | `src/app/nos/trips.tsx`, `past-trips.tsx`, `src/lib/trip-days.ts`, `trip-address.ts` |
| "Custos" of "Viagens", a page of its own, the same inside | done | `CostsView` in `src/app/nos/trips.tsx`, `all-costs.tsx` |
| A trip: its head with the photo of its first city, the tabs, "Resumo" by the moment | done | `src/app/nos/trip.tsx`, `trip-moments.tsx`, `src/components/photo-head.tsx` |
| "Roteiro", a line of time | done | `src/app/nos/itinerary.tsx`, `timeline` in `src/lib/trip-days.ts` |
| "Checklist", with its field in the page | done | `src/app/nos/checklist.tsx`, `src/components/list-field.tsx`, which "Compras" uses too |
| A computer: the three parts side by side, by the same components | done | `Thirds` in `src/components/columns.tsx` |
| One viewer of photos | done | `src/components/photo-viewer.tsx`, `src/lib/photo-moves.ts` |
| The file let go on "Importar fatura" | done: **the page was wrong, and the check too**; see below | `src/components/surface.tsx`, `src/lib/surface.test.ts` |
| The units of "Compras" | done | `src/lib/shopping.ts`, with its test |
| To record | done | `DECISIONS.md`, ten lines; `docs/REDESIGN.md`, items 76 to 84, and section 27; `CLAUDE.md`, 79 lines |
| Lint, types, `npm test`, build | clean; 590 of 590 | |
| pgTAP | done | 1,886 tests in 35 files, on an empty local database; no SQL changed |

### The file let go on "Importar fatura"

Phase 60 found 0/10 and left open which was wrong. Both were.

- **The page.** While a file was over it, the area marked itself with `data-over`, which `globals.css` gives to dialogs: it became `position: fixed` and jumped some 320 px, out from under the file. With a real drag of the browser, let go where the area was seen, the file was read 0/10 times at 4.16.0, and at 4.11.0 the same. It has a mark of its own now (`data-hovering`), and is read 10/10. A unit test asks that only a dialog has the mark of a dialog.
- **The check.** It let go by an event sent to the area itself, wherever it was, so the file was read; and then it looked for a total that this statement does not have. It looks for "Vão entrar 9 linhas" now, and passes 10/10.

## Where everything of 4.16.0 is now

| In 4.16.0 | Now |
| --- | --- |
| The segments "Próximas", "Feitas", "Custos", "Mapa" | one page, with its parts in this order; "Custos" and "Onde já estivemos" are the two ways at its end. The four addresses still open: the page at its part, or "Custos" |
| "Próxima viagem", with "Abrir a viagem" | the card with the photo, pressed as a whole |
| The other trips ahead, and those without a date | "Depois" |
| "Feitas", with its count, dates, cities and cost | "Já fizemos", by year; six on a phone and nine on a computer (or all of the latest year, up to ten), then "Ver as outras" |
| "Mapa": how many countries and states, and the way to them | "Onde já estivemos" |
| "Custos": the two orders, every row, "Ver quais" | the same, in a page with its own name and way back |
| "Nova viagem" | the pill of a phone, the button of a computer |
| The head of a trip: title, dates, length, countries, its pencil | the same, once, over the photo |
| "Visão geral" | "Resumo", with the parts themselves in the place of the rows that led to them |
| Its rows "N cidades · N reservas", "R$ … · N compras" | "Roteiro", or "Por onde passaram" of a trip that is over; "Custos" |
| Its rows "Lisboa: 4 dicas a fazer" | "Dicas" before the trip, "Dá para fazer em …" during it, and "Dicas da cidade" of each stop in "Roteiro"; of a trip that is over, only the last |
| "Paradas" and "Reservas", two lists; their pencils | one line of time; the line itself opens the form |
| The end, the code, the link and the notes of a booking, always in sight | in what its line opens; the code is in the line on its day and on the day before |
| "Novo item", its sheet, several at a time | the field at the top of "Checklist" |
| The groups, their bars, "Só o que falta", the pencil of an item, "Copiar de outra viagem" | the same |
| "Custos" of a trip | the same |
| The notes of the trip | "Notas", on paper |
| A large photo: its dialog, with the caption's form, "Comprado", "Baixar", "Excluir" in it | the viewer; those four are in its "⋯" |
| "Escolher capa", in the page of the city | there, and "Escolher foto" in a trip whose first city has none |

Pressed one by one, for each member and at both sizes: 84 lines, and the 368 fields that they hold (dates, end, place, code, link, notes) are there. Who is no member finds nothing of it, in the text or in the HTML of the six pages.

Gone from the code, as nothing uses it: `AddMany`, `tripWhen`, `bookingsByStop`, `TRIP_STAND`, the two dialogs of a large photo, the segments of "Viagens" and the overview of a trip. The name of the tab is in no subject of the conversation (`talk-about.ts` says only the trip), so nothing changed there.

## Checks of this phase

Production build against the local database, invented rows, photos drawn for this, two invented members and one person who is no member, a fixed "today". 4.16.0 ran beside it where the two are compared. Ten times each. The app was then broken on purpose, in the checks' own copy, in twelve sets of faults, and what must be hidden was shown on purpose; the last column says whether the check noticed. What only says that something is on the screen was seen failing in part of its texts, not in each one: of 463 lines of the checks, 180 failed in some set. After the last corrections (the three under "The checks of the phases before") the checklist was run ten times again, and the trips, the viewer, the sizes, the contrast, the names and the ways back twice, on the build that is in the pull request: all passed.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| **Everything that 4.16.0 shows in "Viagens" and in a trip, in the pages of now**: 532 texts on a phone and 521 on a computer, for each member; every line pressed, for the fields that it opens | nothing lost; what is not there word for word is in the table above | noticed: a booking with no field for its code, 340 of 368 |
| Who is no member: nothing in the text or the HTML of the six pages | 10/10 | noticed, with a member in the place of the one who is none |
| **A paper in the jar, on a day of a trip**: not its words, its day, a count or the HTML; the same after it is put there from "Retrospectiva" with the trip open, and one step back | 10/10 | noticed in the five moments of the trip and after it is put there |
| Before, on the first day, in the middle, between two stops, on the last day, the day after, with no date, no stop, one day, across the turn of the year, at 23:59 and 00:01 of Recife | 10/10 | noticed: nights, days left, the order of the hours, the codes |
| Two trips under way at once; a city in two trips ("Feitas em Salvador"); a trip with six cities | 10/10 | noticed |
| A moment kept in the page of a trip: its day, on the page, of another day ("fora dos dias da viagem"), undone | 10/10 | noticed |
| The field of the checklist: ten items at 40 ms a key, with slow answers; no network; refused; the button; undone, also when the other ticked it in between | 10/10 | noticed: the order, a save lost, what was typed not given back |
| Its groups: the one chosen, a new one, one that exists in other capitals, the one that is open; an item ticked by the other meanwhile | 10/10 | noticed |
| The viewer, by the finger: slow, fast, given up half way, two fingers, a double tap, down to close also while it is large | 10/10 | noticed, with both too much and too little of each movement |
| The viewer, by the keyboard, the mouse and the back gesture; the focus goes back to the photo that was pressed | 10/10 | noticed |
| 1, 2, 5 and 40 photos; one tall, one wide, one of 40 px, one of 12 MP: whole, never cut; of forty, only the one seen and the two beside it are read | 10/10 | noticed: cut, and all forty read |
| Deleted in the middle, the last one, the only one; a caption saved, refused, offline; "Comprado"; "Baixar"; a photo that fails, and tried again | 10/10 | noticed |
| The same in the photos of a visit; a cover, in a trip and in a city, with its credit; a photo of the old app, asked for only when it is opened | 10/10 | noticed |
| The words over a photo, white, black, noisy, very wide, very tall and none, at 320 px and at 200% of text | 7.15:1 at the least | noticed: white, noisy and none (over a black, a wide and a tall photo the words can be read with no ground) |
| Sixteen sizes by seven pages, with names of 120 letters: 320 to 1920 px, touch at 1180, a phone on its side, the conversation docked, the panel, 200% of text | nothing goes sideways | noticed in the sizes that ran, with a line too wide |
| Every control with a name, no two with one; 44 px on a phone; a heading for each part; the arrows of a table | 10/10 | noticed: small, with the controls shown at 20 px; the arrows, noticed |
| Every old address; back and forward among trip, tab, city, tip and photo | 10/10 | noticed: a trip that is gone, a part that an old address opens at |
| **The line that was pressed is in sight after going back** | 20/20 | noticed |
| "Quanto custou cada uma" and "Custos": every amount and word beside 4.16.0 | equal | noticed, by one word |
| "Hoje", "Casa", "Finanças", "Registros", "Cidades", a city, a tip, "Lugares", a place, "Retrospectiva" beside 4.16.0 | equal, but for the version and what "Para lembrar" draws | by the row above, the same check |
| The first screen, 390 x 844: in "Viagens" the next trip whole and the title of what follows; in a trip before it, the head, the tabs and three items of "Falta fazer" | 10/10 | |
| 1440 x 900 and 1280 x 900: "Viagens" with nine trips, and the trip of the drawing | without scrolling | |
| Reduced motion | nothing moves for more than 150 ms | noticed |
| The weight: one large photo in "Viagens", that of the next trip, read at once; the rest are the small copies | 10/10 | noticed |

Of the database and of time, both built the same way, one after the other:

| | Reads | Whole page | Size |
| --- | --- | --- | --- |
| "Viagens" | **11, 9 before** | 54 ms, 37 before | 104 KB, 92 before |
| A trip, "Resumo" | **16, 12 before** | 55 ms, 51 before | 141 KB, 101 before |
| "Roteiro" | 11, as before | 33 ms, 37 before | 106 KB, 166 before |
| "Checklist" | 9, as before | 27 ms, as before | 90 KB, 87 before |
| "Custos" of a trip | 14, as before | 57 ms, 55 before | 116 KB, 115 before |
| "Custos" of all | 8, as before | 42 ms, 45 before | 92 KB, 100 before |

Two pages read more, and this is why: "Viagens" has in one page what four had (the costs and what was visited came with their own tab); "Resumo" has the parts themselves, and not the rows that led to them (the moments, the visits or the tips of its days). They are read side by side.

What they showed, and was put right:

- **"Desfazer" of an item of the checklist deleted it even when the other had just ticked it.** It says "Mudou depois disso. Não desfiz." now.
- **After a caption was saved, the keyboard was no longer of the viewer**: the focus went to a button that was still out of sight, and so to nothing. The arrows stopped, and "Excluir a foto" then took the photo that was still on the screen. It was found in the photos of a visit; the check of a tip closed the photo right after the save, and asks for both now.
- **The line that was pressed was out of sight after going back**, in some of the times, also at 4.16.0: the framework puts the page back at its top. `PressedLine` keeps where it was, in "Viagens".
- **"Excluir a foto" had the colour of the other actions** in the menu of the viewer. It is red.
- **Checks that could not fail, or failed for their own reasons**: the first runs of the contrast and of the widths ran nothing (a run with no check fails now); one photo was larger than the bucket takes; ten moments kept at once in one day went past the four that the page shows.

Seen, and left as it was:

- **A fifth moment kept in a trip is saved and said, but is not among the four papers**, which are the first by day, as the brief asks. "Ver no ano" has them all. See the questions.
- **On a phone, the order that a screen reader hears in "Resumo" is that of a computer**: "Roteiro" before "Falta fazer", which is drawn first.

### The household as it is: 17 trips over, no cover, almost nothing kept

Seen in the pictures, on a phone and on a computer:

- **"Viagens"** opens with the one trip ahead, large, on a quiet colour with the outline of its state. Under it the 17 begin at once, by year, each with its own small colour and outline, so that they are told apart with no photo; the three that have purchases say the amount, and the others say nothing. It does not read as a page that lacks something.
- **The trip ahead** asks one question, "O que levar e o que resolver antes de ir?", with its button, and shows its stop. It fits in one screen.
- **A trip that is over with two moments** opens on them; its cost comes after. "2025" and "Nada na lista ainda" are gone.
- **A trip that is over with nothing** has the question "O que valeu a pena nesta viagem?" and where it passed: half a screen, and nothing that says "zero" or "nenhum".
- "Sem foto de capa ainda." with "Escolher foto" stands in each of them, in one line. With 17 trips it is the sentence that is seen the most: the photo is of the city, so it is chosen once for each city.

### The checks of the phases before

The groups of phases 38 to 60, each at least once, on this build. All pass but these:

| Phase | What fails | Why |
| --- | --- | --- |
| 39, 40, 41 | "Novo item" and "Abrir a foto" | They are no longer sheets: an item is written in the page and a photo opens in the viewer. The checks were adapted, and pass |
| 41 | Old addresses of "Viagens" are measured scrolled down | They open at their part now, as the brief asks |
| 41 | The first screen of a trip has less in it than in 3.22.0 (48% against 65%) | The photo of its head. The brief gives that photo up to 40% of the window |
| 41 | The bar of a phone in "Lançamentos": its name, two controls | The same in 4.16.0: it holds the day and the search there, since phase 53 |
| 41 | The bar of a trip has no ground at 200 px down | The photo is still under it, and each control has a round of its own |
| 41 | 70 of 80: "the pill is there", for a note | The same in the versions before |
| 45 | One text of "Compromissos" at 1440 px, and "Checklist: 4 de 12" | The first is the same in 4.16.0; the second is a text that only a screen reader has |
| 47 | The contrast of a grey, 0 of 4 | The same in the versions before |
| 58 | "refused: the page stands", "the first screen", "the count says all of them" | The same in 4.16.0, on the same day: the line of the news and the invented rows |
| 59 | "The only new tool is `month_usual`" | Compared with 4.16.0, which has it already: so what the model is sent has not changed |
| 60 | The words of "Hoje" and of "Conta e mais" | The number of the version |
| 60 | 44 px on a phone, 2 of 4 | The same in 4.16.0, control by control: the sizes that it reads there are those of a computer |

Comparisons with 3.22.0 and with 4.9.0 to 4.12.0 were made against those versions, built again for this; the others, against 4.16.0. The first part of "Hoje" comes at 39 ms, 40 before.

Three things of this phase were found by them and by the pictures, and put right:

- **The sheet "Novo grupo" of the checklist closed without a question with a name typed in it.** It asks now, as every sheet does.
- **On a phone, the two controls over the photo of a trip moved 8 px aside when the bar got its ground.** They keep their place.
- **The viewer of photos was loaded by every page of the app**, "Lançar" and "Novidades" too: the head with a photo is among the heads that every page has at hand while it waits, and the viewer came with it. What a waiting page loads went from 66 to 73 KB, and is 67 KB now. The page of "Nós" itself has 112 KB of script, 98 before: that is the viewer.

## What the pictures showed

In `fase-61`, beside `fase-60` and outside the repository, taken from the last commit and on the same day of the calendar: 960 pictures, 936 before; none missing, none with an error of the page, nothing goes sideways. Of the 936, 835 are the same in everything that is counted (words, headings, controls, height). The others, but for those of the trips and the photos:

- the hour at which they were taken ("07:30" had not passed yet), the days of the list of conversations, what "Para lembrar" and "O potinho" draw, random links;
- "Novidades", which has one version more, and the number of the version;
- "Compras": "1 maço de coentro" is "coentro" with "1 maço" at its right;
- a city: its cover can be pressed; a photo of a visit: the viewer.

"Finanças" is the same in every state, but for "editar-parcela", which was taken a day of the calendar earlier.

- **Every page had grown by some 25 KB of script**: that is how the viewer in the shared head was found. Outside "Nós" the size is that of 4.16.0 again; in "Nós" it is 17 KB more.
- `captures.mjs` was changed: the controls that moved, and twelve new states (many trips over, on the eve, under way, with no photo, a photo large, its actions, its caption, a moment being kept, the field of the checklist, a new group). No state lost its name.
- On a simulated 4G, on a phone: "Viagens" shows its largest part at 772 ms, 788 before; a trip at 788, 800 before. "Lugares", which this phase did not touch but for the script, came at 1,020 ms, 840 before, in this one measure, and at 852 in the one of an hour earlier, with more script; the others of "Nós" are within 80 ms.

## Deviations

- **During a trip its moments are shown when there are any**, and "Falta fazer" and the cost are kept between two stops, besides "Em seguida".
- **During a trip, on a computer, "Hoje" and what goes with it have the first column**; "Roteiro" and "Checklist" are beside it.
- **Tips during a trip in two cities on one day are one block**, "Dá para fazer em A e B", with five at the most.
- **Before the trip "Resumo" does not say the "Dicas da cidade" of each stop again**: "Dicas" has them.
- **"Copiar de outra viagem" is only in "Checklist"**, and not in the part of it that a computer shows in "Resumo".
- **In "Resumo", on a computer, the first group with something left is open to begin with.**
- **"Sem grupo" is a choice beside the groups**, once there is a group: without it nothing could be written with none.
- **The countries of a trip are in the line of its dates.**
- **"Desfazer" of an item of the checklist refuses when it was changed since**, as "Compras" does.
- **`PressedLine` was made for "the line that was pressed is in sight"**: the framework alone does not keep it.
- **Two pages read the database more often than in 4.16.0**, for the reason said above.

## Verified, and where

- On the agent's machine: everything above, in Chrome, with fingers sent by the browser.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge. pgTAP is not in CI.
- On production: nothing was opened, called or saved.

## Not verified

- **A real iPhone**: the finger in the viewer, the back gesture from the edge over a large photo, "Baixar", and that the keyboard stays open between two items of the checklist.
- A real screen reader: what it is told was read from the page.
- Safari and Firefox.

## Hosted database

Nothing applied, and nothing read.

## Weight

| | 4.16.0 | 4.17.0 |
| --- | --- | --- |
| Lines under `src/` (`.ts`, `.tsx`, `.css`) | 49,860 | 51,591 |
| Dependencies | 18 (9 + 9) | 18 (9 + 9) |
| Test files | 91 (35 SQL, 56 TypeScript) | 94 (35 SQL, 59 TypeScript) |
| Unit tests | 567 | 590 |
| Migrations | 42 | 42 |
| CI jobs | 1 | 1 |

## Anything built that the prompt did not ask for

`PressedLine`, 49 lines, for a line of the checks that nothing else could meet.

## Questions for the coordinator

1. "Momentos" of a trip that is over shows the first four by day. One kept later, on its last day, is then not on the page, though "Momento guardado." is said. Should the one just kept be shown, or the last four?
2. A photo of the trip itself, and not of its first city, needs a column. Is it wanted? Two trips that begin in one city have the same photo.
3. Should "Resumo" of a trip that is over say its tips still to be done? It does not now; "Roteiro" leads to the city.

## Follow-ups for the owner

On a real iPhone:

1. Open a photo of a tip with several: pass with the finger, slowly and fast; pull it down to close; make it larger with two fingers, and with two taps.
2. With a photo open, slide from the left edge: only the photo closes.
3. "⋯", "Baixar": the photo goes to the files or to the photos.
4. In the checklist of a trip, write five items one after the other with "enviar": the keyboard must not close.
5. Choose a photo for the cities of the trips you open the most: "Escolher foto", under the head of a trip.
