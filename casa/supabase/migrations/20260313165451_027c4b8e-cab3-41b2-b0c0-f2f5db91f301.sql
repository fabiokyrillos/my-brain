
CREATE TABLE public.trip_detail_photos (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  trip_detail_id uuid NOT NULL REFERENCES public.trip_details(id) ON DELETE CASCADE,
  file_path text NOT NULL,
  file_name text NOT NULL,
  file_size integer NOT NULL,
  mime_type text NOT NULL,
  caption text,
  user_id uuid NOT NULL,
  household_id uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.trip_detail_photos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Household access trip_detail_photos"
  ON public.trip_detail_photos
  FOR ALL
  TO authenticated
  USING (household_id = get_user_household_id(auth.uid()))
  WITH CHECK (household_id = get_user_household_id(auth.uid()));
