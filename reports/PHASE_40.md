# Phase 40 report

## Header

- Phase: 40 — feedback, waiting, empty and failed
- Version: 3.22.0 (média)
- Date: 2026-12-26
- Pull requests: one, with this file in it: "Phase 40: o app responde (3.22.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Left from phase 39

- Phase 39 was merged as one pull request, #586, commit `a37d7f3` of `main`, and production was built from it in one deployment (its state was read on Vercel; the app in production was not opened).
- **The page of "Lançamentos" that stayed waiting: the cause.** It is the compression of `next start`, not the app. On a server just started, 5 of 6 runs of the check failed with it, with warnings of too many listeners for `drain` on one answer; with `compress: false` in the copy that is checked, 0 of 6, with no warning. The answer waits for a `drain` that the gzip of `next start` never gives. By the documentation of Next that compression belongs to `next start` and to a server of one's own; Vercel compresses by itself. So nothing was changed in the app, and the checks of this phase ran without it. That production never had this is concluded from the documentation, not observed there.
- **Its question**, a height of its own for a menu with one or two buttons, is still open.

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| Done: the tick, the struck title, the row that holds and folds, the night line that enters and leaves, with no timer | done | `src/components/motion.ts`, `row-action.tsx`, `done-line.tsx`, `globals.css` |
| Saved: the row is lit, and a new one is brought into sight | done | `followSaved` in `motion.ts` |
| Could not: said beside the thing, with "Tentar de novo" | done | `Beside` in `row-action.tsx`: ticks, ways out, tips, the checklist of a trip. Where the thing has no row that stays (countries, the selection of transactions, an undo) the line at the foot says it, with the same button |
| Waiting: name and tabs stay; one shape per page, after 150 ms, with no shimmer | done | `src/components/shapes.tsx`, `loading.tsx`, and the 19 `loading.tsx` |
| Blocks arrive on their own | done | `src/components/part.tsx`: 13 blocks of "Hoje", the four tabs of Finanças and "Casa" |
| Reads repeated in one request are shared | done, and it lowers no count | `cache` of React in `finance.ts`, `house.ts`, `trips.ts`, `tips.ts`: the blocks that now read by themselves ask for nothing twice. The number of reads of a page is the same as before; see below |
| A screen seen a moment ago shows what it had, and is read again behind | done | `staleTimes.dynamic` in `next.config.ts`, `src/components/reread.tsx`, `src/lib/feedback.ts` with its test |
| Back after more than five minutes hidden, the app reads again; never over a field in use or a sheet with changes | done | `Awake` in `reread.tsx` |
| Empty: every empty state by the pattern | done | `Empty` in `block.tsx`; the table below |
| Failed: every page and every part, with a sentence of its own | done | `lost.tsx`, `page-failed.tsx`, `part-failed.tsx`, the `error.tsx` of each route |
| Version, changelog, `CLAUDE.md`, `DECISIONS.md` | done | `CLAUDE.md` keeps 79 lines |
| Lint, types, `npm test`, build, pgTAP | done | clean; 424 unit tests; 1,471 pgTAP tests in 29 files |
| No SQL, no dependency | done | nothing under `supabase/`; `package.json` changed only in its version |

## What was possible for a screen already seen

Next keeps a page that was seen, by its address, for as long as `staleTimes.dynamic` says: five minutes here. That is a setting of the framework marked experimental, and no dependency. What was made around it:

- a page kept for more than 30 seconds is read again behind what it shows;
- a younger one is not, since reading one page again makes the router forget all the others that it keeps;
- every action that saves makes the router forget them all, so nothing old is shown after a change made here. What the other person changes is seen within those 30 seconds, or on the next visit;
- signing in and signing out forget them too.

| A tab seen before, pressed again | Result |
| --- | --- |
| Ten seconds later: its content is there | 10/10, in 16 to 29 ms, with no read of the database |
| A minute later: its content is there at once, and a transaction made meanwhile by another way appears by itself | 10/10 |

**Before and after, a first visit.** Measured by the tools of the pictures, once per address, from an empty cache: a phone on Fast 4G with the processor four times slower, and a computer with neither. Paint is the largest one, in ms; under 300 ms of difference is noise.

| Address | Reads before | Reads now | Phone before | Phone now | Computer before | Computer now |
| --- | --- | --- | --- | --- | --- | --- |
| / | 11 | 11 | 780 | 744 | 400 | 220 |
| /financas | 18 | 18 | 816 | 784 | 188 | 228 |
| /financas/lancamentos | 24 | 24 | 784 | 816 | 424 | 308 |
| /financas/lancamentos?visao=meses | 18 | 18 | 760 | 756 | 248 | 240 |
| /financas/lancamentos?visao=grupos | 18 | 18 | 716 | 732 | 208 | 404 |
| /financas/futuro | 13 | 13 | 736 | 784 | 404 | 244 |
| /financas/analise | 12 | 12 | 788 | 776 | 256 | 348 |
| /financas/importar | 19 | 19 | 744 | 720 | 192 | 220 |
| /financas/novo | 7 | 7 | 716 | 708 | 140 | 128 |
| /lar | 12 | 12 | 716 | 744 | 400 | 420 |
| /lar?ver=compras | 7 | 7 | 708 | 732 | 92 | 88 |
| /lar?ver=datas | 7 | 7 | 776 | 736 | 408 | 160 |
| /nos | 8 | 8 | 716 | 708 | 200 | 192 |
| /nos?ver=viagens&visao=feitas | 9 | 9 | 944 | 924 | 236 | 240 |
| /nos?ver=viagens&visao=custos | 8 | 8 | 704 | 712 | 192 | 184 |
| /nos?ver=viagens (one trip) | 11 | 11 | 784 | 792 | 184 | 188 |
| /nos?ver=viagens&lista=cidades | 11 | 11 | 860 | 880 | 240 | 252 |
| /nos?ver=viagens (one city) | 12 | 12 | 1020 | 832 | 212 | 208 |
| /nos?ver=viagens (one tip) | 10 | 10 | 716 | 760 | 152 | 124 |
| /nos?ver=viagens&lista=paises | 9 | 9 | 856 | 840 | 136 | 160 |
| /nos?ver=lugares | 8 | 8 | 792 | 812 | 208 | 164 |
| /nos?ver=lugares&lista=quero | 8 | 8 | 844 | 724 | 188 | 128 |
| /nos?ver=lugares&lista=mapa | 8 | 8 | 2344 | 2316 | 700 | 692 |
| /nos?ver=lugares (one place) | 7 | 7 | 788 | 816 | 208 | 204 |
| /nos?ver=retrospectiva | 11 | 11 | 796 | 808 | 216 | 396 |
| /nos?ver=retrospectiva&parte=numeros | 13 | 13 | 760 | 756 | 212 | 368 |
| /registros | 10 | 10 | 788 | 796 | 200 | 220 |
| /registros (one record) | 14 | 14 | 728 | 740 | 400 | 244 |
| /registros?novo=1 | 10 | 10 | 748 | 728 | 176 | 240 |
| /lembretes | 6 | 6 | 712 | 736 | 380 | 424 |
| /pendencias | 7 | 7 | 708 | 716 | 376 | 168 |
| /mais | 9 | 9 | 692 | 696 | 224 | 104 |
| /mais/arrumar | 8 | 8 | 684 | 732 | 192 | 160 |
| /mais/calendario | 6 | 6 | 748 | 712 | 144 | 128 |
| /mais/exportar | 10 | 10 | 692 | 732 | 108 | 96 |
| /mais/subcategorias | 15 | 15 | 744 | 720 | 380 | 104 |
| /novidades | 5 | 5 | 716 | 724 | 160 | 152 |

So a first visit is neither lighter nor faster: **the reads of a page are as many as before, on every page**, and the paint differs by noise. Every request that a page makes was then recorded whole, with its parameters: none is asked twice, on 37 addresses. What repeats by name (`finance_totals`, eight times on "Mês") asks for different periods and groups each time; fewer would take a function of the database that answers several at once. **The price** is 9 to 27 kB more of script on a page (the failures and the re-reading are of the browser); on "Mês", none. What this phase makes faster is the second visit, above, and what is seen while the first one comes.

## The fault to guard against

Production build against the local database, two invented members, each round with rows of its own, half on a phone and half on a computer.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| A chore, a reminder, a note, an item and a tip ticked with the keyboard: the mark is in and the title struck within 90 ms | 50/50 | not run |
| The row holds 400 ms, then folds | 50/50 | 0/20 |
| It is saved; the line says so inside a `status`, with a button "Desfazer" in the tree of a screen reader | 50/50 | not run |
| "Desfazer" reached with Tab and pressed with Enter: undone in the database, the row back whole, with the focus on it | 50/50 each | not run |
| The same for a transaction launched from the sheet and for a country marked | 20/20 each | not run |
| With no network, each of the five kinds: said in the row, the mark and the row as before, "Tentar de novo" does it | 50/50 each | 0/50 |
| In each of those rows, at 390 and 1280 px, at 320 px, and at 320 and 390 px with text at 200%: "Tentar de novo" is inside the notice and not over its words | 50/50; 25/25 each | 20/50; 0/25 each |
| Refused by the database: the same | 5/5 | 0/5 |
| The same for an item of a checklist (in its row) and a country (at the foot) | 10/10 each | not run |
| An undo that fails says so and can be tried again; so can what a pin of the map tells | 4/4 each | not run |
| A new row is lit once and is in sight; a changed one is lit | 10/10 each | not run |
| Every read held 0.1, 0.5 and 3 s: name and tabs do not move, the page never goes, and comes | 10/10 each | not run |
| "Hoje" on its way: its name and its two round buttons stand where they will when it comes | 4/4 | 0/4 |
| No shape in the first 150 ms, with each of the three waits | 10/10 each | 0/10: it was there at 16 ms |
| Held 3 s: the shape is under the tab that was pressed, and a screen reader is told "Carregando…" | 10/10 | not run |
| A page of a minute ago is read again behind | 10/10 | 0/10 |
| Six minutes hidden: what was made meanwhile appears, in the same page | 10/10 | not run |
| Four minutes: nothing is read | 10/10 | not run |
| Six minutes, with a field in use: it waits, what was typed stays, and it reads once the field is left | 10/10 each | 0/10 |
| Six minutes, with a sheet not saved: the same | 10/10 each | 0/10 |
| Six minutes, with no network: the page stays | 10/10 | not run |
| Nine blocks whose read is refused, one at a time: each says its own sentence, the rest of the page is there, "Tentar de novo" brings it | 18/18 each | not run |
| A list that failed, and then a filter; a block that failed, and the app back after six minutes: it comes | 1/1 each | 0/1 each |
| One member leaves and the other signs in, in the same tab: nothing private of the first is ever drawn | 10/10 | not run |
| An empty household: twelve empty states say one sentence, have their action once, and it opens its form | 24/24 each | not run |
| "Compras" with nothing: "Leite" fills the field and saves nothing | 10/10 | not run |

Always:

| What was done, or seen | Result |
| --- | --- |
| Launch, edit, delete a transaction; tick a chore and undo; import a statement and undo; change several and undo, seen in the database | 10/10 each |
| Every address with the keyboard alone: each control reached, named, and with its focus shown | 37/37 each |
| Nine dialogs with the keyboard | 9/9 each, 7/7 ask |
| 320, 390 and 1280 px, and 320 and 390 px with text at 200%: nothing scrolls sideways, no text cut or out of its container | 37/37 each; and 29/29 each in an empty household |
| Every text on every address, as drawn, at 4.5:1 or more | 37/37, and 29/29 empty (the lowest is 5.31:1) |
| The checks of phase 39 (ways out, unsaved changes, contract, history, "Lançar", reduced motion) | pass |
| A save, from the press to the closed sheet | 40/40 under 3 s, median 706 ms |

**Found by the checks and corrected:** a block that failed stayed failed when a filter changed, as Next forgets a failure only on another route; and the first page of "Registros" scrolled sideways at 320 px with text at 200%, which is older than this phase.

**Found in the pictures and corrected**, each with a check that did not exist before and that fails on the version of before: while "Hoje" was on its way its name stood 6 px lower and its round buttons 24 px lower than in the page; and "Tentar de novo" stood over the words of a notice when these took two lines of a phone.

## The words

Every new sentence, for the coordinator to read. "—" where nothing was there.

### Empty

| Where | Before | Now (sentence / what it is for / action) |
| --- | --- | --- |
| Hoje | Nada para hoje. | Dia livre. / Nada vence hoje e a casa está em dia. / Deixar um recado no mural |
| Hoje, Mural | O mural está vazio. Toque em “Nova nota” para deixar um recado. | Nenhum recado. / O que vocês dois precisam ver ao abrir o app fica aqui. / Nova nota |
| Mês | three figures of R$ 0,00 | Nada lançado em dezembro. / Aqui você vê quanto entrou, quanto saiu e para onde foi. / Novo lançamento |
| Lançamentos, Lista and Agrupado | Nenhum lançamento neste período. Comece em “Lançar”. | Nenhum lançamento neste período. / O que você lança ou importa de uma fatura aparece aqui. / Novo lançamento |
| Mês a mês | Nada recebido nem gasto neste período, até hoje. (or: Nada lançado para este período.) | the same / as above / Novo lançamento |
| The three, with filters | Nada com estes filtros neste período. Mude os filtros ou o período. | Nada com estes filtros. / Mude a busca, os filtros ou o período. / "Limpar filtros" stands above |
| Futuro, months ahead | Nada lançado para os próximos meses. As parcelas de uma compra parcelada aparecem aqui. | Nada lançado para os próximos meses. As parcelas de uma compra aparecem aqui, mês a mês. |
| Futuro, instalments | Nenhum parcelamento em aberto. Para criar um, lance uma compra no cartão e marque “Parcelado”. | Nenhum parcelamento em aberto. / Uma compra no cartão marcada como “Parcelado” fica aqui, com quantas parcelas faltam. / Lançar uma compra |
| Futuro, every month | Nenhuma recorrência cadastrada. Os custos que se repetem todo mês aparecem aqui. | Nenhuma recorrência ainda. / Aluguel, escola, assinaturas: o que se repete todo mês fica aqui, com o que já foi pago e o que falta. / Nova recorrência |
| Análise | Ainda não há um mês completo para comparar 2026 com 2025. Escolha outro ano. | Ainda não dá para comparar 2026 com 2025. / A comparação usa os meses completos dos dois anos, e nenhum deles está completo ainda. Escolha outro ano. |
| Tetos | Nenhum teto definido. | Nenhum teto definido. Um teto mostra quanto de uma categoria já foi gasto no mês. |
| Casa, Tarefas | Nenhuma tarefa ainda. Crie a primeira em “Nova tarefa”. (and four blocks with nothing) | Nenhuma tarefa ainda. / O que se repete na casa fica aqui, com o dia de fazer e de quem é a vez. / Nova tarefa |
| Compras | Nada na lista. Escreva o primeiro item aqui embaixo. | Nada faltando. / O que acabar em casa entra aqui e sai quando alguém comprar. / Adicionar item, and Leite, Pão, Papel-toalha |
| Datas | Nenhuma data ainda. Guarde a primeira em “Nova data”. | Nenhuma data ainda. / Aniversários e datas da casa ficam aqui, com quantos dias faltam. / Nova data |
| Viagens, none at all | Nenhuma viagem ainda. Comece uma em “Nova viagem”. | Para onde vocês vão? / Uma viagem junta roteiro, reservas, checklist e custos. / Planejar uma viagem |
| Viagens, none ahead | Nenhuma viagem pela frente. Comece uma em “Nova viagem”. | Nenhuma viagem pela frente. / A próxima fica aqui, com o roteiro, as reservas e o que falta fazer. / Nova viagem |
| Custos of all trips | Nenhuma viagem tem compras ligadas ainda. Abra uma viagem e, em “Custos”, use “Adicionar compras”. | Nenhuma viagem tem compras ligadas ainda. / Quanto cada viagem custou aparece aqui, lado a lado. Abra uma viagem e, em “Custos”, use “Adicionar compras”. |
| Roteiro | Nenhuma parada ainda. A primeira, em “Nova parada”, dá as datas da viagem. | Nenhuma parada ainda. / Uma parada é uma cidade com o dia de chegar e o de sair. A primeira dá as datas da viagem. / Nova parada |
| Checklist | Nada na lista ainda. Escreva o primeiro em “Novo item”. | Nada na lista ainda. / O que levar e o que resolver antes de ir fica aqui, para vocês dois marcarem. / "Novo item" is right below |
| Custos of a trip | Nenhuma compra nesta viagem ainda. | the same / As compras de “Viagens” feitas nos dias da viagem entram sozinhas. As outras, você adiciona. |
| Cidades | Nenhuma cidade ainda. Elas entram em “Nova cidade” ou com as paradas de uma viagem. | Nenhuma cidade ainda. / Cada cidade guarda as dicas de vocês. Elas também entram com as paradas de uma viagem. / Nova cidade |
| Dicas | Nenhuma dica ainda. Guarde a primeira em “Nova dica”. | Nenhuma dica ainda. / O que vocês querem ver, comer e comprar na cidade fica aqui, com as fotos. / Nova dica |
| Dicas, with filters | Nenhuma dica com esses filtros. Mude ou limpe os filtros. | Nenhuma dica com esses filtros. / Mude a busca ou os filtros. / Limpar filtros |
| Lugares, Visitados | Nenhum lugar ainda. Registre o primeiro em “Nova visita”. | Nenhum lugar ainda. / Os lugares aonde vocês foram ficam aqui, com a nota, os pratos e as fotos. / Nova visita |
| Lugares, Quero ir | Nenhum lugar na lista. Guarde aqui aonde vocês querem ir, em “Adicionar lugar”. | Nenhum lugar na lista. / Guarde aqui aonde vocês querem ir. / Adicionar lugar |
| Lugares, Mapa | Nenhum lugar ainda. Registre o primeiro em “Nova visita”. | Nenhum lugar ainda. / Os lugares de vocês aparecem aqui, cada um com seu pino. / Nova visita |
| A place with no visit | Nenhuma visita ainda. Registre a primeira em “Nova visita”. | Nenhuma visita ainda. / Cada visita guarda a nota, o que vocês pediram e as fotos. / Nova visita |
| Em números | Nenhum lançamento em 2026. | the same / O resumo do ano em números aparece aqui, com o que for lançado em Finanças. |
| Registros, with filters | Nenhum registro com estes filtros. Mude ou limpe os filtros. | Nenhum registro com estes filtros. / Mude os filtros ou a área. / Limpar filtros |
| Para arrumar | Tudo em ordem por aqui. | the same / Quando um lançamento pedir um acerto, ele aparece aqui. |
| Subcategorias | Nenhuma categoria tem subcategorias ainda. Comece uma aqui embaixo. | Nenhuma categoria tem subcategorias ainda. / Uma subcategoria detalha a categoria, como “Farmácia” dentro de “Saúde”. Comece uma aqui embaixo. |

"Lembretes", "Pendências" and the search of "Registros" have the pattern with the words they had. The first page of "Registros", the model, is as it was. A block that is often without anything on a page with other things stays one quiet sentence ("Nada nos próximos 7 dias."), as do the lists inside a sheet.

What is no longer shown with nothing to act on: the views of "Viagens" with no trip, the search of "Lugares" with no place, "Ver encerradas" with no purchase in instalments, the three zeros, categories and payers of a month with nothing, and the control in the head of a block whose empty state has it.

### Failed

Before, all said "Não consegui ler …. Tente de novo." Now, what did not come and what is safe:

| Where | Now |
| --- | --- |
| Hoje | Não consegui juntar o que é de hoje agora. Suas tarefas, lembretes e recados estão guardados. |
| Mês | Não consegui somar dezembro agora. Seus lançamentos estão guardados. |
| Lançamentos | Não consegui abrir os lançamentos agora. Eles estão guardados. |
| Futuro | Não consegui ler o que já está comprometido. Suas parcelas e recorrências estão guardadas. |
| Análise | Não consegui comparar os anos agora. Seus lançamentos estão guardados. |
| Importar fatura | Não consegui ler as faturas importadas. O que você já importou está guardado. |
| Novo lançamento | Não consegui preparar o formulário. Seus lançamentos estão guardados. |
| Tarefas; Compras; Datas | Não consegui ler as tarefas da casa. Elas estão guardadas, com quem fez cada uma. / Não consegui ler a lista de compras. Os itens estão guardados. / Não consegui ler as datas. Elas estão guardadas. |
| Viagens; one trip | Não consegui ler as viagens. Elas estão guardadas. / Não consegui abrir esta viagem. O roteiro, as reservas e o checklist estão guardados. |
| Cidades; one city; one tip | Não consegui ler as cidades. Elas estão guardadas, com as dicas. / Não consegui abrir esta cidade. As dicas estão guardadas. / Não consegui abrir esta dica. Ela está guardada, com as fotos. |
| Onde já estivemos | Não consegui ler onde vocês já estiveram. As marcas estão guardadas. |
| Lugares; one place | Não consegui ler os lugares. Eles estão guardados, com as visitas. / Não consegui abrir este lugar. As visitas e as fotos estão guardadas. |
| Retrospectiva; Em números | Não consegui abrir os momentos agora. Eles estão guardados. / Não consegui somar o ano agora. O que vocês guardaram continua aqui. |
| Registros; one record | Não consegui ler os registros. Eles estão guardados. / Não consegui abrir este registro. Ele está guardado, com os seus anexos. |
| Lembretes; Pendências | Não consegui ler os lembretes. Eles estão guardados. / Não consegui ler as pendências. Elas continuam esperando você. |
| Conta; Para arrumar; Calendário; Exportar; Subcategorias; Novidades | Não consegui ler a sua conta. Nada mudou nela. / Não consegui ver o que há para arrumar. Nada mudou nos seus lançamentos. / Não consegui ler o seu calendário. O link que você já usa continua o mesmo. / Não consegui abrir esta página. Seus dados estão guardados. / Não consegui ler as subcategorias. Elas estão guardadas. / Não consegui ler as novidades. O app continua o mesmo. |
| Parts | Não consegui ler o mural agora. / … o que está para vencer. / … os últimos registros. / … o que sai da conta agora. / … os tetos agora. / Não consegui somar as categorias agora. / … os lançamentos agora. / … as compras parceladas agora. / … o que se repete todo mês. / Não consegui comparar as categorias agora. / … a divisão da casa. / … o que foi feito. / … os vencimentos agora. Each with what is safe |

What fails in the browser itself, and not in a read, says instead of what is safe: "Se você tinha acabado de salvar alguma coisa, veja se ela já está aqui antes de salvar de novo."

### Waiting

There were no words, and there are none: a screen reader is told "Carregando o mês…" and the like.

## The pictures

`fase-40`: the same 369 states at the two sizes (738 pictures), none missing, none not taken; no error of the page outside the failure pictures; nothing scrolls sideways.

The run crossed midnight, and the invented household is made from the day it is made on. So the pictures of 3.21.0 were made again on the same day, in `fase-39-hoje`, and it is with these that `fase-40` is compared. 582 of the 738 pictures are the same in everything that is measured. The others are 41 empty, 26 waiting and 62 failed, which is what the phase changes, and 27 of normal states:

| Normal state | Why it differs |
| --- | --- |
| "Análise" with 2027 or 2028 (8 pictures) | There is nothing to compare: it is an empty state, with its new words |
| "Retrospectiva", last year, the jar with one open (6) | Papers drawn by chance, as always |
| "Novidades" (4) | It has this version |
| A new record saved (2) | Its address has another random id |
| Two conversations (4) | The household was made at 00:01, so a message of some minutes before is of the day before, and the line with the day stands between them |
| Records of "Saúde", a reminder done on a computer (3) | The picture of 3.21.0 was taken before the page had come; `fase-39` has the same measures as `fase-40` |

**No normal state changed its words, headings, things to press or taps because of the app.**

**Seen**, at both sizes, the base screens and every empty, waiting and failed state: the base screens are as they were; an empty page has one sentence, one line and one button where there were grey sentences; what waits has the outline of the page that comes, in its place; a failure of one block leaves the rest of the page there. The 22 pictures of "Hoje" were made again after the two corrections above.

## Deviations

- **"Nós" and "Registros" come whole.** Their blocks are few and read together; what was cut into parts is "Hoje", Finanças and "Casa". A trip, a city and a place are one read each.
- **A page kept for less than 30 seconds is not read again behind**, for the reason above. The specification asks for every one.
- **`12_phone.md` proposes a line after four seconds of waiting.** `docs/REDESIGN.md` has none, so it was left out.
- **"Compras" keeps its last line** with the field, under the examples: "Adicionar item" leads to it.
- **"Nada para hoje." stays in the head of "Hoje"**, over "Dia livre."
- **"Lançar" pressed while a tab of Finanças is still on its way** leads to its page and not to the sheet, as there is nothing to open it over yet.

## Verified, and where

- On the agent's machine: everything above, on a production build against a local database, with two invented members.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- A real iPhone, and how iOS tells the installed app that it is seen again: that was simulated by the event of the browser and a moved clock.
- A real screen reader: its tree was read.
- That Vercel never stalls as `next start` does: concluded from the documentation.

## Hosted database

Nothing applied, and nothing called.

## Weight

- Lines of code under `src/` (TypeScript and CSS): 40,371 (39,239 before).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 69 (29 SQL, 40 TypeScript), one more.
- Files in `supabase/migrations`: 34, unchanged.
- CI jobs: 1.

## Anything built that the prompt did not ask for

The three examples of "Compras" come from `12_phone.md` 5.7, which the phase names. Nothing else.

## Questions for the coordinator

1. The words of the two tables: which should change?
2. `staleTimes.dynamic` is marked experimental by Next. Is five minutes of memory in the browser what the owner wants, knowing that the other person's change may take up to 30 seconds and one more press to be seen?

## Follow-ups for the owner

To look at on the phone:

1. Tick a chore: the title is struck, the row stays for a moment and folds, and the line at the foot has "Desfazer".
2. Go from "Mês" to "Lançamentos" and back: the second time each is there at once.
3. Leave the app for more than five minutes and come back: it brings what the other person did, by itself.
4. In airplane mode, tick something: the row says that it could not, with "Tentar de novo".
5. Save a new date in "Datas": the page goes to it, and it is lit for a moment.
