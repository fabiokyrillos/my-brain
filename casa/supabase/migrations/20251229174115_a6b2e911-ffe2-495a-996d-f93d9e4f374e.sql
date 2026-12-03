-- Create table for year-end retrospective events
CREATE TABLE public.retrospective_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  marker TEXT NOT NULL CHECK (marker IN ('Casal', 'Fábio', 'Camila')),
  is_in_pot BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.retrospective_events ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Allow public read access on retrospective_events"
ON public.retrospective_events
FOR SELECT
USING (true);

CREATE POLICY "Allow public insert on retrospective_events"
ON public.retrospective_events
FOR INSERT
WITH CHECK (true);

CREATE POLICY "Allow public update on retrospective_events"
ON public.retrospective_events
FOR UPDATE
USING (true);

CREATE POLICY "Allow public delete on retrospective_events"
ON public.retrospective_events
FOR DELETE
USING (true);