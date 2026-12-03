DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='tips') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.tips;
  END IF;
END $$;