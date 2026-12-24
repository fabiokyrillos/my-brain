# Phase 27 report

## Header

- Phase: 27 — The calendar link
- Version: 3.10.0 (média)
- Date: 2026-12-24 (UTC)
- Pull requests: one, with this file in it: "Phase 27: the calendar link (3.10.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation. Of phase 26, its report could not say it: one pull request, #570, commit `5974633` of `main`, from which production was built, in one deployment

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The SQL, as given, with pgTAP tests in a file of its own | done | `20261224195846_phase27_calendar_link.sql`, compared by a program with the text of the prompt: the same, character for character; `supabase/tests/calendar_test.sql` |
| 0. What was left from phase 26 | done | the last line of the header |
| 1. The row and the page "Calendário", with its three states and two questions | done | `src/app/mais/page.tsx`, `src/app/mais/calendario/`; the question is `Question` in `src/components/dialog.tsx` |
| 2. `GET /api/calendar/<secret>.ics` | done | `src/app/api/calendar/[[...file]]/route.ts`; the file in `src/lib/calendar.ts`; the client in `src/lib/supabase/calendar.ts`; let through by `src/proxy.ts` |
| 3. The line in the assistant's prompt, and the link in the app | done | `src/lib/ai/prompt.ts`, `saysWhere`, `src/lib/conversation.ts` |
| Version, changelog, `DECISIONS.md`, `CLAUDE.md` (79 lines; the line about the key and the doors says that the calendar never uses the secret key) | done | in the four |
| Lint, types, `npm test`, build, pgTAP | done | clean; 312 unit tests, 12 of them new; 1,052 pgTAP tests in 24 files, 89 of them new, on a clean database |

## The fault to guard against

Production build against the local Supabase, behind HTTPS so that the address the page shows is fetched as it is written: two invented members and a third account that is not one, Chromium. Ten rounds, each with days of its own, half at 390 px and half at 1280 px. What is right is worked out by the check from the raw rows, with nothing of the app nor of `calendar_feed`; the file is read by a parser and a validator written for the check.

| What was done | Result |
| --- | --- |
| 1. Each member with five private reminders (one of each way of repeating, and one that does not), one of the house and one done; three dates (yearly and once; 0, 1 and 7 days of notice); trips of one stop, three and none; records that expire (private and of the house, 0 and 30 days, one with no summary) and one that does not: each file has exactly the 16 events that the member may read, in order, with day or moment, length, rule, alerts, summary and address; nothing private of the other, nothing done, no trip with no stop, no note and no text of a record | 10/10 |
| 2. Read twice, the same but for the stamp. In the app: a reminder, a date and an expiry changed, a reminder and a date deleted, a reminder ticked, and one that repeats ticked; a stop added to a trip as the member, through the API: the next read has it, with the same UID, or no longer has it | 10/10 |
| 3. Titles with comma, semicolon, backslash, "\n" written out, a new line, emoji (one of several joined), 200 characters, in each of the four kinds: read back the same; no line over 75 octets, all ending in CRLF | 10/10 |
| 4. Every file read passes the validator | 10/10, but for what "A file with no event" says |
| 5. "Criar meu link", pressed twice: one link; "Copiar" copies exactly the address; "Assinar no iPhone" is the same with `webcal`; it answers the file; back in the page and at the next load the secret is not in the page, its source, its address, a cookie, the browser's storage or its history | 10/10 |
| 6. "Trocar o link" cancelled by the button, Escape and a press outside: nothing changes. Confirmed with two presses: one link; the address of before answers as one that never was, the new one answers the file | 10/10 |
| 7. "Apagar o link" cancelled and confirmed: the same, the page is the one with no link, and the other member's link still works | 10/10 |
| 8. "Lido pela última vez": nothing before a read, its moment after it; one of yesterday, of another day and of another year, in the zone of each member | 10/10 |
| 9. Fourteen wrong addresses (none, 63 and 65 characters, capitals, with no ".ics", a letter changed…): 404 with no body, none asked of the database, none sent to "/login"; a letter changed, of the right form, answers the same as a secret that never was | 10/10 |
| 10. Whose key: see below | 10/10 |
| 11. The account that is not a member: no row, the page refuses, the request of a member's page sent again by it (and with no session) makes no link, nor does the API | 10/10 |
| 12. Nothing else of the database changes at each step but `calendar_links`: every row of every table, and of Storage, before and after | 10/10 |
| 13. The keyboard alone: reached, made, copied, replaced, deleted, each question answered both ways; the focus goes to "Seu link" after making and to the page after deleting; the address is one text and the warning begins with "Atenção" in what a screen reader is given | 10/10 |
| 14. 320, 390 and 1280 px, and 320 and 390 px with text at 200%: the three states, the address in its card (also with a host of 55 characters), the two questions, the page that refuses | 10/10: nothing cut, over another or out of its card |
| Section 3: an answer that says where the link is made has "Abrir Calendário" under it, another has not; no tool for it | 10/10 |

**The key and the secret.** Every request of the app to Supabase went through a proxy that wrote down whose key it carried. In the ten rounds, 300 files were asked for and `calendar_feed` was called as many times, always with the publishable key and no session, and nothing else was asked that way. The secret key was not used at all. The 80 secrets made were looked for in everything written meanwhile by the app, that proxy and the five programs of the local Supabase, its gateway and its database among them: in none. A read made to fail on purpose answers 503 and writes only the code of the error.

**A file with no event.** The prompt asks for one when there is nothing to show or the secret is not one. RFC 5545 wants at least one component in a calendar, so strictly that file is not a valid one; everything else of it is. The validator tells it apart and was not made to accept it for any other file.

**What the file makes a calendar show, and what the app shows** (nothing was changed):

- A reminder that repeats monthly on day 29, 30 or 31: a calendar that follows the RFC skips the months without that day. The app shows only the next time, and ticking it adds a month to the day it is on: from 31 January to 28 February, and from there to 28 March, on the 28th from then on. After the tick the file has the new day too.
- A yearly date on 29 February: a calendar shows it only in leap years; the app shows it on 28 February in the others.
- A reminder that repeats is in the file from the time it is due, and the calendar repeats it from there, ticked or not. One that repeats and is ticked does not leave the file: it goes on from its next time. The repeats are counted in UTC, as the app counts them, so one of late evening (from 21:00 in Recife) has its day of the month or of the week counted in UTC.

What the checks asked for in the new screens:

- With text at 200% at 320 px, "assinatura”," in step 2 of "No iPhone" left its card: the numbers are now inside the lines.

The checks were proved against faults planted on purpose. The function of the local database without its line about whose a private reminder is, with those already done, with a trip one day short and with every reminder an hour late; an address that does not break, the steps as they were, a line over another, a line cut in height and two buttons that do not wrap; and 18 files that break one rule of the RFC each: every one was found, and with none planted nothing was. "Descartar as alterações?", which is now made of the same question as the two of this page, was tried in the browser again: as before.

Checks that failed for a reason of their own, corrected before the ten rounds of the table: a date already past was looked for outside the closed fold it is in, and the arrow of the way back, which hangs out of the edge of the text on every page, was counted as out of its card.

## Deviations

- **503, with no body, when the database could not be read.** A file with no event would take everything out of the phone until the next read.
- **"Criar meu link" makes only the first link.** On a page left open since before another was made, it says that there is one and shows it; only "Trocar o link", which asks first, stops a link in use.
- **"O que aparece" and "Seu link" side by side on a computer**, as the app does with two blocks.
- **A line when copying fails**: "Não consegui copiar. Selecione o link e copie por ele."

## Verified, and where

- On the agent's machine: everything above.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, and no link was made.

## Not verified

- A real iPhone, its Calendar, "Assinar no iPhone" opening it, "Remover alertas", how often it reads the link, and any other calendar. That the names of those screens are the ones of the iPhone is what the phase says.
- **The request logs of Vercel.** The code writes the secret nowhere, but the secret is in the address that the calendar asks for, as the phase defines it, and a host may keep the addresses of requests in its own logs. It was not looked at. Whoever can open the logs of the project may be able to read a link; "Trocar o link" stops it.
- Anything on production, and with the owner's data. That the SQL is on the hosted project is what the phase says; it was not looked at.
- The real model: it was scripted, so what is checked is the link under the answer and the line in its rules, not that it answers with those words.
- Safari, Firefox and a screen reader: names and order were read from the page in Chromium.
- More than 1,000 events in one file: the API of Supabase gives at most that many rows by default, and the rest would be missing.
- Whether production was built: known only after the merge.

## Hosted database

Nothing applied by the agent. The SQL of this phase was applied by the owner before it, as the phase says.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 32,900 (32,300 before this phase).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 53 (24 SQL, 29 TypeScript); one of each is new.
- Files in `supabase/migrations`: 27, one of them new.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None, but for what "Deviations" says.

## Questions for the coordinator

- In "Conta e mais", at 320 px with text at 200%, the word "Subcategorias" goes over the arrow of its row. It is older than this phase, which only added a row there, and was left as it is.

## Follow-ups for the owner

The acceptance script:

1. "Conta e mais", "Calendário", "Criar meu link".
2. On the iPhone: "Assinar no iPhone", turn off "Remover alertas" in the details, "Assinar".
3. Open the Calendar: dates, trips and reminders are there.
4. Back in the app, a little later: "Lido pela última vez" has a time.
5. On the other phone, with the other account, the same.
