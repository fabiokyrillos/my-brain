-- Create table for transaction attachments
CREATE TABLE public.transaction_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('income', 'expense')),
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  mime_type TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.transaction_attachments ENABLE ROW LEVEL SECURITY;

-- RLS policies for transaction_attachments (public access for now)
CREATE POLICY "Allow public read access on transaction_attachments"
ON public.transaction_attachments
FOR SELECT
USING (true);

CREATE POLICY "Allow public insert on transaction_attachments"
ON public.transaction_attachments
FOR INSERT
WITH CHECK (true);

CREATE POLICY "Allow public delete on transaction_attachments"
ON public.transaction_attachments
FOR DELETE
USING (true);

-- Create storage bucket for transaction attachments
INSERT INTO storage.buckets (id, name, public)
VALUES ('transaction-attachments', 'transaction-attachments', false);

-- Storage policies for transaction-attachments bucket
CREATE POLICY "Allow public uploads to transaction-attachments"
ON storage.objects
FOR INSERT
WITH CHECK (bucket_id = 'transaction-attachments');

CREATE POLICY "Allow public read from transaction-attachments"
ON storage.objects
FOR SELECT
USING (bucket_id = 'transaction-attachments');

CREATE POLICY "Allow public delete from transaction-attachments"
ON storage.objects
FOR DELETE
USING (bucket_id = 'transaction-attachments');