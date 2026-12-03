
-- Add household_id to all data tables
ALTER TABLE public.expenses ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.incomes ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.budgets ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.recurring_costs ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.savings_goals ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.organization ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.organization_records ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.shopping_lists ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.shopping_list_items ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.important_dates ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.shared_notes ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.meal_plans ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.destinations ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.subdestinations ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.tips ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.destination_visits ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.travel_categories ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.travel_tags ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.visited_countries ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.visited_states ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.travel_photos ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.transaction_attachments ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.user_shortcuts ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.categories ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.stores ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.shopping_items ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.store_prices ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.exchange_rates ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.retrospective_events ADD COLUMN household_id uuid REFERENCES public.households(id);
ALTER TABLE public.profiles ADD COLUMN household_id uuid REFERENCES public.households(id);

-- Add created_by_name to transactional tables
ALTER TABLE public.expenses ADD COLUMN created_by_name text;
ALTER TABLE public.incomes ADD COLUMN created_by_name text;
ALTER TABLE public.organization_records ADD COLUMN created_by_name text;
ALTER TABLE public.shopping_list_items ADD COLUMN created_by_name text;
ALTER TABLE public.meal_plans ADD COLUMN created_by_name text;

-- Migrate existing data: create household for each existing user and assign data
DO $$
DECLARE
  r RECORD;
  h_id uuid;
BEGIN
  -- For each distinct user_id across key tables, create a household
  FOR r IN (
    SELECT DISTINCT user_id FROM public.profiles WHERE user_id IS NOT NULL
    UNION
    SELECT DISTINCT user_id FROM public.expenses WHERE user_id IS NOT NULL
    UNION
    SELECT DISTINCT user_id FROM public.incomes WHERE user_id IS NOT NULL
  ) LOOP
    -- Check if user already has a household
    SELECT household_id INTO h_id FROM public.household_members WHERE user_id = r.user_id AND status = 'active' LIMIT 1;
    IF h_id IS NULL THEN
      INSERT INTO public.households (owner_id) VALUES (r.user_id) RETURNING id INTO h_id;
      INSERT INTO public.household_members (household_id, user_id, status) VALUES (h_id, r.user_id, 'active');
    END IF;
    
    -- Update all tables for this user
    UPDATE public.expenses SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.incomes SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.budgets SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.recurring_costs SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.savings_goals SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.organization SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.organization_records SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.shopping_lists SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.shopping_list_items SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.important_dates SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.shared_notes SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.meal_plans SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.destinations SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.subdestinations SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.destination_visits SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.travel_categories SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.travel_tags SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.visited_countries SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.visited_states SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.travel_photos SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.transaction_attachments SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.user_shortcuts SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.categories SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.retrospective_events SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    UPDATE public.profiles SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
  END LOOP;
  
  -- Handle tables with created_by instead of user_id
  FOR r IN (
    SELECT DISTINCT created_by as user_id FROM public.tips WHERE created_by IS NOT NULL
    UNION
    SELECT DISTINCT created_by FROM public.stores WHERE created_by IS NOT NULL
    UNION
    SELECT DISTINCT created_by FROM public.shopping_items WHERE created_by IS NOT NULL
    UNION
    SELECT DISTINCT created_by FROM public.store_prices WHERE created_by IS NOT NULL
  ) LOOP
    SELECT household_id INTO h_id FROM public.household_members WHERE user_id = r.user_id AND status = 'active' LIMIT 1;
    IF h_id IS NOT NULL THEN
      UPDATE public.tips SET household_id = h_id WHERE created_by = r.user_id AND household_id IS NULL;
      UPDATE public.stores SET household_id = h_id WHERE created_by = r.user_id AND household_id IS NULL;
      UPDATE public.shopping_items SET household_id = h_id WHERE created_by = r.user_id AND household_id IS NULL;
      UPDATE public.store_prices SET household_id = h_id WHERE created_by = r.user_id AND household_id IS NULL;
    END IF;
  END LOOP;

  -- Handle exchange_rates
  FOR r IN (
    SELECT DISTINCT user_id FROM public.exchange_rates WHERE user_id IS NOT NULL
  ) LOOP
    SELECT household_id INTO h_id FROM public.household_members WHERE user_id = r.user_id AND status = 'active' LIMIT 1;
    IF h_id IS NOT NULL THEN
      UPDATE public.exchange_rates SET household_id = h_id WHERE user_id = r.user_id AND household_id IS NULL;
    END IF;
  END LOOP;
END $$;

-- Set created_by_name for existing data using profiles
UPDATE public.expenses e SET created_by_name = COALESCE(p.display_name, 'Usuário')
FROM public.profiles p WHERE e.user_id = p.user_id AND e.created_by_name IS NULL;

UPDATE public.incomes i SET created_by_name = COALESCE(p.display_name, 'Usuário')
FROM public.profiles p WHERE i.user_id = p.user_id AND i.created_by_name IS NULL;

UPDATE public.organization_records o SET created_by_name = COALESCE(p.display_name, 'Usuário')
FROM public.profiles p WHERE o.user_id = p.user_id AND o.created_by_name IS NULL;

UPDATE public.shopping_list_items s SET created_by_name = COALESCE(p.display_name, 'Usuário')
FROM public.profiles p WHERE s.user_id = p.user_id AND s.created_by_name IS NULL;

UPDATE public.meal_plans m SET created_by_name = COALESCE(p.display_name, 'Usuário')
FROM public.profiles p WHERE m.user_id = p.user_id AND m.created_by_name IS NULL;
