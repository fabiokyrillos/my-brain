CREATE TABLE public.user_shortcuts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  shortcut_key TEXT NOT NULL,
  label TEXT NOT NULL,
  icon TEXT NOT NULL,
  route TEXT NOT NULL,
  section TEXT NOT NULL DEFAULT 'home',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.user_shortcuts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read on user_shortcuts" ON public.user_shortcuts FOR SELECT USING (true);
CREATE POLICY "Allow public insert on user_shortcuts" ON public.user_shortcuts FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on user_shortcuts" ON public.user_shortcuts FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on user_shortcuts" ON public.user_shortcuts FOR DELETE USING (true);

-- Insert default shortcuts
INSERT INTO public.user_shortcuts (shortcut_key, label, icon, route, section, sort_order) VALUES
  ('new-expense', 'Nova Despesa', 'TrendingDown', '/financeiro/despesas', 'financeiro', 1),
  ('new-income', 'Novo Recebimento', 'TrendingUp', '/financeiro/recebimentos', 'financeiro', 2),
  ('shopping-list', 'Lista de Compras', 'ShoppingCart', '/casa/lista-compras', 'casa', 3),
  ('organization', 'Organização', 'Calendar', '/casa/organizacao', 'casa', 4);