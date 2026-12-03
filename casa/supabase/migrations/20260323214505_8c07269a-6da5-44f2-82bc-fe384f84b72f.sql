CREATE POLICY "Household members can delete invites"
ON public.household_invites
FOR DELETE
TO authenticated
USING (household_id = get_user_household_id(auth.uid()));