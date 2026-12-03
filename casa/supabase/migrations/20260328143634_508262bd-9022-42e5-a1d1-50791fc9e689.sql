
CREATE TABLE public.financial_forecasts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid REFERENCES public.households(id) ON DELETE CASCADE,
  forecast_data jsonb NOT NULL,
  summary text,
  forecast_months integer NOT NULL DEFAULT 3,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.financial_forecasts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Household access financial_forecasts"
ON public.financial_forecasts
FOR ALL
TO authenticated
USING (household_id = get_user_household_id(auth.uid()))
WITH CHECK (household_id = get_user_household_id(auth.uid()));
