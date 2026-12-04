Last updated: 2026-12-04 (unification task 0.4 done.)

# TODO

The backlog is `docs/initiatives/unification/UNIFICATION_PLAN.md`, section 7, worked one task at a time and in order. This file names the next task and keeps a short list of what sits outside the plan. History before 2026-12-04 is in `docs/reports/shared/STATE_HISTORY.md`.

## Next

- **0.1 Push on the owner's device** (the owner, on his phone): turn notifications off and on in My Brain on each device, create a reminder a few minutes before the next full hour, and expect the push a few minutes past the hour. If it does not arrive, read `notification_deliveries` for the reason.
- **0.5 Clean start for My Brain**: list what would be deleted from the owner's account and what stays; delete only on his explicit confirmation of that list. Not reversible.

## Outside the plan

- **Casa's lint:** 244 errors in `casa/` (recorded 2026-12-03). It stops mattering when `casa/` is deleted in phase 5; fix only what a task touches.
- **Vercel's public VAPID key:** no hosted check yet that it matches the sender's (ADR-206).
- **Household notices as push:** plan task 3.5.
- **Two loose policies in `casa`, found in task 0.4:** `household_members` "Users can insert own membership" checks only `user_id = auth.uid()`, so any signed-in account can add itself to a household whose id it knows; `household_invites` "Invited user can update own invites" lets the invitee change the invite's `household_id`. Limited while sign-up is closed; tighten both (a numbered file in `casa/supabase/casa/schema`, applied on the owner's word) before sign-up ever opens or WhatsApp capture adds an input.
- **Camila cannot recover her password by email:** the project has no custom SMTP, and Supabase's default mailer only reaches the organisation's team.
