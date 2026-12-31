# Phase 68.1 report

**The real model was used, on the local database.** The key was not there when the phase began; the owner put it there while it ran. Its rounds found four faults that the model of straw had hidden; they are put right.

- Phase: 68.1 — work understands better what is told
- Version: 4.26.1 (pequena)
- Date: 2026-12-31
- Pull requests: one, with this file in it
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

| Task | Status | Evidence |
| --- | --- | --- |
| 1. A person is only made of a name | done | `isPersonName`, `isNobody` in `src/lib/work-said.ts`, 20 names and 20 that are none in its test; "Pessoa nova: Rosa." is added by the server (`agent.ts`) |
| 2. The company of what was just spoken of | done | `companyOf`, `goesOn`, `corrects`, `isNewStatement`, with tests; `settle` in `work-tools.ts` |
| 3. The words of a demand | done | `toDo`, `othersPromise`, `itemLine`; the form by `inOurWords`; the title by `pageTitle` in `entries.ts` |
| 4. "O que meu gerente me pediu?" | done | `askedAndPromised` in `work-tools.ts`: what was asked, then what was promised, in one text of the server |
| 5. The real model | done | `scripts/work-phrases.mjs`, by hand, on the local stack only |
| Records | done | `CHANGELOG.md`, `DECISIONS.md`, `CLAUDE.md` (79 lines), `docs/REDESIGN.md` section 35 |

## Checks: production build, local database, invented rows

| What was done | Times | Result |
| --- | --- | --- |
| **The real model**: the eleven phrases of the prompt, last round | 3 each | pass, but for one of the 66 answers looked at (see "Not verified") |
| The real model: "Anotar reunião", two texts, seen and not saved | 6 each | pass: what Tomás was to do is a note, demands begin with what is to be done |
| The question of the company and its answer; an answer that is no company; "deixa pra lá" (model of straw, as written and as a voice) | 10 each way | pass: saved once, with the words of both messages |
| The other phrases, those of phase 68, a meeting refused by `save_entry` (model of straw) | 3 each way | pass |
| "Desfazer" of a demand that made a person, and of one of a person already there | 3 each way | both go; who was there stays |
| "Anotar reunião" saved from the page, 390 and 1440 px, and the title of the record | 3 | pass; pictures looked at |
| A meeting sent twice, with the answer lost; the page of a meeting (phase 68) | 3 | pass |
| The other member: 16 addresses, search, export, tables, the conversation | 3 | nothing of work |
| Broken on purpose: the company as the model gives it, the words of the question lost, who is new not undone | 1 | the checks fail, as they should |
| Lint, types, `npm test` (690), build | | pass |

**Tokens.** What work adds to a message: 1,594 (tools 1,062, rules 490, and 42 for the line of two companies with their people). The limit is 1,600; it was 1,462. With more names that line grows, so a member with many people passes 1,600.

## What the real model showed, and the straw one did not

- Asked what Marina had asked, with a promise alone, it left the promise out in 2 of 3. What was asked and what was promised came apart; now the server writes them as one text.
- "Pessoa nova: Rosa." was not on a line of its own in 1 of 3. The server now adds it after the answer.
- In "Anotar reunião", "o Tomás ficou de mandar os números" became a promise of the member in 1 of 3, when Tomás was not known yet. The name that the model gives is now looked at too.
- "Reunião com a Marina na quarta passada", with nothing told of it, got the day of yesterday in 5 of 17, and no company: in the 8 whose calls were looked at, all 3 that failed were saved by `save_entry`. The rule now says that such a meeting is `meeting_save`, and `save_entry` refuses it once in a turn. Made to begin by `save_entry`, the real model came back to `meeting_save` in 10 of 10. This touches `save_entry`, which is of the rest of the assistant: only for a past meeting with a person of a company.

## Deviations

- "Meu gerente", while nobody is known to be that, is left out of what is saved, with no question. In a question ("o que meu gerente me pediu?") the assistant still asks the name.
- A correction ("não é mesclar, é juntar") while the thing is still saved is refused by the tool until `undo_last` is called, so that there are never two.
- `scripts/work-phrases.mjs` signs in as a member of the local stack, refuses any other computer, and refuses a member who has companies. It removes only what it made.

## Not verified

- A real audio, the door of WhatsApp with the real model, and production, beyond the state of the deployment. A real iPhone.
- The real model is not the same twice. In the last round "tenho que trocar o cabo do servidor" was once kept as a plain record, of no company, with no question; in all the rounds it asked in 21 of 22. It was never put in the wrong company. The phrase does not say that it is of work, so nothing in the server can tell. Once, too, "e também mandar a planilha" was kept as promised and not as asked by Marina.
- pgTAP was not run: no SQL changed.
- While the script was being written, its first clean-up removed one invented record of the local database of the checks. It now removes only the ids that it made. Nothing of the owner was there.

One round of the page checks failed at first for the other member: what was seen was the title of a question that they themselves had asked in the check before. With that conversation away, all pass; the check of the conversation now asks the database whose each row is.

Hosted database: nothing applied and nothing read. No dependency added. No migration. The key was read into the memory of the check from the owner's local file, on the owner's word, and is in no file, log or commit.

Time: from 09:29 to some 10:20 by the clock of the machine, about 50 minutes; from 09:48 on, most of it was the real model and what it showed. Building and checking were not timed apart.

## For the owner, on WhatsApp (put your own names in the place of these)

1. "Pediram pra eu revisar os custos": it asks of which company, and saves nothing until you answer; nobody is made.
2. "A Marina pediu pra revisar os custos", then "e também mandar a planilha": the second goes to the same company, and it says which.
3. "Reunião com a Marina ontem, ia mesclar os relatórios": "Você prometeu: mesclar os relatórios". Then "não é mesclar, é juntar": one record, corrected.
4. "O que a Marina me pediu?": what she asked, and then what you promised in the meetings with her.
5. "A Rosa pediu acesso ao painel", with somebody new: "Pessoa nova: Rosa." Then "desfazer": both go.
