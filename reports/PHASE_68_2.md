# Phase 68.2 report

- Phase: 68.2 — the sign-in page, and a house to show to friends
- Version: 4.27.0 (média)
- Date: 2026-12-31
- Pull requests: one, with this file in it. Both parts are in it
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

| Task | Status | Evidence |
| --- | --- | --- |
| A1. What an answer means | done | `src/lib/sign-in.ts`, with its test; the three sentences of the prompt, said once |
| A2. A block signs nobody out | done | `src/lib/supabase/auth-answers.ts`, used by `server.ts` and `src/proxy.ts`; "Sair" is `scope: "local"` |
| A3. The page | done | `src/app/login/` (`sign-in.tsx`, `picture.tsx`, `sign-in.css`). No other field of the app hides what is typed |
| B. `supabase/demo.sql` | done | 738 transactions in 14 months, 28 statements, 4 trips, 10 moments (3 in the jar), 23 records, 2 companies; under a second |
| B. The line of the demonstration | done | `NEXT_PUBLIC_DEMO=1`, in `.env.example` |
| B. The conversation with no key | changed to one sentence | `handleMessage` in `src/lib/ai/agent.ts` |
| Records | done | `CHANGELOG.md`, `DECISIONS.md`, `CLAUDE.md` (79 lines), `docs/REDESIGN.md` section 36, `docs/DEMO.md` |

## The second fault, confirmed in the library

`@supabase/auth-js` 2.120.1 takes only 500 to 504, 520 to 530 and a network failure for an outage. A page of HTML with any other status becomes `AuthUnknownError`; met while a session is renewed, that removes the session, and with it the cookies. With our one place taken away, the check shows just what the owner saw: signed out, no cookie, the empty form. Now such an answer reaches the library as a 503.

**How long a page waits**: 4 seconds at most. By itself the library tries for some 25. One request, "Entrar" too, is given up after 10.

**In the log**, one line for each request that was not answered, such as `sign-in did not answer /auth/v1/token status=403 server=cloudflare cf-ray=… cf-mitigated=challenge title="…"`. A page that was open asks for several things at once, so there may be several lines. The library adds a warning of its own, with a stack, when the 4 seconds end. Neither has anything of the person (searched for in the whole logs).

## Checks: production build, local databases, invented rows

| What was done | Times | Result |
| --- | --- | --- |
| The two functions of A, by unit tests: the seven answers of the prompt | | pass |
| Signing in against a stand-in: HTML 403, 429 and 503, JSON 429 and 500, an empty 400, no network, no answer at all; 390 and 1440 px | 1 each | pass |
| A session to be renewed: HTML 403, JSON 429, nothing answers. Cookies kept, said in under 6 s, whole again on the page asked for; a session truly gone goes to the form | 3 each | pass |
| "Sair": the other device stays in; also with the service away | 3 | pass |
| "Entrar" pressed over a keyboard of 336 px, touch, WebKit and Chromium: sent once | 10 each | pass |
| The eye: the caret stays, WebKit and Chromium | 10 each | pass |
| 320, 390, 768, 1024, 1280, 1440, 1920 px and 390 with text at 200%, both engines, with and without reduced motion | 1 | pass |
| The seven states of the sun, 390 and 1440 px; again with reduced motion; the hands at rest at 390, 1024 and 1920 | 1 | looked at |
| Broken on purpose: our one place taken away; the page shrinking at the press | 1 | the checks fail, as they should |
| `demo.sql`: with no account, with a third one, with one that has no address | 1 each | refused, says why; every table the same after |
| `demo.sql` run again | 4 | the same rows, compared by content, ids and hours aside |
| `demo.sql` on eleven days: the 1st, 2nd, 5th, 6th, 15th, 28th, 29th and last days of months, 29 February | 1 each | runs; months "folgado", "justo" and "negativo" in all |
| 51 addresses of the demonstration, as Helena and as Otávio, 390 and 1440 px | 1 each | no error, nothing wider than the window |
| Finanças against sums made from the rows: spent and received in the month, out of the account, the year, one category, one trip; each statement against its own rows | 1 | equal |
| What is private of one, read as the other: tables and pages | 1 each way | nothing |
| Lint, types, `npm test` (696), build | | pass |

## The demonstration with no keys

- **The conversation.** Before, a question got "Não consegui falar com o assistente agora…", and anything else was kept as a note. With `NEXT_PUBLIC_DEMO=1` and no `OPENAI_API_KEY` it answers "Na demonstração, a conversa fica desligada." and saves no note; the message stays in the conversation. Without that variable nothing changes.
- Read in the code, not tried: "Buscar dados" says that it could not search, "Anotar reunião" keeps the text alone, records are searched by words only.
- `SUPABASE_SECRET_KEY` serves only the WhatsApp door, which does not open without it. No page needs it.

## Deviations

- A JSON 429 while a session is renewed counts as an outage too: the library would drop the session for it, and it says nothing of the session.
- Somebody still signed in whose session could not be asked sees "Só um momento" over the notice, in the place of "Entrar", and no form.
- `src/app/registros/actions.ts`: one return type written out. The build failed on it, by the order in which files were read, though `npm run typecheck` passed; it could have stopped a deployment. Nothing it does changed.
- `demo.sql` also empties what friends wrote in any table of `public`, but the countries. Files in Storage are emptied by hand (`docs/DEMO.md`).
- The names of the two companies are seen by Otávio as who paid an income, in Finanças: money is of the house. In "Trabalho" he sees nothing. (The example there says "Náutica" to everybody: it is the app's own.)
- The names of cities are real; establishments, people and amounts are invented.

## Not verified

- A real iPhone, a password manager, the filling of the phone, and production, beyond the state of the deployment.
- `demo.sql` and `docs/DEMO.md` on a hosted project: only on a local stack made from nothing.
- What answered in the place of Supabase on 31 December: still not known. The line of the log is for that.
- pgTAP was not run: no migration changed.

Hosted database: nothing applied and nothing read. No dependency, no migration, no setting changed.

Time: from 12:26 to some 13:30 by the clock of the machine, a little over an hour; building and checking were not timed apart.

## For the owner, on his iPhone

1. "Conta", "Sair": the computer stays signed in.
2. Let the iPhone fill the e-mail and the password, and press "Entrar" once, with the keyboard open.
3. Type a wrong password: the sun is sad, both fields are red, the words are said once, and what you typed is still there.
4. Press the eye in the middle of a password: the cursor stays where it was, and one eye looks out.
5. If one day it says "O login não está respondendo agora", your password may be right: wait, and tell the coordinator the hour, so that the line of the log can be read.
