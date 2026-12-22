# My Brain

A second brain for two people. The database (Supabase) is the product; this Next.js app and WhatsApp are thin doors to it.

The previous version of My Brain is on branch `legacy`; the old household app (Casa) is in the Git history, under `casa/`.

## Run

Requires Node 22+.

```sh
cp .env.example .env.local   # fill in the Supabase URL, publishable key and (optionally) the OpenAI key
npm install
npm run dev                  # http://localhost:3000
```

Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

Sign-up is closed: accounts are created in the Supabase dashboard.

See `CLAUDE.md` for the rules of the project and `DECISIONS.md` for its decisions.
