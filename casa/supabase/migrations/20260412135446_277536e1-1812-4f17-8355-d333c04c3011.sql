
-- experience_places: the venue itself
CREATE TABLE public.experience_places (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  household_id uuid NOT NULL,
  user_id uuid NOT NULL,
  name text NOT NULL,
  type text NOT NULL DEFAULT 'restaurante',
  address text,
  maps_url text,
  instagram_url text,
  cover_image_url text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.experience_places ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Household access experience_places"
  ON public.experience_places FOR ALL TO authenticated
  USING (household_id = get_user_household_id(auth.uid()))
  WITH CHECK (household_id = get_user_household_id(auth.uid()));

CREATE INDEX idx_experience_places_household ON public.experience_places(household_id);

-- experience_place_categories: junction for multiple categories per place
CREATE TABLE public.experience_place_categories (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  place_id uuid NOT NULL REFERENCES public.experience_places(id) ON DELETE CASCADE,
  category text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.experience_place_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Household access experience_place_categories"
  ON public.experience_place_categories FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.experience_places
    WHERE id = experience_place_categories.place_id
      AND household_id = get_user_household_id(auth.uid())
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.experience_places
    WHERE id = experience_place_categories.place_id
      AND household_id = get_user_household_id(auth.uid())
  ));

-- experience_visits: each visit to a place
CREATE TABLE public.experience_visits (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  place_id uuid NOT NULL REFERENCES public.experience_places(id) ON DELETE CASCADE,
  household_id uuid NOT NULL,
  user_id uuid NOT NULL,
  visit_date date NOT NULL DEFAULT CURRENT_DATE,
  rating numeric,
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.experience_visits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Household access experience_visits"
  ON public.experience_visits FOR ALL TO authenticated
  USING (household_id = get_user_household_id(auth.uid()))
  WITH CHECK (household_id = get_user_household_id(auth.uid()));

CREATE INDEX idx_experience_visits_place ON public.experience_visits(place_id);
CREATE INDEX idx_experience_visits_household ON public.experience_visits(household_id);

-- experience_visit_items: items consumed per visit
CREATE TABLE public.experience_visit_items (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  visit_id uuid NOT NULL REFERENCES public.experience_visits(id) ON DELETE CASCADE,
  household_id uuid NOT NULL,
  name text NOT NULL,
  rating numeric,
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.experience_visit_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Household access experience_visit_items"
  ON public.experience_visit_items FOR ALL TO authenticated
  USING (household_id = get_user_household_id(auth.uid()))
  WITH CHECK (household_id = get_user_household_id(auth.uid()));

CREATE INDEX idx_experience_visit_items_visit ON public.experience_visit_items(visit_id);
