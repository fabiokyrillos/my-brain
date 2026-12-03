
-- Add visited_date and notes to visited_countries
ALTER TABLE public.visited_countries 
  ADD COLUMN visited_date date,
  ADD COLUMN notes text;

-- Add visited_date and notes to visited_states
ALTER TABLE public.visited_states 
  ADD COLUMN visited_date date,
  ADD COLUMN notes text;

-- Allow users to update their own visited_countries (for adding date/notes)
CREATE POLICY "Users update own visited_countries"
  ON public.visited_countries
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Allow users to update their own visited_states (for adding date/notes)
CREATE POLICY "Users update own visited_states"
  ON public.visited_states
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
