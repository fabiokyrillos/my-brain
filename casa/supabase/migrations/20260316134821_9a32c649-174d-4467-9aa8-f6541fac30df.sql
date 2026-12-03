CREATE TABLE public.dismissed_duplicates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid REFERENCES public.households(id),
  duplicate_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  user_id uuid NOT NULL,
  UNIQUE (household_id, duplicate_key)
);

ALTER TABLE public.dismissed_duplicates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Household access dismissed_duplicates"
  ON public.dismissed_duplicates
  FOR ALL
  TO authenticated
  USING (household_id = get_user_household_id(auth.uid()))
  WITH CHECK (household_id = get_user_household_id(auth.uid()));