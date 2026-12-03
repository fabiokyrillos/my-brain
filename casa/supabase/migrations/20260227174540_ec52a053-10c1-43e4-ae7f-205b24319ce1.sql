
-- Add user_id to all tables
ALTER TABLE public.incomes ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.expenses ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.budgets ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.recurring_costs ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.transaction_attachments ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.shopping_lists ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.organization ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.organization_records ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.retrospective_events ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.categories ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.user_shortcuts ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.shopping_list_items ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- Drop all existing public policies
-- incomes
DROP POLICY IF EXISTS "Allow public read access on incomes" ON public.incomes;
DROP POLICY IF EXISTS "Allow public insert on incomes" ON public.incomes;
DROP POLICY IF EXISTS "Allow public update on incomes" ON public.incomes;
DROP POLICY IF EXISTS "Allow public delete on incomes" ON public.incomes;

-- expenses
DROP POLICY IF EXISTS "Allow public read access on expenses" ON public.expenses;
DROP POLICY IF EXISTS "Allow public insert on expenses" ON public.expenses;
DROP POLICY IF EXISTS "Allow public update on expenses" ON public.expenses;
DROP POLICY IF EXISTS "Allow public delete on expenses" ON public.expenses;

-- budgets
DROP POLICY IF EXISTS "Allow public read access on budgets" ON public.budgets;
DROP POLICY IF EXISTS "Allow public insert on budgets" ON public.budgets;
DROP POLICY IF EXISTS "Allow public update on budgets" ON public.budgets;
DROP POLICY IF EXISTS "Allow public delete on budgets" ON public.budgets;

-- recurring_costs
DROP POLICY IF EXISTS "Allow public read access on recurring_costs" ON public.recurring_costs;
DROP POLICY IF EXISTS "Allow public insert on recurring_costs" ON public.recurring_costs;
DROP POLICY IF EXISTS "Allow public update on recurring_costs" ON public.recurring_costs;
DROP POLICY IF EXISTS "Allow public delete on recurring_costs" ON public.recurring_costs;

-- transaction_attachments
DROP POLICY IF EXISTS "Allow public read access on transaction_attachments" ON public.transaction_attachments;
DROP POLICY IF EXISTS "Allow public insert on transaction_attachments" ON public.transaction_attachments;
DROP POLICY IF EXISTS "Allow public delete on transaction_attachments" ON public.transaction_attachments;

-- shopping_lists
DROP POLICY IF EXISTS "Allow public read on shopping_lists" ON public.shopping_lists;
DROP POLICY IF EXISTS "Allow public insert on shopping_lists" ON public.shopping_lists;
DROP POLICY IF EXISTS "Allow public update on shopping_lists" ON public.shopping_lists;
DROP POLICY IF EXISTS "Allow public delete on shopping_lists" ON public.shopping_lists;

-- shopping_list_items
DROP POLICY IF EXISTS "Allow public read on shopping_list_items" ON public.shopping_list_items;
DROP POLICY IF EXISTS "Allow public insert on shopping_list_items" ON public.shopping_list_items;
DROP POLICY IF EXISTS "Allow public update on shopping_list_items" ON public.shopping_list_items;
DROP POLICY IF EXISTS "Allow public delete on shopping_list_items" ON public.shopping_list_items;

-- organization
DROP POLICY IF EXISTS "Allow public read access on organization" ON public.organization;
DROP POLICY IF EXISTS "Allow public insert on organization" ON public.organization;
DROP POLICY IF EXISTS "Allow public update on organization" ON public.organization;
DROP POLICY IF EXISTS "Allow public delete on organization" ON public.organization;

-- organization_records
DROP POLICY IF EXISTS "Allow public read access on organization_records" ON public.organization_records;
DROP POLICY IF EXISTS "Allow public insert on organization_records" ON public.organization_records;
DROP POLICY IF EXISTS "Allow public update on organization_records" ON public.organization_records;
DROP POLICY IF EXISTS "Allow public delete on organization_records" ON public.organization_records;

-- retrospective_events
DROP POLICY IF EXISTS "Allow public read access on retrospective_events" ON public.retrospective_events;
DROP POLICY IF EXISTS "Allow public insert on retrospective_events" ON public.retrospective_events;
DROP POLICY IF EXISTS "Allow public update on retrospective_events" ON public.retrospective_events;
DROP POLICY IF EXISTS "Allow public delete on retrospective_events" ON public.retrospective_events;

-- categories
DROP POLICY IF EXISTS "Allow public read access on categories" ON public.categories;
DROP POLICY IF EXISTS "Allow public insert on categories" ON public.categories;

-- user_shortcuts
DROP POLICY IF EXISTS "Allow public read on user_shortcuts" ON public.user_shortcuts;
DROP POLICY IF EXISTS "Allow public insert on user_shortcuts" ON public.user_shortcuts;
DROP POLICY IF EXISTS "Allow public update on user_shortcuts" ON public.user_shortcuts;
DROP POLICY IF EXISTS "Allow public delete on user_shortcuts" ON public.user_shortcuts;

-- Create user-scoped RLS policies for all tables
-- incomes
CREATE POLICY "Users read own incomes" ON public.incomes FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own incomes" ON public.incomes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own incomes" ON public.incomes FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users delete own incomes" ON public.incomes FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- expenses
CREATE POLICY "Users read own expenses" ON public.expenses FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own expenses" ON public.expenses FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own expenses" ON public.expenses FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users delete own expenses" ON public.expenses FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- budgets
CREATE POLICY "Users read own budgets" ON public.budgets FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own budgets" ON public.budgets FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own budgets" ON public.budgets FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users delete own budgets" ON public.budgets FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- recurring_costs
CREATE POLICY "Users read own recurring_costs" ON public.recurring_costs FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own recurring_costs" ON public.recurring_costs FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own recurring_costs" ON public.recurring_costs FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users delete own recurring_costs" ON public.recurring_costs FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- transaction_attachments
CREATE POLICY "Users read own attachments" ON public.transaction_attachments FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own attachments" ON public.transaction_attachments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own attachments" ON public.transaction_attachments FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- shopping_lists
CREATE POLICY "Users read own shopping_lists" ON public.shopping_lists FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own shopping_lists" ON public.shopping_lists FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own shopping_lists" ON public.shopping_lists FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users delete own shopping_lists" ON public.shopping_lists FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- shopping_list_items
CREATE POLICY "Users read own shopping_list_items" ON public.shopping_list_items FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own shopping_list_items" ON public.shopping_list_items FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own shopping_list_items" ON public.shopping_list_items FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users delete own shopping_list_items" ON public.shopping_list_items FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- organization
CREATE POLICY "Users read own organization" ON public.organization FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own organization" ON public.organization FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own organization" ON public.organization FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users delete own organization" ON public.organization FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- organization_records
CREATE POLICY "Users read own organization_records" ON public.organization_records FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own organization_records" ON public.organization_records FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own organization_records" ON public.organization_records FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users delete own organization_records" ON public.organization_records FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- retrospective_events
CREATE POLICY "Users read own retrospective_events" ON public.retrospective_events FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own retrospective_events" ON public.retrospective_events FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own retrospective_events" ON public.retrospective_events FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users delete own retrospective_events" ON public.retrospective_events FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- categories
CREATE POLICY "Users read own categories" ON public.categories FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own categories" ON public.categories FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- user_shortcuts
CREATE POLICY "Users read own shortcuts" ON public.user_shortcuts FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own shortcuts" ON public.user_shortcuts FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own shortcuts" ON public.user_shortcuts FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users delete own shortcuts" ON public.user_shortcuts FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Also add service_role policy for import-csv edge function (uses service role key)
CREATE POLICY "Service role full access incomes" ON public.incomes FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access expenses" ON public.expenses FOR ALL TO service_role USING (true) WITH CHECK (true);
