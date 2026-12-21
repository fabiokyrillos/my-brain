# Phase 4A.1 report

## Header

- Phase: 4A.1 — "feito" answering the house's morning message
- Date: 2026-12-21
- Pull requests: (filled by the second pull request)
- Commit on `main` after the merge: (filled by the second pull request)

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. A reply carries what it quotes | done | `quotedText()` in `src/lib/whatsapp.ts` reads `extendedTextMessage.contextInfo`, `audioMessage.contextInfo` and `data.contextInfo`; `quotedMessage` as `conversation` or `extendedTextMessage.text`; trimmed, 600 characters, or null. The author's number is never read. |
| 1. Stored as typed, quote in `data` | done | `messages.content` is the typed (or transcribed) text; the quote is `messages.data.quoted`, present only when there is one. |
| 1. The model sees the quote | done | `[Em resposta a: "…"]` on the line before the text (`runModel` in `src/lib/ai/agent.ts`); the WhatsApp prompt says what the mark means. |
| 1. A quote found nowhere | done | The message is handled as before, with no quote. Nothing of the payload is logged. |
| 2. Announced chores without the history window | done | `announcedChores()` in `src/lib/ai/agent.ts`: the member's latest message with announced chores, 36 hours at most; those of its chores still late or due today go into the prompt as one line of titles. No line when there is none. WhatsApp only. |
| 2. The prompt rule | done | `src/lib/ai/prompt.ts`, WhatsApp channel: one chore, several, "fiz tudo", and a reminder open too. |
| 2. `HISTORY` | unchanged | Still 10. |
| 3. The closing line | done | `Quando fizer, é só me dizer, por exemplo: "feito: X".`, X being the first chore of the message. |
| 3. Other places with the invented examples | done | Searched `src/`: the closing line was the only text a person reads. The others are in the system prompt and the tool descriptions, as examples of form. |

## Deviations

- A morning message with dates only is stored with an empty `announced_chores`. It is skipped, so it does not hide the chores of the message before it.
- "Open reminder", for a bare "feito", means an overdue one. Otherwise any reminder set for next month would turn every "feito" into a question.
- The mark also stays on earlier replies among the last 10 messages, not only on the newest one, so the turn after "feito" still knows what it was about.
- The 600 characters are counted as whole characters: half an emoji would make the database refuse the message.

## Verified, and where

- On the agent's machine: `npm run lint`, `npm run typecheck`, `npm test` (12/12), `npm run build`: exit 0.
- On the agent's machine: isolated local Supabase stack (the six migrations from an empty database), two fictitious members, invented rows, an OpenAI mock, `next build` + `next start`, everything through the two WhatsApp routes. 41 checks, all passed:
  - A reply in six shapes: text with the quote in its own node and in `data.contextInfo`, each with both forms of `quotedMessage`; a voice note; a disappearing message. In each, the stored content is the typed text, the quote is in `data`, the model's input carries it, and the quoted author's number is in neither.
  - A quoted photo, a `contextInfo` without a quote, one of another type, a null `quotedMessage`: handled, `data` is `{}`, no mark.
  - A quote of 700 emoji is stored with 600.
  - Three announced chores, twelve unrelated exchanges, "feito": the morning message is out of the model's history, the request carries the three titles, a chore due later is not among them, and nothing is completed. A chore done meanwhile leaves the line; after 37 hours there is no line; the other member's message is never used.
  - The same with one chore: completed, for the person who wrote, source `whatsapp`.
  - No quote and nothing announced: the input is the text alone, `data` is `{}`, no line in the prompt.
  - The closing line names the first chore; a message with dates only has no closing line.
  - Both routes without the header: 401.
- In CI: (filled by the second pull request)
- On production: (filled by the second pull request)

## Not verified

- A real quoted reply. The shapes are the ones Baileys and Evolution are known to use; the owner's version was not captured. If it puts the quote somewhere else, the reply is handled without it, and the line of announced chores still answers "feito".
- The real model's choices. The mock follows the rule by reading only the line of titles, which proves that the information arrives, not what the model does with it. "Fiz tudo" and a reminder overdue together with chores exist only as prompt rules.

## Hosted database

Nothing applied, and no query of any kind was run on the hosted project.

## Weight

- This phase: `src/` +65 / −11. No test file added.
- Dependencies in `package.json`: 15 (7 + 8); none added.
- Test files: 4.
- Files in `supabase/migrations`: 6; none added.
- CI jobs: 2.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

None.

## Follow-ups for the owner

1. After the next "Casa hoje" message, answer "Feito" as a WhatsApp reply to it. Expect: with one chore, it is recorded; with several, it asks which, naming them.
2. Later the same day, after other messages, write "feito" without replying to anything. Expect: the same.
3. Answer "feito: " and the title of one of the chores. Expect: that chore is recorded.
