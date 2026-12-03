
CREATE TABLE public.visited_countries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  country_code TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (user_id, country_code)
);

ALTER TABLE public.visited_countries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own visited_countries" ON public.visited_countries FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users insert own visited_countries" ON public.visited_countries FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own visited_countries" ON public.visited_countries FOR DELETE USING (auth.uid() = user_id);

CREATE TABLE public.visited_states (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  state_code TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (user_id, state_code)
);

ALTER TABLE public.visited_states ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own visited_states" ON public.visited_states FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users insert own visited_states" ON public.visited_states FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own visited_states" ON public.visited_states FOR DELETE USING (auth.uid() = user_id);
