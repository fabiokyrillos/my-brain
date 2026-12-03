-- Add status to experience_places (wishlist support)
ALTER TABLE public.experience_places
ADD COLUMN status text NOT NULL DEFAULT 'visited';

-- Add companions field to experience_visits
ALTER TABLE public.experience_visits
ADD COLUMN companions text;

-- Create experience_visit_photos table
CREATE TABLE public.experience_visit_photos (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  visit_id uuid NOT NULL REFERENCES public.experience_visits(id) ON DELETE CASCADE,
  household_id uuid NOT NULL,
  user_id uuid NOT NULL,
  file_name text NOT NULL,
  file_path text NOT NULL,
  file_size integer NOT NULL,
  mime_type text NOT NULL,
  caption text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.experience_visit_photos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Household access experience_visit_photos"
ON public.experience_visit_photos
FOR ALL
TO authenticated
USING (household_id = get_user_household_id(auth.uid()))
WITH CHECK (household_id = get_user_household_id(auth.uid()));

-- Create storage bucket for experience photos
INSERT INTO storage.buckets (id, name, public) VALUES ('experience-photos', 'experience-photos', false);

-- Storage policies
CREATE POLICY "Users can upload experience photos"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'experience-photos' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can view experience photos"
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'experience-photos');

CREATE POLICY "Users can delete own experience photos"
ON storage.objects
FOR DELETE
TO authenticated
USING (bucket_id = 'experience-photos' AND auth.uid()::text = (storage.foldername(name))[1]);