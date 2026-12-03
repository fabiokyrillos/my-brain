
-- Trip budget categories (estimated amounts per category per visit)
CREATE TABLE public.trip_budget_categories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  visit_id UUID NOT NULL REFERENCES public.destination_visits(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  estimated_amount NUMERIC NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  household_id UUID REFERENCES public.households(id),
  user_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.trip_budget_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Household access trip_budget_categories"
  ON public.trip_budget_categories FOR ALL TO authenticated
  USING (household_id = get_user_household_id(auth.uid()))
  WITH CHECK (household_id = get_user_household_id(auth.uid()));

-- Trip budget expenses (actual spending entries)
CREATE TABLE public.trip_budget_expenses (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  category_id UUID NOT NULL REFERENCES public.trip_budget_categories(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  household_id UUID REFERENCES public.households(id),
  user_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.trip_budget_expenses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Household access trip_budget_expenses"
  ON public.trip_budget_expenses FOR ALL TO authenticated
  USING (household_id = get_user_household_id(auth.uid()))
  WITH CHECK (household_id = get_user_household_id(auth.uid()));
