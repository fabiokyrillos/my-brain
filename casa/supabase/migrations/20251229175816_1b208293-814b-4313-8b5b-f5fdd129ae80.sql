-- Add event_date column to retrospective_events
ALTER TABLE public.retrospective_events 
ADD COLUMN event_date DATE;