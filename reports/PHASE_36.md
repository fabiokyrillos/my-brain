# Phase 36 report

## Header

- Phase: 36 — the new colours, type and touch
- Version: 3.18.0 (média)
- Date: 2026-12-25
- Pull requests: one, with this file in it: "Phase 36: as cores, as letras e o toque do novo visual (3.18.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Left from phase 35

- Phase 35 was merged as one pull request, #582, commit `374432b` of `main`, and production was built from it in one deployment (its state was read on Vercel; the app in production was not opened).
- Reduced motion and marks that are not text were not run then. They are run here.

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| Tokens as roles | done | `src/app/globals.css`: colours, type, radii, shadows, durations, easings, what lies over what, pressed and hover, safe areas, the `fit-` family, less motion |
| Every old name mapped, no `white` or hex in a page or a component | done, with one exception | the counts below; the hexes left are of the icon and the manifest, which are not made with the stylesheet |
| Page on `paper`, a block is a white card with `e1` | done | `raised`; what was a white tile on a grey block is a `sunken` tile on the card |
| Warning and danger told apart (C13) | done | triangle and a bar at the left; octagon and an edge all around |
| A forecast is `forecast`, dashed, with its word (C20) | done | "Previsto" in "Sai da conta", "Previsão" in "Análise" |
| The count that waits is night (C32); yellow only with two meanings (C37) | done | bell, rail; "atual", the open conversation and the chosen row are night |
| Contrast (C38) | done | the table below; night thumb on the `well` track, edge on tracks and on regions not visited |
| Pressed and hover everywhere (C17) | done | 73 kinds of link, button and label found on the 37 addresses |
| Leaks (part of C59) | done | the counts below, and what is left for phase 37 |
| Version, changelog, `CLAUDE.md`, `DECISIONS.md` | done | `CLAUDE.md` keeps 79 lines |
| Lint, types, `npm test`, build, pgTAP | done | clean; 407 unit tests; 1,471 pgTAP tests in 29 files |
| No SQL, no dependency | done | nothing under `supabase/`; `package.json` changed only in its version |

## The leaks, before and after

Counted with `git grep` over the `.tsx` of `src/`, on 3.17.2 and on this branch.

| What | Before | After |
| --- | --- | --- |
| Literal white in a class | 81 | 0 |
| Text clamps by hand, `text-[min(…)]` | 36 | 0 |
| Arbitrary shadows | 1 | 0 |
| Arbitrary radii | 8 | 1 (the diamond of a wished place, 2 px on an 18 px mark) |
| `env(safe-area-…)` by hand | 8 | 0 |
| `!` overrides | 19 | 11 |
| Arbitrary values of any kind | 178 | 124 |
| Hexes | 4 | 4 (`icon.tsx`, `manifest.ts`, `layout.tsx`: with the new values) |

Left for phase 37: the surfaces that pages draw by hand, now with the names of the roles (14 `raised` and the `sunken` tiles in `src/app/`: the totals of "Mês" and of "Análise", `figures.tsx`, the form of a new transaction, the import, `edit-many.tsx`, "Conta e mais", the calendar link, the first records, the map of regions, a city, the two photo viewers); the `!` of the primary buttons with long words (`px-[min(…)]!`, 6 times); the local round constants. The arbitrary values left are sizes and columns of layouts.

## The fault to guard against

Production build against the local database, two invented members.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| Every text pair in use, computed from the tokens: 4.5:1 or more | 34/34 | 27/34 with a paler `muted` |
| Every mark that carries a meaning, the six chart colours on paper and on card included: 3:1 or more | 35/35 | 31/35 with a paler `control` |
| Warning and failure have two icons | 1/1 | 0/1 with one icon for both |
| On the 37 addresses, everything in the colour of danger, warning, money in or forecast also says it with an icon, a sign or a word | 19/19 | danger 1/4 |
| Each kind of pressable thing, pressed and held: it shrinks to 0.98 and dims | 73/73 | 0/75 on 3.17.2 |
| The same under a pointer: a tint, and the pointer's hand | 73/73 each | 0/75 and 67/75 on 3.17.2 |
| Less motion: only a fade of colour and opacity is left, the conversation opens, a pressed thing still dims | 7/7 | not run |
| Each clamp of before has one of the family with the same share of the width | 1/1 | not run |
| Words, headings, links and controls against 3.17.2, on the same rows, 86 addresses at two sizes | the same, but for "Novidades", the moment drawn by chance and the signature of two file links | |

Always:

| What was done, or seen | Result |
| --- | --- |
| Launch, edit, delete a transaction; tick a chore and undo; import a statement and undo; change several and undo, seen in the database | 90/90 |
| Every address with the keyboard alone: each control reached, named, and with its focus shown | 37/37 each |
| Nine dialogs: open with the keyboard, keep the focus, Escape leaves, focus given back; seven ask about what was typed | 9/9 each, 7/7 |
| 320, 390 and 1280 px, and 320 and 390 px with text at 200%: nothing scrolls sideways, no text cut or out of its container | 37/37 each |
| Every text on every address, as drawn, at 4.5:1 or more | 37/37; the lowest is 5.31:1 (`muted` on `well`) |

### The pairs

| Pair | Ratio | Needed |
|---|---|---|
| text: `ink` on `paper` | 15.80 | 4.5 |
| text: `ink` on `card` | 16.88 | 4.5 |
| text: `ink` on `sunken` | 14.48 | 4.5 |
| text: `ink` on `well` | 12.52 | 4.5 |
| text: `ink` on `sun` | 10.98 | 4.5 |
| text: `ink` on `sun-tint` | 14.05 | 4.5 |
| text: `ink` on `note` | 14.76 | 4.5 |
| text: `ink` on `forecast-tint` | 13.81 | 4.5 |
| text: `muted` on `paper` | 6.69 | 4.5 |
| text: `muted` on `card` | 7.15 | 4.5 |
| text: `muted` on `sunken` | 6.14 | 4.5 |
| text: `muted` on `well` | 5.31 | 4.5 |
| text: `muted` on `note` | 6.26 | 4.5 |
| text: `muted` on `sun-tint` | 5.95 | 4.5 |
| text: `muted` on `forecast-tint` | 5.85 | 4.5 |
| text: `positive` on `paper` | 6.11 | 4.5 |
| text: `positive` on `card` | 6.53 | 4.5 |
| text: `positive` on `sunken` | 5.60 | 4.5 |
| text: `warning` on `paper` | 6.25 | 4.5 |
| text: `warning` on `card` | 6.68 | 4.5 |
| text: `warning` on `sunken` | 5.73 | 4.5 |
| text: `warning` on `warning-tint` | 5.71 | 4.5 |
| text: `danger` on `paper` | 6.97 | 4.5 |
| text: `danger` on `card` | 7.44 | 4.5 |
| text: `danger` on `sunken` | 6.38 | 4.5 |
| text: `danger` on `danger-tint` | 6.11 | 4.5 |
| text: `danger` on `note` | 6.51 | 4.5 |
| text: `forecast` on `card` | 7.89 | 4.5 |
| text: `forecast` on `sunken` | 6.77 | 4.5 |
| text: `forecast` on `forecast-tint` | 6.45 | 4.5 |
| text: `on-night` on `night` | 16.43 | 4.5 |
| text: `on-night` on `danger` | 7.44 | 4.5 |
| text: `on-night-muted` on `night` | 8.06 | 4.5 |
| text: `sun` on `night` | 10.68 | 4.5 |
| mark: `control` on `paper` (borders of fields, edges of tracks and of regions) | 4.11 | 3 |
| mark: `control` on `card` (borders of fields, edges of tracks and of regions) | 4.40 | 3 |
| mark: `control` on `sunken` (borders of fields, edges of tracks and of regions) | 3.77 | 3 |
| mark: `control` on `well` (borders of fields, edges of tracks and of regions) | 3.26 | 3 |
| mark: `night` on `paper` (primary button, thumb, filled bar, badge) | 15.38 | 3 |
| mark: `night` on `card` (primary button, thumb, filled bar, badge) | 16.43 | 3 |
| mark: `night` on `sunken` (primary button, thumb, filled bar, badge) | 14.09 | 3 |
| mark: `night` on `well` (primary button, thumb, filled bar, badge) | 12.19 | 3 |
| mark: `night` on `sun` (primary button, thumb, filled bar, badge) | 10.68 | 3 |
| mark: `ink` on `paper` (focus ring, tick) | 15.80 | 3 |
| mark: `ink` on `card` (focus ring, tick) | 16.88 | 3 |
| mark: `ink` on `sunken` (focus ring, tick) | 14.48 | 3 |
| mark: `warning-mark` on `card` (bar over its limit, bar of a warning) | 3.92 | 3 |
| mark: `warning-mark` on `sunken` (bar over its limit, bar of a warning) | 3.36 | 3 |
| mark: `warning-mark` on `warning-tint` (bar over its limit, bar of a warning) | 3.35 | 3 |
| mark: `danger` on `card` (edge of a failure) | 7.44 | 3 |
| mark: `danger` on `danger-tint` (edge of a failure) | 6.11 | 3 |
| mark: `forecast` on `card` (dashed edge) | 7.89 | 3 |
| mark: `forecast` on `paper` (dashed edge) | 7.39 | 3 |
| mark: `forecast` on `forecast-tint` (dashed edge) | 6.45 | 3 |
| mark: `compare` on `card` (the other series) | 3.85 | 3 |
| mark: `compare` on `sunken` (the other series) | 3.30 | 3 |
| mark: `sun` on `night` (icon and ring on night) | 10.68 | 3 |
| mark: `chart-1` on `paper` (series 1) | 6.86 | 3 |
| mark: `chart-1` on `card` (series 1) | 7.33 | 3 |
| mark: `chart-2` on `paper` (series 2) | 3.43 | 3 |
| mark: `chart-2` on `card` (series 2) | 3.67 | 3 |
| mark: `chart-3` on `paper` (series 3) | 9.23 | 3 |
| mark: `chart-3` on `card` (series 3) | 9.87 | 3 |
| mark: `chart-4` on `paper` (series 4) | 3.46 | 3 |
| mark: `chart-4` on `card` (series 4) | 3.69 | 3 |
| mark: `chart-5` on `paper` (series 5) | 9.67 | 3 |
| mark: `chart-5` on `card` (series 5) | 10.33 | 3 |
| mark: `chart-6` on `paper` (series 6) | 3.48 | 3 |
| mark: `chart-6` on `card` (series 6) | 3.71 | 3 |

`warning-mark` on `well` is 2.91:1. The two never meet in a way that has to be read: the bar of a limit that was passed fills its whole track.

## The pictures

`fase-36`: the same 369 states at the two sizes (738 pictures), none missing, none not taken; no error of the page outside the failure pictures; nothing scrolls sideways. The words, headings, controls and taps are those of `fase-35`, but for "Novidades", the moments drawn by chance, the address of a new record, and the list "Todas" of the tips of a city, where a first picture had one tip less: made again, it is the same as before.

How much each base screen grew, in px of the whole page:

| Screen | Phone | Computer |
| --- | --- | --- |
| Hoje | 2550 to 2592 | 1506 to 1504 |
| Mês | 3192 to 3200 | 1658 to 1664 |
| Lançamentos | 3040 to 3028 | 2873 to 2934 |
| Futuro | 2489 to 2526 | 2175 to 2192 |
| Análise | 2270 to 2287 | 1354 to 1366 |
| Importar fatura | 1672 to 1712 | 1059 to 1063 |
| Novo lançamento | 870 to 864 | the same |
| Tarefas | 2702 to 2734 | 1663 to 1687 |
| Compras | 970 to 974 | the same |
| Datas | 1892 to 1932 | 1235 to 1261 |
| Viagens, a trip | 911 to 917, 1277 to 1273 | the same |
| Onde já estivemos | 1865 to 1885 | 1371 to 1399 |
| A place | 2900 to 2928 | 2324 to 2346 |
| Em números | 2781 to 2811 | 1629 to 1637 |
| Registros | 6151 to 6277 | 5400 to 5480 |
| Lembretes | 1406 to 1426 | 1209 to 1215 |
| Pendências | 1337 to 1369 | 1142 to 1164 |
| Conta e mais | 976 to 980 | the same |

The body's line is 24 px where it was 22, and a card has an edge of 1 px.

**Seen**, at both sizes: the page is warm paper and every block a white card with a hairline and a soft shadow. Yellow is left in the bar, on the papers and on a date that is today. What is late has a red octagon, "Registros completos só até…" the amber triangle and its bar, and "Previsto para sair em…" stands apart in violet with a dashed edge. The two levels of tabs both have a night fill now, so in Nós three rows of them weigh the same (phase 38 and 41 deal with them). The tabs of Finanças, Nós and a trip are still cut at the right of a phone (C34, phase 38).

- **Corrected after the first pictures:** the lines between rows curled at their ends; the big figures of "Mês" had kept their old size; the four ways out of a chore in "Pendências" had broken into two lines, for the 2 px of the card's edge.
- **In the tools:** nothing changed.

## Deviations

- **A role was added to the list:** `on-night`, the white of text on night, so that no page writes `white`. `positive-tint`, `night-raised`, `figure-xl` and `overline` are in the specification and not in the stylesheet yet: nothing uses them before phase 37.
- **The "R$" and the heads "Olá, Helena", "O potinho" and "Foi um bom ano."** are titles, no longer the size of a figure (28 px, from 32).
- **A wished place on the map is violet** (chart 1), not yellow, which is no longer a mark on a light ground. Its shape, a diamond, is the same, and the legend follows.
- **The bar of the phone in the browser and the splash of the app are paper now**, as the hexes there had to follow the tokens. The rest of the installed app is of phase 41.

## Verified, and where

- On the agent's machine: everything above, on a production build against a local database, with two invented members.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- A real iPhone: the press under a finger, the absence of the grey flash and of the menu of a long press.
- How the colours look on the owner's screens.

## Hosted database

Nothing applied, and nothing called.

## Weight

- Lines of code under `src/` (TypeScript and CSS): 37,981 (37,803 before).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 66 (29 SQL, 37 TypeScript), unchanged.
- Files in `supabase/migrations`: 34, unchanged.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

1. **Money in at zero** ("Recebido já lançado R$ 0,00") is green, as before. Should a zero be plain ink?

## Follow-ups for the owner

To look at on the phone:

1. Press and hold a row of "Hoje", a tab and "Lançar": each should dim and shrink a little while the finger is on it.
2. Finanças, a month still to come: the violet block "Previsto".
3. "Lembretes": the red octagon of what is late, beside the amber triangle of "Finanças".
4. The app outdoors, in the sun: whether the paper and the hairlines of the cards are still told apart.
