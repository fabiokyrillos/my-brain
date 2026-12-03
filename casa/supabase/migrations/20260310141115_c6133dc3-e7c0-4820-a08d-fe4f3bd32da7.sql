
-- 1. Create households table
CREATE TABLE public.households (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT 'Minha Casa',
  owner_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;

-- 2. Create household_members table
CREATE TABLE public.household_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'active',
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(household_id, user_id)
);
ALTER TABLE public.household_members ENABLE ROW LEVEL SECURITY;

-- 3. Create household_invites table
CREATE TABLE public.household_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  invited_email text NOT NULL,
  invited_by uuid NOT NULL,
  token text NOT NULL DEFAULT gen_random_uuid()::text,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days')
);
ALTER TABLE public.household_invites ENABLE ROW LEVEL SECURITY;

-- 4. Security definer function to get household_id
CREATE OR REPLACE FUNCTION public.get_user_household_id(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT household_id FROM public.household_members
  WHERE user_id = _user_id AND status = 'active'
  LIMIT 1
$$;

-- 5. RLS for households: members can read, owner can manage
CREATE POLICY "Members can read own household"
ON public.households FOR SELECT TO authenticated
USING (id = public.get_user_household_id(auth.uid()));

CREATE POLICY "Users can insert household"
ON public.households FOR INSERT TO authenticated
WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Owner can update household"
ON public.households FOR UPDATE TO authenticated
USING (owner_id = auth.uid());

-- 6. RLS for household_members
CREATE POLICY "Members can read household members"
ON public.household_members FOR SELECT TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()));

CREATE POLICY "Users can insert own membership"
ON public.household_members FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Owner can manage members"
ON public.household_members FOR DELETE TO authenticated
USING (household_id IN (SELECT id FROM public.households WHERE owner_id = auth.uid()));

-- 7. RLS for household_invites
CREATE POLICY "Household members can read invites"
ON public.household_invites FOR SELECT TO authenticated
USING (household_id = public.get_user_household_id(auth.uid()));

CREATE POLICY "Household members can create invites"
ON public.household_invites FOR INSERT TO authenticated
WITH CHECK (household_id = public.get_user_household_id(auth.uid()));

CREATE POLICY "Invited user can read own invites by email"
ON public.household_invites FOR SELECT TO authenticated
USING (invited_email = (SELECT email FROM auth.users WHERE id = auth.uid()));

CREATE POLICY "Invited user can update own invites"
ON public.household_invites FOR UPDATE TO authenticated
USING (invited_email = (SELECT email FROM auth.users WHERE id = auth.uid()));

-- 8. Function to auto-create household on signup
CREATE OR REPLACE FUNCTION public.handle_new_user_household()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Check if user has a pending invite; if not, create a new household
  IF NOT EXISTS (
    SELECT 1 FROM public.household_invites
    WHERE invited_email = NEW.email AND status = 'pending'
  ) THEN
    INSERT INTO public.households (owner_id) VALUES (NEW.id);
    INSERT INTO public.household_members (household_id, user_id, status)
    VALUES (
      (SELECT id FROM public.households WHERE owner_id = NEW.id LIMIT 1),
      NEW.id,
      'active'
    );
  END IF;
  RETURN NEW;
END;
$$;

-- 9. Function to accept invite
CREATE OR REPLACE FUNCTION public.accept_household_invite(_invite_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_household_id uuid;
  v_user_id uuid;
  v_email text;
BEGIN
  v_user_id := auth.uid();
  SELECT email INTO v_email FROM auth.users WHERE id = v_user_id;
  
  SELECT household_id INTO v_household_id
  FROM public.household_invites
  WHERE id = _invite_id AND invited_email = v_email AND status = 'pending';
  
  IF v_household_id IS NULL THEN
    RAISE EXCEPTION 'Convite não encontrado ou expirado';
  END IF;
  
  -- Add user to household
  INSERT INTO public.household_members (household_id, user_id, status)
  VALUES (v_household_id, v_user_id, 'active')
  ON CONFLICT (household_id, user_id) DO UPDATE SET status = 'active';
  
  -- Mark invite as accepted
  UPDATE public.household_invites SET status = 'accepted' WHERE id = _invite_id;
  
  -- Remove any solo household the user might have
  DELETE FROM public.households
  WHERE owner_id = v_user_id
  AND id != v_household_id
  AND NOT EXISTS (
    SELECT 1 FROM public.household_members
    WHERE household_id = households.id AND user_id != v_user_id
  );
END;
$$;
