# Phase 1.1 report

## Header

- Phase: 1.1 — fixes from the first real test
- Date: 2026-12-20
- Pull requests: #447 My Brain v2, Phase 1.1: fixes from the first real test; #448 Phase 1.1 report: production check and merge commit
- Commit on `main` after the merge of #447: `56fe5516de39faaceffd0e94ec95963b7fd3f716` (the merge of #448 adds only this file's update)

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. A reminder request does not also save an entry | done | Rule in the system prompt (`src/lib/ai/prompt.ts`, the line after "A statement is saved…") and in the `save_entry` and `set_reminder` descriptions (`src/lib/ai/tools.ts`). Prompt-only, as asked: no code check. |
| 2. Dates in answers are written for a person | done | `spokenWhen` and `relativeDay` in `src/lib/time.ts`. Every date in a tool result is now `{ date: "sáb., 19 de dez. de 2026", relative: "ontem", time? }`. `time` is always present for reminders, and for entries only when it is not the 12:00 default. No `YYYY-MM-DD` is left in any tool result. The prompt says to use those strings as given and never to write `YYYY-MM-DD`. Its "Now" line also carries today written out. |
| 3. People are named individuals only | done | Rule in the prompt and in the `people` description of `save_entry`. Stoplist `isNamedPerson` in `src/lib/vocab.ts`: it drops a leading article or possessive, then refuses about 35 group and role words (time, equipe, cliente, dentista, chefe, esposa, …). Applied only to what the assistant saves, not to the person's own edits in Registros. |
| 4. Registros on a narrow screen | done | `pairClass` (`grid-cols-1 sm:grid-cols-2`) in `src/components/fields.tsx`, used by the filter row, the entry form and the reminder form. `min-w-0` on fields and inputs. `globals.css`: date and date-time inputs get `min-width: 0`, `max-width: 100%` and `appearance: none`, plus a minimum height and left-aligned text for iOS. Checked at 390 and 320 px in Chromium, not WebKit (see Deviations). |
| 5. Hoje reads as a chat | done | `src/app/page.tsx`: nav, greeting, reminders due today, then the conversation, oldest first. `composer.tsx`: fixed to the bottom of the screen, a two-row field with "Enviar" beside it. `scroll-to-latest.tsx` scrolls to the end on load and whenever the number of messages changes. "Abrir a Casa" and "Sair" are now in `src/components/nav.tsx`, on every page. |
| 6a. Error boundary in Portuguese | done | `src/app/error.tsx` and `src/app/global-error.tsx`, both showing `src/components/reload-notice.tsx`: "A página não carregou", then the sentence that the message may already have been saved, then "Recarregar" (a full reload). No automatic retry. |
| 6b. Does an old page calling a newer build cause the screen, and is there a supported fix? | done (finding, no code) | See "Error screen after a send" below. |
| Answer: "Desfazer" stays at one tap | done | No change; `DECISIONS.md`. |
| Answer: `vector` extension in the core migration | done | `create extension if not exists vector with schema extensions;` is the first statement of `supabase/migrations/20261220172306_core.sql`, after the header comment. Not run on the hosted project. |
| Report, PR, CI, squash-merge; production check in a second PR | done | #447 squash-merged as `56fe551`; production recorded by #448. |

### Error screen after a send (6b)

What was read and run (Next 16.2.10, `node_modules/next/dist`):

- The screen the owner saw is Next's built-in root error page (`client/components/builtin/global-error.js`). The text "Reload to try again, or go back." appears only for an error with no digest, which means an error raised in the browser, not on the server. That fits "Vercel recorded no runtime error". The app had no `error.tsx`, so any error thrown on Hoje went to this page.
- Old page, newer build. Each server action's id comes from its source and a salt that rotates at most every 14 days, so two builds of the same code share action ids. The newer server therefore runs the old page's send, which fits "the message and the answer were stored". The client then compares the build id in the response with its own (`server-action-reducer.js`). On a mismatch it drops the response's page data, asks for the page again and does a full reload.
- Reproduced in a scratch app: build A, open the page, swap in build B with the same action id, send. Result: the action ran once and the page reloaded on its own into build B, with no error screen (Chromium). So in this version, an old page calling a newer build does not, by itself, produce this screen.
- If the action id had changed between the builds, the server would answer 404 "Server action not found" and the client would throw `UnrecognizedActionError`. That does give this screen, but the message would not have been saved, so it does not match the evidence.
- A send whose answer never reaches the phone does match. Reproduced: the server runs the action and stores the message, the response is dropped on its way back, and `useActionState` throws. With no `error.tsx` the result is exactly "This page couldn't load / Reload to try again, or go back.", with the message saved. iOS Safari drops a request in flight when the tab goes to the background or the connection changes. A 9-second turn leaves time for that. This is the most likely cause; it cannot be proven from here.
- The supported setting for version skew is `deploymentId` / `NEXT_DEPLOYMENT_ID`. On Vercel, the Skew Protection project setting sets it and sends an old page's requests to its own deployment. Production HTML has no `?dpl=` on its assets and no `data-dpl-id`, so Skew Protection is off. It is a Vercel project setting, not code, so it is not applied here; it is listed under Follow-ups. It would not prevent a dropped connection.
- What changes now: any such error shows `error.tsx` in Portuguese, saying the message may already be saved and offering "Recarregar". Checked in the browser (below).

## Deviations

- The narrow-screen check ran in Chromium with mobile emulation, not in WebKit. Playwright's WebKit build is not installed in this session, and its download hosts are not on the session's network allowlist. iOS date fields have their own intrinsic width, which Chromium does not reproduce. The CSS above targets that case, but it was not seen on WebKit: acceptance step 4 checks it on the phone.
- The screens were checked against a mock of the Supabase and OpenAI HTTP APIs instead of a local Supabase stack. Docker Hub answered 429 (rate limit), ECR answered "data limit exceeded", and ghcr.io blob storage is not on the allowlist. So the new first statement of `20261220172306_core.sql` was not run on a fresh database.
- The two-column rows stack below 640 px, so on any phone the date fields take a whole row (including the "De"/"Até" filters at 390 px).

## Verified, and where

- On the agent's machine:
  - `npm run lint`, `npm run typecheck`, `npm run build`: exit 0. Routes unchanged: `ƒ /`, `ƒ /lembretes`, `○ /login`, `ƒ /registros`, `ƒ Proxy`.
  - Browser pass (Playwright Chromium, mobile emulation, 390×700 and 320×700, `next build` + `next start` against the mock): 25 of 25 checks passed.
    - Registros filter row, Registros entry form (opened) and Lembretes: no field past the right edge, no two fields overlapping, page not wider than the screen, at both widths.
    - Hoje at both widths:
      - the composer's bottom edge sits at the bottom of the viewport;
      - the page is scrolled to the end on load, and the last message ends above the composer;
      - "Lembretes para hoje" comes before the conversation;
      - the nav holds "Abrir a Casa" and "Sair".
    - Three sends at 390 px (the acceptance messages, with scripted model replies): after each one the page was at the end, with the latest answer in view.
    - A send whose response was dropped after the server had handled it: the Portuguese boundary showed ("A página não carregou", "…pode já ter sido guardada…", "Recarregar"). "Recarregar" reloaded the page, which then showed the saved message.
  - Tool results as the model receives them (logged by the mock):
    - `set_reminder` → `due: {"date":"sex., 15 de jan. de 2027","relative":"em 26 dias","time":"09:00"}`;
    - `search_entries` for the dentist → `when: {"date":"sáb., 19 de dez. de 2026","relative":"ontem"}`;
    - `save_entry` today → `when: {"date":"dom., 20 de dez. de 2026","relative":"hoje"}`.
  - People: `save_entry` called with `["o time", "Marina", "minha esposa"]` created and linked only "Marina"; Registros shows "Marina" in that entry's people field.
  - Skew reproduction in a scratch Next 16.2.10 app (two builds, same action id; Chromium): see 6b.
- In CI: on #447 head `0e5f8e9`, `app` success and `casa` success; squash-merged as `56fe551`.
- On production:
  - `https://mybrain.maracatutech.com.br/login` (through the Vercel connector, before this change): 200. No `?dpl=` on asset URLs and no `data-dpl-id`, so Vercel Skew Protection is not enabled.
  - After the merge (through the Vercel connector, 2026-12-20 20:34 UTC): deployment `dpl_5enp4Fj3rD1YjbKA4asZLtdZvFX1`, target production, commit `56fe551`, state `READY`, aliased to `mybrain.maracatutech.com.br`.
  - `https://mybrain.maracatutech.com.br/registros` without a session → ends at `/login` (`x-matched-path: /login`), 200, title "Entrar · My Brain". The root layout's boundary now points to an error component (`"error":"$3"`, where the previous build had `"error":"$undefined"`), so `error.tsx` is live.
  - Nothing behind sign-in was opened on production: no account in this session.

## Not verified

- The model's own behaviour with the new rules: whether it now skips the entry on a reminder request, uses the date strings, and leaves groups out of `people`. That needs the real OpenAI API (acceptance steps 1 to 3).
- WebKit / iOS Safari rendering of the date fields (acceptance step 4).
- What actually happened on the owner's phone at 16:52. The dropped-answer cause is the one that matches every piece of evidence, but it is inferred.
- The core migration's new first statement on a fresh database (see Deviations).

## Hosted database

Nothing applied. No query of any kind was run on the hosted project.

## Weight

- Lines of code at the root, excluding `casa/`, lockfiles and Markdown, counted as in Phase 1: 2,389 (`src/` 1,991, migrations 291, CI 38, configs 69). This round: +244 / −83.
- Dependencies in `package.json`: 15 (7 + 8); none added.
- Test files: 0.
- Files in `supabase/migrations`: 2.
- CI jobs: 2.

## Anything built that the prompt did not ask for

- A "My Brain" label at the top of the navigation, on the line that now holds "Abrir a Casa" and "Sair".
- The "Now" line of the system prompt also carries today's date written out.

## Questions for the coordinator

- Should Vercel Skew Protection be turned on (see Follow-ups)? It is a project setting and does not change the repository.

## Follow-ups for the owner

- Optional: in Vercel, Project Settings → Advanced, turn on Skew Protection. A page left open across a deploy then keeps talking to its own deployment. Next 16 already reloads cleanly in that case, so this is a precaution, not a fix for what you saw.
- Acceptance script, on the phone, after reloading the page:
  1. "Me lembra de pagar o IPVA dia 15 de janeiro." Expect: one reminder chip and no saved entry.
  2. "Quando fui ao dentista?" Expect: the date written out, such as "sábado, 19 de dezembro", not `2026-12-19`.
  3. "Hoje almocei com o time e com a Marina." Expect: one entry; in Registros its people field shows only Marina.
  4. Open Registros and one entry: no field runs off the screen or over another.
  5. On Hoje the composer is at the bottom and the latest answer is in view.
