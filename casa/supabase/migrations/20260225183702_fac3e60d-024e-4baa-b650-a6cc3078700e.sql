
-- Create shopping_lists table
CREATE TABLE public.shopping_lists (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  completed_at TIMESTAMP WITH TIME ZONE
);

-- Create shopping_list_items table
CREATE TABLE public.shopping_list_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  list_id UUID NOT NULL REFERENCES public.shopping_lists(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Outros',
  quantity TEXT,
  estimated_price NUMERIC,
  is_checked BOOLEAN NOT NULL DEFAULT false,
  consumption_days INTEGER,
  purchased_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- RLS for shopping_lists
ALTER TABLE public.shopping_lists ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public read on shopping_lists" ON public.shopping_lists FOR SELECT USING (true);
CREATE POLICY "Allow public insert on shopping_lists" ON public.shopping_lists FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on shopping_lists" ON public.shopping_lists FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on shopping_lists" ON public.shopping_lists FOR DELETE USING (true);

-- RLS for shopping_list_items
ALTER TABLE public.shopping_list_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public read on shopping_list_items" ON public.shopping_list_items FOR SELECT USING (true);
CREATE POLICY "Allow public insert on shopping_list_items" ON public.shopping_list_items FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on shopping_list_items" ON public.shopping_list_items FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on shopping_list_items" ON public.shopping_list_items FOR DELETE USING (true);
