# Phase 26 report

## Header

- Phase: 26 — What expires, and the warranty of a purchase
- Version: 3.9.0 (média)
- Date: 2026-12-24 (UTC)
- Pull requests: one, with this file in it: "Phase 26: what expires, and the warranty of a purchase (3.9.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation. Of phase 25, its report could not say it: one pull request, #568, commit `93c9cff` of `main`, from which production was built, in one deployment

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The SQL, as given, with pgTAP tests in a file of its own | done | `20261224183327_phase26_expiries.sql`, compared by a program with the text of the prompt: the same, character for character; `supabase/tests/expiries_test.sql` |
| 0. "Tetos do mês" at 320 px with large text: the known fault, and the second one | done | `src/components/amount-row.tsx`, `uncut` in `src/lib/finance.ts`; below, "Tetos do mês" |
| 1. "Vencimento (opcional)" in the two forms, the block of the record, the line of the cards | done | `about-fields.tsx`, `record.tsx`, `list.tsx`, `latest.tsx` in `src/app/registros/`; the words in `src/lib/expiries.ts` |
| 2. "Vencimentos" in "Casa", "Datas", with "Novo" | done | `src/app/lar/expiries.tsx`, `dates.tsx` |
| 3. "Vencimentos" on "Hoje" | done | `ExpiriesToday`, `src/app/page.tsx` |
| 4. "Guardar garantia", its lines in the dialog of a purchase, "Da compra" on the record | done | `Warranties` in `src/app/financas/edit-transaction.tsx`, `warrantiesOf`; `readStart`, `new-entry.tsx` |
| 5. `save_entry` with an expiry, the tool `expiries`, their lines in the prompt, the link to "Datas" | done | `src/lib/ai/tools.ts`, `prompt.ts`, `src/lib/conversation.ts` |
| Version, changelog, `DECISIONS.md`, `CLAUDE.md` (79 lines) | done | in the four |
| Lint, types, `npm test`, build, pgTAP | done | clean; 300 unit tests, 9 of them new; 963 pgTAP tests in 23 files, 56 of them new |

## The fault to guard against

Production build against the local Supabase: two invented members and a third account that is not one, invented records, files and purchases, Chromium. Ten rounds, each with dates of its own, half at 390 px and half at 1280 px. What is right is worked out by the check from the raw rows, with nothing of the app nor of `expiries`. "Nothing else changes" is every row of every table, and of Storage, compared before and after. The model that talks is scripted; its tools are the real ones.

| What was done | Result |
| --- | --- |
| 1. Six records of the first member (expired five days ago; today and tomorrow with a warning of zero; inside the warning; far away; none), two of the house, one with two files, one of a purchase: "Datas" has exactly the five, in order, each with its words, days, date, icon and colour; "Hoje" has exactly the expired and the soon, three at most, not counted at the top and with no tick; the block of each record; the cards | 10/10 |
| 2. The second member, at the next load: the two of the house in "Datas" and "Hoje", none of the private ones; a private one by its address, "Esse registro não existe mais."; in the dialog of the purchase, only the line of the one of the house | 10/10 |
| 3. "Novo registro": each of the six options saved as its number; none said, `expires_on` null and 30; a past date; two presses, one record; from "Novo" of "Datas", "Fato", "Casa", "Nosso" and the focus on "Vence em" | 10/10 |
| 4. "Editar registro": the date changed (its place and its state follow), emptied (it leaves both lists, the record stays), "Avisar" alone; another number of days shown as an option of its own and kept when another field is saved; the original text the same | 10/10 |
| 5. Untouched, the form closes; with only "Vence em" changed it asks, in the page of a new one, from "Datas", from a purchase and in the dialog; the dialog of a purchase with something changed asks before "Guardar garantia" | 10/10 |
| 6. "Guardar garantia" of a purchase, with a file, and of the second instalment of another: linked to exactly that transaction; the line in the dialog opens the record; "Da compra" opens "Lançamentos" in its month with its description; a second record, two lines; none of it for an income | 10/10 |
| 7. The purchase deleted: its records keep files and expiry, without "Da compra"; deleted with the form open: saved, of none. The record deleted: the purchase as it was | 10/10 |
| 8. Nothing else of the database changes, at each step of 3 to 7, 9 and 10 | 10/10 |
| 9. The conversation: a full date, a month alone and a day with no year saved with the right day, and undone; "o que vence?", "o que precisa de atenção?" and "quando vence X?" with the figures of the function, in the app and on WhatsApp, as each member, never a private one of the other; asked to change a date, nothing changes; saved and undone on WhatsApp too | 10/10 |
| 10. The account that is not a member: no block, row or field in six addresses; the requests of a member's save and edit sent again by it are refused; by the API nothing read, written or changed | 10/10 |
| 11. The keyboard alone: "Novo" of "Datas", the date, "Avisar", saved; a row opened; "Guardar garantia" reached and used; "Atenção: venceu…" and "vence…" are words in what a screen reader is given | 10/10 |
| 12. 320, 390 and 1280 px, and 320 and 390 px with text at 200%, with titles of 120 characters and of 60 in one word, purchases of 60 characters and nine files: the rows in "Datas" (the fold open) and on "Hoje", the block of the record, the row "Da compra", the group in both forms, the line of the purchase, the lines of its dialog | 10/10: nothing cut, over another or out of its card |
| 13. `expiries` and the secret key | none: see below |

**`expiries` and the secret key.** Checked in two ways. In the code, `db.rpc("expiries")` is in one place, `readExpiries` of `src/lib/expiries.ts`, whose callers give it the client of the session; `systemClient` is used only in `src/lib/supabase/system.ts` and the route of the reminders, neither of which imports `expiries.ts`. While the ten rounds ran, every request of the app to Supabase went through a proxy that wrote down whose key it carried: `expiries` was called 3,843 times, always as a signed-in account, never with the secret key. That key was used 460 times: to find the member of a phone and open their session, and for `claim_due_reminders` and `claim_house_notices`.

**"Tetos do mês".** Repeated at 320, 360 and 390 px with text at 200%, and at 320 and 1280 px, in a past, the current and a coming month, with 14 limits of different lengths. The two faults at 320 px and 200%:

1. "de R$ 999.999.999,99" ended 7 px past the end of its row whenever the amount spent was short: the size was chosen by the first amount alone. Now by the longer of the two.
2. An amount below zero (a month with more refunds than spending) was in two lines, "-" at the end of one and "R$ 88.888.888,88" in the next. Nothing breaks after the sign now, wherever `uncut` writes an amount. The session that found the second fault did not leave its words here, so that this is the same one is my reading.

The line of `reports/PHASE_25.md` that says nothing was cut in that block is not right: its rounds had long amounts in both places at once, never a short one beside a long limit. Measured again after the correction: nothing.

What the checks asked for in the new screens:

- With text at 200% at 320 px the field "Vence em" cut the year: it has the size the app gives to other dates (`lineClass`). The measure did not see inside a field; now it does.
- Saving "Editar registro" with only the expiry changed also took the seconds from the moment the record happened, as the field has only minutes. Older than this phase. Untouched, that field now writes nothing.

The measure was proved against faults planted on purpose: with none it finds none; a word that does not break, a line that does not wrap, a line over the title, a block cut short and the date field as it was are each found.

Checks that failed for a reason of their own, corrected before the ten rounds of the table: the page was read while its placeholder was still there (up to 0.28 s), records of one step were counted in the next, and rows inside a closed fold were looked for. Two were corrected after them, and those items (5 and 10, with 9) run again for all ten rounds: with the conversation docked at the right of a computer the form is left by "Registros", not by "Fechar"; and the edit of the account that is not a member was sent again only once the record was gone.

## Deviations

- **The conversation gives the day as it was said, and code finds it.** A month alone or a day with no year is worked out by `saidDay`, not by the model. What is no day saves nothing, and the person is asked.
- **No appointment and no reminder is suggested by the conversation for what expires**, and the bill of a card is saved with no expiry.
- **`novo` in the address of "Novo registro" says what it was opened for**: `1`, `vencimento` or the id of a purchase.
- **The link to "Datas" under an answer is in the app only**, as are the other links of that kind; one that also read a year, a month or the prices that changed leads there instead.
- **More than a year from today, the third line of a row has the year** ("venceu há 1234 dias · 8 de agosto de 2023").
- **A title too long on "Hoje", "Registros", is still cut with "…"**, as before; its line of details is whole.

## Verified, and where

- On the agent's machine: everything above.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened.

## Not verified

- Anything on production, and with the owner's data. That the SQL is on the hosted project is what the phase says; it was not looked at.
- The real model: it was scripted, so what is checked is the tools and what is done with their answers, not whether the model chooses them, nor how it hands over a day that a person says in another way.
- A real phone, Safari, Firefox, a screen reader: names and order were read from the page in Chromium, whose date field was in the order of English.
- "Today" is the day of the check, 24 December, in the browser checks; the pgTAP and unit tests have days of their own.
- Whether production was built: known only after the merge.

## Hosted database

Nothing applied by the agent. The SQL of this phase was applied by the owner before it, as the phase says.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 32,300 (31,700 before this phase).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 51 (23 SQL, 28 TypeScript); one of each is new.
- Files in `supabase/migrations`: 26, one of them new.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None, but for what "Deviations" says.

## Questions for the coordinator

None.

## Follow-ups for the owner

The acceptance script:

1. "Casa", "Datas", "Novo": a document with "Vence em" inside the next 30 days, with a photo. "Salvar".
2. It is in "Vencimentos" and in "Hoje", with the days that are left.
3. Open it, "Mudar a data", a date two years away: it leaves "Hoje" and stays in "Datas".
4. "Finanças", "Lançamentos", a purchase, "Guardar garantia": save with a date. Open the purchase again: the line of the warranty is there.
5. Say to the conversation that something expires on a day, then ask what expires.
