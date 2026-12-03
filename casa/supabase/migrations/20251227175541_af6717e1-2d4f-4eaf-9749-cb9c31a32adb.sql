-- Create budgets table for monthly category budgets
CREATE TABLE public.budgets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  category TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  month DATE NOT NULL, -- First day of the month
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(category, month)
);

-- Enable RLS
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Allow public read access on budgets" 
ON public.budgets FOR SELECT USING (true);

CREATE POLICY "Allow public insert on budgets" 
ON public.budgets FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow public update on budgets" 
ON public.budgets FOR UPDATE USING (true);

CREATE POLICY "Allow public delete on budgets" 
ON public.budgets FOR DELETE USING (true);

-- Update trigger for updated_at
CREATE TRIGGER update_budgets_updated_at
BEFORE UPDATE ON public.budgets
FOR EACH ROW
EXECUTE FUNCTION public.update_organization_updated_at();