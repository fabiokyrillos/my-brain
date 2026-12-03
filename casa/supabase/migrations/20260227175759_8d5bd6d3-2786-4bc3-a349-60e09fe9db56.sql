
-- Drop existing public storage policies
DROP POLICY IF EXISTS "Allow public uploads to transaction-attachments" ON storage.objects;
DROP POLICY IF EXISTS "Allow public read from transaction-attachments" ON storage.objects;
DROP POLICY IF EXISTS "Allow public delete from transaction-attachments" ON storage.objects;

-- Create user-scoped storage policies
CREATE POLICY "Users can upload own attachments"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'transaction-attachments' 
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Users can read own attachments"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'transaction-attachments'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Users can delete own attachments"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'transaction-attachments'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
