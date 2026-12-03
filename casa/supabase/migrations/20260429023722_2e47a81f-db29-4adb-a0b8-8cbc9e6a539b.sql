-- Add photo group system to tip_photos
ALTER TABLE public.tip_photos 
  ADD COLUMN IF NOT EXISTS photo_group text NOT NULL DEFAULT 'avaliando',
  ADD COLUMN IF NOT EXISTS is_archived boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_tip_photos_group ON public.tip_photos(photo_group);
CREATE INDEX IF NOT EXISTS idx_tip_photos_archived ON public.tip_photos(is_archived);

-- Custom photo groups per household
CREATE TABLE IF NOT EXISTS public.tip_photo_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL,
  user_id uuid NOT NULL,
  name text NOT NULL,
  slug text NOT NULL,
  color text NOT NULL DEFAULT '#3b82f6',
  icon text,
  is_default boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (household_id, slug)
);

ALTER TABLE public.tip_photo_groups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Household access tip_photo_groups"
ON public.tip_photo_groups
FOR ALL
TO authenticated
USING (household_id = get_user_household_id(auth.uid()))
WITH CHECK (household_id = get_user_household_id(auth.uid()));