
-- Add FK from shared_notes to profiles so PostgREST join works
ALTER TABLE public.shared_notes
ADD CONSTRAINT shared_notes_user_id_profiles_fkey
FOREIGN KEY (user_id) REFERENCES public.profiles(user_id);
