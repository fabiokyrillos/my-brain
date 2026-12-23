# Phase <n> report

Written for the coordinator, who reads only this file on `main`. Facts and evidence, no narrative. The repository is public: no secrets, keys, e-mail addresses or rows of the owner's data.

## Header

- Phase: <n> — <name>
- Version: X.Y.Z (grande, média or pequena)
- Date: YYYY-MM-DD
- Pull requests: #<number> <title>; …
- Commit on `main` after the merge: `<sha>`

## Task checklist

One line per numbered task of the phase prompt: `done`, `changed` or `not done`, with its evidence (command and result, or the file that shows it).

| Task | Status | Evidence |
| --- | --- | --- |
| 1.1 … | done | … |

## Deviations

Everything done differently from the prompt, and why. "None" when there are none.

## Verified, and where

- On the agent's machine:
- In CI:
- On production (URL and what was seen):

## Not verified

What could not be checked, stated plainly.

## Hosted database

Every statement applied to the hosted Supabase project in this phase, and on whose word. "Nothing applied" when that is the case.

## Weight

- Lines of code at the root, excluding lockfiles:
- Dependencies in `package.json` (dependencies + devDependencies):
- Test files:
- Files in `supabase/migrations`:
- CI jobs:

## Anything built that the prompt did not ask for

List, or "None".

## Questions for the coordinator

Decisions needed before the next phase.

## Follow-ups for the owner

Actions only he can take.
