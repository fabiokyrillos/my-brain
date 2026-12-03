-- Create categories table
CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create incomes table
CREATE TABLE public.incomes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date DATE NOT NULL,
  account TEXT NOT NULL,
  provider TEXT,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create expenses table
CREATE TABLE public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date DATE NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  origin TEXT NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('Despesa', 'Aporte')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

-- Create policies to allow public access for now (we'll add auth later)
CREATE POLICY "Allow public read access on categories"
  ON public.categories FOR SELECT
  USING (true);

CREATE POLICY "Allow public insert on categories"
  ON public.categories FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Allow public read access on incomes"
  ON public.incomes FOR SELECT
  USING (true);

CREATE POLICY "Allow public insert on incomes"
  ON public.incomes FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Allow public update on incomes"
  ON public.incomes FOR UPDATE
  USING (true);

CREATE POLICY "Allow public delete on incomes"
  ON public.incomes FOR DELETE
  USING (true);

CREATE POLICY "Allow public read access on expenses"
  ON public.expenses FOR SELECT
  USING (true);

CREATE POLICY "Allow public insert on expenses"
  ON public.expenses FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Allow public update on expenses"
  ON public.expenses FOR UPDATE
  USING (true);

CREATE POLICY "Allow public delete on expenses"
  ON public.expenses FOR DELETE
  USING (true);

-- Create indexes for better performance
CREATE INDEX idx_incomes_date ON public.incomes(date DESC);
CREATE INDEX idx_incomes_category ON public.incomes(category);
CREATE INDEX idx_expenses_date ON public.expenses(date DESC);
CREATE INDEX idx_expenses_category ON public.expenses(category);