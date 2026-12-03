
-- shared_notes table
CREATE TABLE public.shared_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  content text NOT NULL,
  is_done boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.shared_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users CRUD shared_notes"
  ON public.shared_notes FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

-- important_dates table
CREATE TABLE public.important_dates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  event_date date NOT NULL,
  is_recurring boolean NOT NULL DEFAULT true,
  category text NOT NULL DEFAULT 'outro',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.important_dates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users CRUD important_dates"
  ON public.important_dates FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

-- meal_plans table
CREATE TABLE public.meal_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  date date NOT NULL,
  meal_type text NOT NULL,
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.meal_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users CRUD meal_plans"
  ON public.meal_plans FOR ALL TO authenticated
  USING (true) WITH CHECK (true);
