-- 1. Add checked_by_name to shopping_list_items
ALTER TABLE public.shopping_list_items ADD COLUMN checked_by_name text;

-- 2. Trip preparation checklists
CREATE TABLE public.trip_checklist_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id uuid NOT NULL REFERENCES public.destination_visits(id) ON DELETE CASCADE,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'geral',
  is_checked boolean NOT NULL DEFAULT false,
  checked_by_name text,
  sort_order integer NOT NULL DEFAULT 0,
  household_id uuid REFERENCES public.households(id),
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.trip_checklist_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Household access trip_checklist_items"
  ON public.trip_checklist_items
  FOR ALL
  TO authenticated
  USING (household_id = get_user_household_id(auth.uid()))
  WITH CHECK (household_id = get_user_household_id(auth.uid()));

-- 3. Checklist templates
CREATE TABLE public.trip_checklist_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  household_id uuid REFERENCES public.households(id),
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.trip_checklist_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Household access trip_checklist_templates"
  ON public.trip_checklist_templates
  FOR ALL
  TO authenticated
  USING (household_id = get_user_household_id(auth.uid()))
  WITH CHECK (household_id = get_user_household_id(auth.uid()));