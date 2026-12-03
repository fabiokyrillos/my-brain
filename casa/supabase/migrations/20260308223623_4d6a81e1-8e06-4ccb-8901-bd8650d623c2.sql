
CREATE TABLE public.destination_visits (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  destination_id uuid NOT NULL REFERENCES public.destinations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  start_date date NOT NULL,
  end_date date,
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.destination_visits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users CRUD own destination_visits" ON public.destination_visits
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
