-- Close the two loose policies on household membership (ADR-208).
--
-- 1. "Users can insert own membership" let any signed-in account insert a row
--    in household_members for any house, as long as user_id was its own: any
--    account could join any house. Neither application inserts there: an
--    invite is accepted by accept_household_invite, SECURITY DEFINER, and the
--    only other writer, handle_new_user_household (also SECURITY DEFINER), is
--    not attached to any trigger on the hosted project. The policy goes, and
--    with it every insert by `authenticated`.
--
-- 2. "Invited user can update own invites" had no WITH CHECK, so the person
--    invited could rewrite any column of their own invite, household_id
--    included: invite themself from a house they belong to, move the invite to
--    another house, accept it, and be in. It now lets the person invited do one
--    thing only: decline a pending invite. Every other column must stay as it
--    was; accepting stays with accept_household_invite. Policies cannot see the old row, so the check reads it back; the
--    subquery is subject to the SELECT policies of household_invites, which
--    call functions and hold no subquery, so it does not recurse.
--
-- Idempotent. To undo, restore the two policies as 0001_baseline.sql had them:
--
--   create policy "Users can insert own membership" on casa.household_members
--     for insert to authenticated with check (user_id = auth.uid());
--   drop policy if exists "Invited user can update own invites" on casa.household_invites;
--   create policy "Invited user can update own invites" on casa.household_invites
--     for update to authenticated using (invited_email = casa.get_auth_email());

drop policy if exists "Users can insert own membership" on casa.household_members;

drop policy if exists "Invited user can update own invites" on casa.household_invites;
create policy "Invited user can update own invites" on casa.household_invites
  for update to authenticated
  using (invited_email = casa.get_auth_email() and status = 'pending')
  with check (
    invited_email = casa.get_auth_email()
    and status = 'declined'
    and exists (
      select 1 from casa.household_invites as stored
      where stored.id = household_invites.id
        and stored.household_id = household_invites.household_id
        and stored.invited_email = household_invites.invited_email
        and stored.invited_by = household_invites.invited_by
        and stored.token = household_invites.token
        and stored.created_at = household_invites.created_at
        and stored.expires_at = household_invites.expires_at
        and stored.display_name is not distinct from household_invites.display_name
    )
  );
