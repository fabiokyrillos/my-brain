
CREATE TABLE public.trip_details (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id uuid NOT NULL REFERENCES public.destination_visits(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'other',
  title text NOT NULL,
  content text,
  confirmation_code text,
  start_datetime timestamptz,
  end_datetime timestamptz,
  location text,
  link text,
  household_id uuid REFERENCES public.households(id),
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.trip_details ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Household access trip_details"
  ON public.trip_details
  FOR ALL
  TO authenticated
  USING (household_id = get_user_household_id(auth.uid()))
  WITH CHECK (household_id = get_user_household_id(auth.uid()));
