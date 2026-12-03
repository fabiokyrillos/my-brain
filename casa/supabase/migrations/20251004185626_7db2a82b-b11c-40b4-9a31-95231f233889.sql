-- Create organization table for household tasks/items
CREATE TABLE public.organization (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  frequency_days INTEGER NOT NULL,
  next_due_date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('completed', 'overdue', 'pending')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create organization_records table for task completion history
CREATE TABLE public.organization_records (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  organization_id UUID NOT NULL REFERENCES public.organization(id) ON DELETE CASCADE,
  completed_date DATE NOT NULL,
  completed_by TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.organization ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_records ENABLE ROW LEVEL SECURITY;

-- Create policies for public access (same pattern as expenses/incomes)
CREATE POLICY "Allow public read access on organization" 
ON public.organization 
FOR SELECT 
USING (true);

CREATE POLICY "Allow public insert on organization" 
ON public.organization 
FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Allow public update on organization" 
ON public.organization 
FOR UPDATE 
USING (true);

CREATE POLICY "Allow public delete on organization" 
ON public.organization 
FOR DELETE 
USING (true);

CREATE POLICY "Allow public read access on organization_records" 
ON public.organization_records 
FOR SELECT 
USING (true);

CREATE POLICY "Allow public insert on organization_records" 
ON public.organization_records 
FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Allow public update on organization_records" 
ON public.organization_records 
FOR UPDATE 
USING (true);

CREATE POLICY "Allow public delete on organization_records" 
ON public.organization_records 
FOR DELETE 
USING (true);

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_organization_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_organization_updated_at
BEFORE UPDATE ON public.organization
FOR EACH ROW
EXECUTE FUNCTION public.update_organization_updated_at();