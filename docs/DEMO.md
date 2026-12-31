# The demonstration

A copy of the app that can be shown to anybody: the house of Helena and Otávio, two people who do not exist. It is a project of its own, with nothing of a real house in it. Nothing here is ever done in the project that a real house uses.

1. **Supabase.** Create a new, empty project. From a clone of this repository, run `npx supabase db push --db-url "<the connection string of that project>"`, which runs every file of `supabase/migrations/` in order; look twice that the string is of the new project. Then, in the SQL Editor, run `supabase/seed.sql`, the countries.
2. **The two accounts.** In Authentication, Users, "Add user", with "Auto Confirm User": `helena@demo.invalid` and `otavio@demo.invalid`, each with a password that you choose and use nowhere else. In Authentication, Sign In / Providers, turn off new sign-ups.
3. **The house.** In the SQL Editor, run `supabase/demo.sql`, whole. It refuses, and changes nothing, when the project has any other account. Its days are counted from the day it is run: run it again, whenever the house looks old or somebody has changed it, and it is made anew. Files that somebody sent (photos, attachments) stay in Storage: empty the buckets there by hand.
4. **Vercel.** Create a second project from the same repository, with three variables, and deploy it:
   - `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, of the project of step 1;
   - `NEXT_PUBLIC_DEMO=1`, which writes under "Entrar" that everything there is invented.
5. **Look before you share it.** Open the address, sign in as Helena, and see that "Resumo" is of this month.

Leave `OPENAI_API_KEY`, `SUPABASE_SECRET_KEY` and `BRAIN_DOOR_SECRET` out. Without them the assistant answers "Na demonstração, a conversa fica desligada." and keeps no note of what it was told, "Buscar dados" of a place says that it could not search, "Anotar reunião" keeps the text without separating it, the search of records goes by words alone, and the WhatsApp door does not open. Whoever has a password can change the house for everybody else who is looking at it, until step 3 is run again.
