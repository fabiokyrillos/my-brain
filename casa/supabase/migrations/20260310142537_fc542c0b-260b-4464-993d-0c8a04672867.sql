
-- 1. Allow household members to read each other's profiles
CREATE POLICY "Household members can read profiles"
ON public.profiles FOR SELECT TO authenticated
USING (
  user_id IN (
    SELECT hm.user_id FROM public.household_members hm
    WHERE hm.household_id = public.get_user_household_id(auth.uid())
    AND hm.status = 'active'
  )
);

-- 2. Fix household_invites: replace the policy that references auth.users
-- Drop the problematic policies that reference auth.users
DROP POLICY IF EXISTS "Invited user can read own invites by email" ON public.household_invites;
DROP POLICY IF EXISTS "Invited user can update own invites" ON public.household_invites;

-- Create a security definer function to get current user email
CREATE OR REPLACE FUNCTION public.get_auth_email()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT email::text FROM auth.users WHERE id = auth.uid()
$$;

-- Recreate policies using the helper function
CREATE POLICY "Invited user can read own invites by email"
ON public.household_invites FOR SELECT TO authenticated
USING (invited_email = public.get_auth_email());

CREATE POLICY "Invited user can update own invites"
ON public.household_invites FOR UPDATE TO authenticated
USING (invited_email = public.get_auth_email());
