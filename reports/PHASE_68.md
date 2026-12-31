# Phase 68 report

- Phase: 68 — work: companies, meetings and what was asked
- Version: 4.26.0 (média)
- Date: 2026-12-31
- Pull requests: one, with this file in it
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

**The real model was not used.** There is no key in the local environment. The phrases went through the real tools, the real loop and the database, with a model of straw that gives the calls a model would give. What the real one understands of a phrase, and how well it separates a long meeting, was not seen.

| Task | Status | Evidence |
| --- | --- | --- |
| The migration, as in the appendix | done | `20261231051735_phase68_work.sql`; `work_test.sql`, 98 tests |
| The conversation: companies, people, meetings, demands, search, undo | done | `src/lib/ai/work-tools.ts`, `decide` in `src/lib/work.ts`, the rules in `prompt.ts` |
| Trabalho: the list, a meeting, "Anotar reunião", "Empresas", the scene | done | `src/app/trabalho/`, `src/lib/ai/meeting-items.ts`, `scene-drawings.ts` |
| Hoje, Registros, Conta, the rail, the export, what a conversation is about | done | `trabalho/today.tsx`, `registros/work-fields.tsx`, `areas.ts`, `export.ts`, `talk-about.ts` |
| Records | done | `CHANGELOG.md`, `DECISIONS.md`, `CLAUDE.md` (79 lines), `docs/REDESIGN.md` section 35 |

## Checks: production build, local database, invented rows

| What was done | Times | Result |
| --- | --- | --- |
| Phrases 1 to 10 of the prompt, as written and as a voice is transcribed, with the model of straw | 5 each way | pass |
| One meeting told through the door of WhatsApp | 1 | pass: saved once, of its company, the name in one asterisk |
| A meeting saved from the page: plain, pressed twice, the answer lost, offline, with no assistant | 10 | pass: once, or not at all with the text still there |
| A demand ticked and undone: the page, its record, "Feitas", Hoje, the conversation | 10 | pass |
| The other member at 16 addresses with ids of the first, the search, the export, the tables | 3 | nothing of work |
| The other member's calendar and week, with an appointment of their own as control | 1 | theirs is there, nothing of work |
| Forms, a meeting edited and deleted alone or with all of it, 0 and 1 demand, one company | 3 | pass |
| 200 demands, four companies, a name of 80 letters, 30 items and none, at four widths | 2 | pass |
| Companies: made, the same name refused, a person put in and taken out | 4 | pass |
| Eight pages at 320, 390, 768, 1280, 1440 px and 390 with 200% text | 3 | pass |
| The scene on its way to Trabalho, phone and computer, Chrome and WebKit | 1 | seen; looked at, not measured |
| What shares a component: ticks of tips, chips of the areas, 19 other addresses, phone and computer | 1 | pass |
| Broken on purpose: a meeting sent again is not recognised | 1 | the check of the lost answer fails, as it should |
| Whole pgTAP, on a database made again from the migrations | 1 | 2,162 in 41 files, pass |
| Lint, types, `npm test` (678), build | | pass |

**Reads of the database.** Hoje: 19, and 18 in 4.25.0; the one more is `work_items`, made also for who has nothing of work, by the check of 4.26.0 beside 4.25.0. Trabalho with 200 demands: 10 in all, 95 ms for the answer of the server on this machine. "Novo registro" has one more too (11 and 10); Registros, Conta and Casa the same.

**Tokens.** What work adds to a message: 1,462 (tools 1,034, rules 384, and 44 for the line of two companies with their people). That line grows with the names, so a member with many people may pass 1,500.

## What was found on the way

- In "O que entendi", after "Ver o que entendi" every item showed "Pedido" on the screen, a decision too: React empties a form after its action. What was saved was right in the runs made. It was seen in a picture, not by a check; there is a check now.
- "nautica" could be made beside "Náutica". It is refused, at its field.

## Deviations

- The conversation asks of which company only when two things that were said disagree, when people of two companies are named, or when nothing tells. The page that is open gives way to what is said.
- An unknown company: nothing is saved, and the assistant offers to make it. An unknown person in a meeting is made, private, with no company.
- What is late has the tones of the rest of the app (warning up to 7 days, danger from the 8th), and not red from the first day.
- "Sem empresa" is a card only when it has something. A list stops at 200.
- The count at the top of Hoje does not have what is of work.
- A record that names a person of a company cannot be made of the two. One from before keeps the link; the other member does not see the name.
- A record from before, of the area "Trabalho" and of the kind request or commitment, is an open demand of its owner, also when it is shared.

## Not verified

The real model, as said above, and so a real audio. Production, beyond the state of the deployment. A real iPhone. The pages of work in WebKit, but for the scene. The scene with the server held at several times, and with reduced motion: it uses the code of phase 67.1, whose checks were not run again. One deliberate break was made, not one for each new check.

Hosted database: nothing applied and nothing read by the agent; the owner had applied the migration. No dependency added (18). Migrations: 48 files. Test files: 69, and 41 of SQL. CI jobs: 1. The phase: 66 files, some 3,360 lines added, 2,770 of them in the code of the app. Nothing built that was not asked for.

Time: from 02:20 to some 03:20 by the clock of the machine. Building and checking were not timed apart.

## Questions for the coordinator

1. Should a shared record of before, of the kind request, stay out of the open demands of its owner?
2. A demand told in the very words that are its title is called "Pedido de 27 de dezembro", by the rule that the app already had for titles. Should work have its own?

## For the owner, on WhatsApp (put your own names in the place of these)

1. "A Marina é minha gerente na Náutica": if there is no such company yet, it asks whether to create it; after your yes, both are saved.
2. An audio of a meeting: "Reunião com a Marina. Ela pediu pra revisar os custos até sexta, eu prometi mandar o relatório, e ficou decidido que a entrega é na segunda": the company, what was asked with its day, what you promised, what was decided, and an offer of one reminder.
3. "O que a Marina me pediu e ainda não fiz?": only what is open, with the days.
4. "Já mandei o relatório": it is marked as done. Then "desfazer": it is open again.
5. With two companies, "pediram pra revisar os custos": it asks of which one, and saves nothing until you answer.
