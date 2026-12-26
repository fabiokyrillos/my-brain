# Phase 41 report

## Header

- Phase: 41 — the installed app and the phone's frame
- Version: 4.0.0 (grande)
- Date: 2026-12-26
- Pull requests: one, with this file in it: "Phase 41: cara de app (4.0.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Left from phase 40

- Phase 40 was merged as one pull request, #587, commit `36401ff9` of `main`, and production was built from it in one deployment (its state was read on Vercel; the app in production was not opened).
- Its two questions (the words of the empty and failed states; five minutes of memory in the browser) are still open.

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| Installed app: metadata, status bar, one colour of theme, the top clear of the clock, no glow past the end of the page | done | `appleWebApp` in `src/app/layout.tsx`; `--safe-top`, `overscroll-behavior-y` in `globals.css`; launch images not made, see "Questions" |
| The top: the large name in the content, then a fixed bar of 44 px with the name, the way back and one control | done | `src/components/top-bar.tsx`, `page-head.tsx` |
| The tabs of the area stay under it, and never a second row that stays | done | `Tabs` in `src/components/tabs.tsx` |
| The way back leads to where the person came from | done | `src/lib/trail.ts` with 7 tests, `src/components/trail.ts`, `back-link.tsx` |
| Nós: its levels reduced to the tabs of the area and the way back (C45, the frame) | done | a place, a city and a tip have their own name in the place of "Nós" and its tabs; the second choice of a tab stays in the content |
| One pill that creates, on every screen that creates something; an icon on the way down | done | `src/components/pill.tsx`, `acts.tsx`; the table below |
| The strip "Importar fatura, Lançar", the round "+" of "Registros", the buttons in the heads of blocks and the foot of lists go, on a phone (C46) | done | the same |
| Secondary actions in the "⋯" of the top | done | `Trailing` in `top-bar.tsx` |
| "Lembretes" can create one (C47, that part) | done | `createReminder` in `src/app/lembretes/actions.ts`, by the rules of `src/lib/reminders.ts` |
| From 1024 px the frame is as it was | done | the pictures of a computer, below |
| Version, changelog, `CLAUDE.md`, `DECISIONS.md` | done | `CLAUDE.md` keeps 79 lines |
| Lint, types, `npm test`, build, pgTAP | done | clean; 431 unit tests; 1,471 pgTAP tests in 29 files |
| No SQL, no dependency | done | nothing under `supabase/`; `package.json` changed only in its version |

## Where each action is on a phone

| Screen | Pill | "⋯", or the pencil when it is the only one |
| --- | --- | --- |
| Hoje | Nova nota | |
| Mês; Mês a mês; Agrupado; Análise | Lançar | Importar fatura |
| Lançamentos, Lista | Lançar | Importar fatura, Selecionar |
| Futuro | Lançar | Importar fatura, Nova recorrência |
| Tarefas; Compras | Nova tarefa; Novo item | |
| Datas | Nova data | Novo vencimento |
| Viagens, Próximas and Feitas | Nova viagem | |
| One trip: Visão geral and Custos; Roteiro; Checklist | none; Nova parada; Novo item | Editar a viagem; and Nova reserva; and Copiar de outra viagem |
| Cidades; one city | Nova cidade; Nova dica | ; Mudar a cidade ou a capa |
| One tip; one place | none; Nova visita | Editar a dica; Editar o lugar |
| Lugares, Visitados; Quero ir | Nova visita; Adicionar lugar | |
| Retrospectiva, Momentos | Guardar um momento | |
| Registros; one record | Novo registro; none | ; Editar |
| Lembretes | Novo lembrete | |

"Compras" and the checklist of a trip had a field as the last line of the list. On a phone it is now in the sheet of the pill, which stays open and takes one after the other, and says "Na lista: …" of the last.

## The first screen of a phone

At 390 x 844, how much of the screen is content: what is between the last part of the frame at the top (the name and its controls, the tabs of the area, the way back) and the first at the foot (the strip or the bar), less the pill. A sentence under a name counts as content. Both versions were built and measured by the same rule.

| Screen | 3.22.0 | 4.0.0 |
| --- | --- | --- |
| Hoje | 83.8% | 84.1% |
| Análise | 68.5% | 78.1% |
| Futuro | 68.5% | 78.1% |
| Importar fatura | 80.7% | 87.1% |
| Lançamentos, Lista | 68.5% | 78.1% |
| Lançamentos, Agrupado | 68.5% | 78.1% |
| Lançamentos, Mês a mês | 68.5% | 78.1% |
| Mês | 68.5% | 78.1% |
| Novo lançamento | 72.5% | 78.9% |
| Compras | 76.2% | 77.7% |
| Datas | 76.2% | 77.7% |
| Tarefas | 76.2% | 77.6% |
| one city | 68.1% | 85.1% |
| Cidades | 76.2% | 77.5% |
| one tip | 68.1% | 84.7% |
| one place | 68.1% | 85.0% |
| Lugares, Visitados | 76.2% | 77.6% |
| Lugares, Mapa | 76.2% | 79.7% |
| Lugares, Quero ir | 76.2% | 77.2% |
| Em números | 76.2% | 79.7% |
| Onde já estivemos | 80.7% | 87.1% |
| Retrospectiva | 76.2% | 76.4% |
| one trip | 64.8% | 74.1% |
| Viagens, Próximas | 76.2% | 77.4% |
| Viagens, Custos | 76.2% | 79.7% |
| Viagens, Feitas | 76.2% | 77.4% |
| Registros | 80.7% | 84.7% |
| one record | 85.2% | 87.1% |
| Novo registro | 77.0% | 78.9% |
| Lembretes | 80.7% | 84.6% |
| Pendências | 80.7% | 87.1% |
| Conta e mais | 80.7% | 87.1% |
| Para arrumar | 80.7% | 87.1% |
| Calendário | 80.7% | 87.1% |
| Exportar | 80.7% | 87.1% |
| Subcategorias | 80.7% | 87.1% |
| Novidades | 80.7% | 87.1% |

It falls on none of the 37. "Lançamentos" shows its first two transactions; before, none.

## The fault to guard against

Production build against the local database, two invented members, on a phone (390 and 320 px), each round with rows of its own.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| No base screen has less content on its first screen; "Lançamentos" shows transactions there | 37/37; 1/1 | not run |
| Scrolled down and up in twelve steps: nothing in the page moves when the bar comes or leaves, by the place of each thing and by the browser's own measure of shifts | 74/74 | 12/74 |
| The bar: 44 px, from edge to edge, with a ground, the name of the screen, one control at the right at most, controls of 44 px | 56/56 each | not run |
| The way back on every deeper screen, and on no other | 56/56 | not run |
| Never a second row that stays but the tabs | 56/56 | not run |
| Each of 37 addresses has its pill, or none | 37/37 | not run |
| Each control of before is gone from the page | 37/37 | 22/37 |
| The top holds what the table above says and nothing else, and what is in it opens | 37/37; 10/10 | not run |
| The pill: 48 px high, 16 px from the edge and above the bar | 22/22 | 0/22 |
| An icon on the way down, its words on the way up, the same name for a screen reader | 19/19 each | 0/18; not run |
| It opens with the keyboard, one dialog over it, and has the focus again after Escape | 22/22; 21/21; 21/21 | not run |
| Eight kinds of thing made through the pill, seen in the database | 10/10 each | not run |
| "Compras" and the checklist: three in a row, the field empty and with the focus after each | 30/30 each | not run |
| A reminder with no title, or to pay a card, is refused and says why | 2/2 | not run |
| An empty shopping list: "Leite" opens the sheet with it in the field, and saves nothing | 10/10 each | 0/10 |
| The way back: from a record to the search it was found by, as far down as it was; from a place to its filter; from a city to the stop of the trip; from "Conta e mais" to where it was opened | 10/10 each | the last three 0/10 |
| With nothing before, to the screen above; after the browser's own "Voltar", still up and never forward | 10/10 each | not run |
| The night line, the pill, the bar and the top all there, none over another; also with text at 200% | 60/60 | 50/60 |
| At the end of every page with a pill, nothing is under it; 390, 320, and 320 px with text at 200% | 66/66 | 65/66 |
| With reduced motion the states are the same | 10/10 | not run |
| With the clock of an iPhone (59 px) and its home indicator (34 px) given by hand: the name and controls under the clock, the bar over the indicator with its buttons above it, the pill above the bar, the top bar covering what is under the clock, the tabs right below it | 37/37; 37/37; 22/22; 27/27; 18/18 | not run |

Always:

| What was done, or seen | Result |
| --- | --- |
| Launch, edit, delete a transaction; tick a chore and undo; import a statement and undo; change several and undo, seen in the database | 10/10 each |
| Every address with the keyboard alone: each control reached, named, and with its focus shown | 37/37 each |
| Nine dialogs with the keyboard | 9/9 each |
| 320, 390 and 1280 px, and 320 and 390 px with text at 200%: nothing scrolls sideways, no text cut or out of its container | 37/37 each; and 29/29 each in an empty household |
| Every text on every address, as drawn, at 4.5:1 or more | 37/37, and 29/29 empty (the lowest is 5.31:1) |
| The checks of phase 39 and of phase 40 | pass; one of phase 40, a tab seen ten seconds ago with no frame without the page, failed 1 time in 10 in one run and 0 in 30 when repeated |

**Found by the checks and corrected:** with text at 200% the words of the longer pills were cut; and in an empty "Compras" the examples led to a field that a phone no longer has.

**Found in the pictures and corrected:** on a screen with a sentence under its name, or a record, the name went up behind the way back with no ground between them; and the count on the bell was cut by the top edge.

## The pictures

`fase-41`: the same 369 states at the two sizes (738 pictures), none missing, none not taken; no error of the page outside the failure pictures; nothing scrolls sideways. Compared with `fase-40`, made on the same day.

**On a computer** the frame is as it was. Pixel by pixel, 307 of the 369 first screens differ from 3.22.0 only in the number of the version at the foot of the rail, and 8 in nothing. The other 54: the conversation and the forms that show the hour, as the two households were made two hours apart; the papers drawn by chance; "Lembretes", with its new button; "Vencimentos" with its new word; maps, whose tiles are drawn at slightly different moments; and pictures taken at the end of a page of Finanças, which is 24 px shorter there (46 pictures): an empty space that the strip left.

**On a phone** 224 states changed in something that is measured, as the phase asks:

| What | Where |
| --- | --- |
| "Nós" and its tabs are no longer over a city, a tip or a place, which are called by their own name | 11 fewer words and 4 fewer controls, about |
| "Importar fatura", "Selecionar", "Nova recorrência", "Nova reserva" and "Copiar de outra viagem" are one tap further, in the "⋯" | 22 states |
| The word of the way back ("Conta e mais", "Viagens") is an arrow named "Voltar" | every inner page |
| Pages are 16 to 144 px shorter, or up to 40 px taller where there was no strip and there is a pill, whose room is at the end | every page |

No heading was lost but "Nós", as said, and no figure changed.

**Seen**, at both sizes, the base screens at the top and scrolled, and on a phone the empty, waiting, failed and selection states. The first screen of "Lançamentos" shows two transactions; the pill covers the end of one or two rows until the page moves, and they are free at the end of the page. Corrected after this look: a place that failed to open was called "Viagem"; its picture and those of a city, a tip and a trip were made again.

**The tools:** what is not on the screen of a phone is looked for in the "⋯", and that tap is counted (`lib/steps.mjs`, `lib/shoot.mjs`). No state changed its name.

**What a page weighs:** 13 to 40 kB more script than in 3.22.0 (of 218 to 335), as the top, the pill and the sheet are now in every page. On a phone with a simulated 4G the largest paint moved 12 ms in the median (from 76 ms sooner to 64 ms later), and the reads are the same on all 37 pages.

## Deviations

- **An empty page whose button is that same action has no pill** ("Tarefas", "Viagens", "Registros" with nothing): two ways to the same form would be one too many. In Finanças the pill is there always. An empty "Compras" has the pill, as its sheet stays open while the list fills.
- **The second choice of a tab stays in the content** (Próximas, Feitas, Custos, Mapa; Visitados, Quero ir; the year of Retrospectiva): the brief asks for one row that stays.
- **The tabs do not stay when they take more than one row**, which happens with large text.
- **Left where they were**: the line that adds a subcategory (there is one for each category), the photos of a tip, "Adicionar compras" of a trip, and "Deixar um recado no mural", which is the first step of an empty "Hoje".
- **No pill while transactions are being chosen**, nor on "Novo lançamento", "Novo registro" and "Importar fatura", which are tasks with a button of their own.
- **Words changed because they became untrue**: "Lembretes" no longer says that a reminder is born only in the conversation, and "Vencimentos" names "Novo vencimento".

## Verified, and where

- On the agent's machine: everything above, on a production build against a local database, with two invented members.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- A real iPhone: the installed app, the clock and the home indicator over it, the edge swipe and the real keyboard. The two insets were given by hand to the browser, which is not the same.
- A real screen reader: its tree was read.

## Hosted database

Nothing applied, and nothing called.

## Weight

- Lines of code under `src/` (TypeScript and CSS): 40,918 (40,371 before).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 70 (29 SQL, 41 TypeScript), one more.
- Files in `supabase/migrations`: 34, unchanged.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

1. Launch images (the picture that iOS shows while the installed app opens) need one file for each size of iPhone. Are they wanted, and for which phones? Without them iOS shows the colour of the app.
2. "Guardar um momento" is the longest pill, more than half of a phone wide until the page is scrolled. Is a shorter word wanted?
3. On a phone "Importar fatura" is now two taps from Finanças, and one from "Conta e mais". Is that right for something done a few times a month?

## Follow-ups for the owner

Ten things to look at on the installed app:

1. Open it from the home screen: the clock and the battery stand on the colour of the app, over nothing.
2. The bar at the foot stands above the line of the iPhone, and its five buttons are easy to press.
3. Scroll "Lançamentos": the name goes to the small bar at the top, the tabs stay under it, and nothing jumps.
4. Scroll down and then a little up: "Lançar" becomes only its "+", and its word comes back.
5. Press "Lançar" and write in a field: the sheet and its button stay above the keyboard.
6. In "Compras", press "Novo item" and write three in a row without closing.
7. Open a record from a search and press the arrow at the top: the search is as it was, at the same height.
8. The same with the finger from the left edge of the screen.
9. Leave the app for ten minutes and come back: the top, the pill and the page are where they were.
10. Pull the page past its top and past its end: no other colour shows behind it.
