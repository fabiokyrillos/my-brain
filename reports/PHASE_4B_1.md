# Phase 4B.1 report

## Header

- Phase: 4B.1 — the question "which chore?" lists only what is pending, as a numbered list
- Date: 2026-12-21
- Pull requests: #465 My Brain v2, Phase 4B.1: "which chore?" lists only what is pending; the second one, Phase 4B.1 report: production check and merge commit, changes only this file
- Commit on `main` after the merge of #465: `4e59faa3044b4c58be5c3d0efb9ace8789f73e1b`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. The text of a quoted "Casa hoje" is not given to the model | done | `runModel` in `src/lib/ai/agent.ts`: such a quote becomes `[Em resposta à mensagem da manhã, "Casa hoje"]`. Any other quote is passed as before. `messages.data.quoted` still stores the text. |
| 1. The rule in the prompt | done | `src/lib/ai/prompt.ts`: the chores to ask about are those of the line, never those of an earlier message. |
| 1. No chore left | done | The line then reads "none, all of them are already done", and the prompt says to answer that and ask nothing. |
| 2. Numbered list | done | `src/lib/ai/prompt.ts`, WhatsApp channel: the question, a blank line, options numbered from 1 in the order of the line. |
| 2. Answer by number, several numbers, title or part of it, "todas" | done | Same place. A number is read against the assistant's last question; one that is not in the list gets the question again. |
| 2. The same shape for other choices | done | One rule for chores that match, overdue reminders and places of one name. Lists that only inform are not numbered. |

## Deviations

- **The morning message itself, in the conversation, is filtered too.** Usually it is still among the last ten messages, so the done chore reached the model from there as well as from the quote. The model now reads it with only the chores still late or due and the dates; its closing line, which names a chore, is left out. The stored message is not changed.
- **A reply is about the message it quotes.** The line of announced chores was always built from the latest morning message of the last 36 hours, and a chore is announced only once per due date. With the new "all done" answer, quoting yesterday's message could have said "all done" about chores still open. The quoted message is now looked up among the member's last 30 morning messages with chores, whatever its age; without a quote, or when it is not found, the 36 hours apply as before.
- When there is no such message, or the chores cannot be read, there is no line at all, and the prompt says to ask which chore it was: "all done" is said only when it was read.

## Verified, and where

- On the agent's machine: `npm run lint`, `npm run typecheck`, `npm test` (12/12), `npm run build`: exit 0.
- On the agent's machine: isolated local Supabase stack (the seven migrations from an empty database), two fictitious members, invented rows, an OpenAI mock that logs every request, `next build` + `next start`, through the two WhatsApp routes. 29 checks, all passed:
  - Four chores announced, one completed afterwards, "feito" quoting the message: the line has the three titles in order; the fourth is nowhere in the model's input or in the prompt; the newest input is the mark and "feito", nothing more.
  - Every chore done: the prompt says none is left; the input is the mark and "feito".
  - The message quoted after 40 hours, and an older message quoted while a newer one exists: the chores of the quoted one. A quoted morning message that is not in the database: no line.
  - A reminder, a confirmation and the assistant's own numbered question quoted: passed as before.
  - The numbered question is in the input when the person answers "1 e 3", and the reply leaves the route with its blank line and numbers intact.
  - The prompt carries the rules for the numbered list, the answer by number and the number that is not in the list.
- The 41 checks of Phase 4A.1 again, with one expectation changed (the mark instead of the quoted morning message): all passed.
- In CI: on #465 head `42adfc5`, `app` success (lint, typecheck, `npm test`, build) and `casa` success; squash-merged as `4e59faa`; the run on `main` succeeded too.
- On production (2026-12-21, 18:47 UTC):
  - Through the Vercel connector: deployment `dpl_HZMgGG1MtHR8pbGzdvB816aHVZL6`, target production, commit `4e59faa`, state `READY`, aliased to `mybrain.maracatutech.com.br`.
  - `/lar` signed out: 307 to `/login`.
  - `POST` without `x-brain-secret`: `/api/whatsapp/inbound` → 401, 0 bytes; `/api/whatsapp/reminders` → 401, 0 bytes.
  - Nothing else was checked there: no sign-in, no message, and the reminders route was not called with the secret.

## Not verified

- **The numbered list as the real model writes it.** The mock proves what reaches the model (the titles, the mark, the rules, the earlier question) and that the reply's line breaks survive the route. It does not prove that the model writes the blank line and the numbers, reads "1 e 3" correctly, asks again for a number that is not in the list, or says that all are done: in the mock those replies are scripted or not produced at all.
- The done chore's title still reaches the model in one place: the description of the tool `chore_done`, which lists every active chore, so that a chore can be marked done before its day. The prompt rule is what keeps the question to the line.
- A real WhatsApp reply was not sent.

## Hosted database

Nothing applied, and no query of any kind was run on the hosted project.

## Weight

- This phase: `src/` +53 / −24. No test file added.
- Dependencies in `package.json`: 15 (7 + 8); none added.
- Test files: 5.
- Files in `supabase/migrations`: 7; none added.
- CI jobs: 2.

## Anything built that the prompt did not ask for

Only what is under Deviations.

## Questions for the coordinator

None.

## Follow-ups for the owner

1. After a "Casa hoje" message with several chores, complete one, then answer "Feito" as a reply to that message. Expect: the question, a blank line and a numbered list, without the completed one.
2. Answer with "1 e 3" (or two numbers that are in the list). Expect: those two recorded.
3. Answer with a number that is not in the list. Expect: the same question again, nothing recorded.
4. With every chore of the message done, reply "Feito" to it. Expect: it says that all of them are already done.
