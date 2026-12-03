
DROP POLICY IF EXISTS "Household access travel_shopping_lists" ON public.travel_shopping_lists;
CREATE POLICY "Household access travel_shopping_lists"
ON public.travel_shopping_lists
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.user_id = auth.uid()
      AND hm.status = 'active'
      AND hm.household_id = (
        SELECT hm2.household_id FROM public.household_members hm2
        WHERE hm2.user_id = travel_shopping_lists.created_by
          AND hm2.status = 'active'
        LIMIT 1
      )
  )
)
WITH CHECK (
  auth.uid() = created_by
  AND EXISTS (
    SELECT 1 FROM public.household_members hm
    WHERE hm.user_id = auth.uid() AND hm.status = 'active'
  )
  AND (
    destination_id IS NULL
    OR EXISTS (
      SELECT 1 FROM public.destinations d
      JOIN public.household_members hm ON hm.household_id = d.household_id
      WHERE d.id = destination_id
        AND hm.user_id = auth.uid()
        AND hm.status = 'active'
    )
  )
);

REVOKE ALL ON FUNCTION public.handle_new_user_household() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.handle_new_user_household() FROM anon;
REVOKE ALL ON FUNCTION public.handle_new_user_household() FROM authenticated;
REVOKE ALL ON FUNCTION public.accept_household_invite(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.accept_household_invite(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.accept_household_invite(uuid) TO authenticated;
