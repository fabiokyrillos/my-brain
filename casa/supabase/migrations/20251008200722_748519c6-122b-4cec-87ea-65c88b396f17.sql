-- Create recurring_costs table
CREATE TABLE recurring_costs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_name text NOT NULL,
  expense_category text NOT NULL,
  due_day integer NOT NULL CHECK (due_day >= 1 AND due_day <= 31),
  cost_type text NOT NULL CHECK (cost_type IN ('fixed', 'variable')),
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE recurring_costs ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Allow public insert on recurring_costs"
ON recurring_costs FOR INSERT
WITH CHECK (true);

CREATE POLICY "Allow public read access on recurring_costs"
ON recurring_costs FOR SELECT
USING (true);

CREATE POLICY "Allow public update on recurring_costs"
ON recurring_costs FOR UPDATE
USING (true);

CREATE POLICY "Allow public delete on recurring_costs"
ON recurring_costs FOR DELETE
USING (true);

-- Trigger for updated_at
CREATE TRIGGER update_recurring_costs_updated_at
BEFORE UPDATE ON recurring_costs
FOR EACH ROW
EXECUTE FUNCTION update_organization_updated_at();