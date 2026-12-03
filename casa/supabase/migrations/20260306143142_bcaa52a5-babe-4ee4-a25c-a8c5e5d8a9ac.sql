
-- Add rating column to visited_countries and visited_states
ALTER TABLE public.visited_countries ADD COLUMN rating numeric DEFAULT NULL;
ALTER TABLE public.visited_states ADD COLUMN rating numeric DEFAULT NULL;

-- Create travel_photos table
CREATE TABLE public.travel_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  place_type text NOT NULL, -- 'country' or 'state'
  place_code text NOT NULL,
  file_path text NOT NULL,
  file_name text NOT NULL,
  file_size integer NOT NULL,
  mime_type text NOT NULL,
  caption text DEFAULT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.travel_photos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own travel_photos" ON public.travel_photos FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own travel_photos" ON public.travel_photos FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own travel_photos" ON public.travel_photos FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users update own travel_photos" ON public.travel_photos FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Create storage bucket for travel photos
INSERT INTO storage.buckets (id, name, public) VALUES ('travel-photos', 'travel-photos', false);

-- Storage RLS policies
CREATE POLICY "Users upload own travel photos" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'travel-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Users read own travel photos" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'travel-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Users delete own travel photos" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'travel-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
