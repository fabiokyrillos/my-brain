# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Start dev server on port 8080
npm run build        # Production build
npm run build:dev    # Development mode build
npm run lint         # Run ESLint (229 pre-existing `no-explicit-any` errors; add none)
npm test             # Vitest (few tests; most screens have none)
npm run preview      # Preview production build locally
```

Most of the app has no automated tests: verify a screen by running it.

## Where this application is going

Casa is being rebuilt inside My Brain (the application at the repository root), domain by domain, and will be switched off at the end. The plan is `docs/initiatives/unification/UNIFICATION_PLAN.md`; read it and the root `CLAUDE.md` first. Until a domain is rebuilt there, its screens here stay in use, so fix what is broken but do not start new features in this application.

## Database

The schema `casa` is described in `supabase/casa/schema/` (baseline, grants, fingerprint; read its `README.md`). It is not part of My Brain's migration chain and is applied to the hosted project by hand, by the owner's decision each time. `src/integrations/supabase/types.ts` is generated and may lag. The anonymous role holds no table privilege (ADR-205): everything is behind a session.

## Architecture Overview

**Casa Amor Fluxo** is a household management web app covering finances, travel planning, and experience tracking. Built with React 18 + TypeScript + Vite, backed by Supabase (PostgreSQL + Auth + Storage).

### Key Stack

- **UI:** shadcn-ui (Radix UI primitives) + Tailwind CSS with HSL-based design tokens in `index.css`
- **Routing:** React Router v6 with protected routes and section-based nested layouts
- **Server State:** TanStack React Query v5 — all Supabase queries go through custom hooks in `src/hooks/`
- **Forms:** React Hook Form + Zod validation
- **Charts:** Recharts; **Maps:** React Leaflet + React Simple Maps
- **Animations:** Framer Motion
- **PWA:** vite-plugin-pwa with Workbox caching

### App Sections & Routing

Four main sections, each with a `SectionLayout` sidebar wrapper:

| Prefix | Section |
|---|---|
| `/casa/*` | House management (shopping lists, meal plans, organization, dates) |
| `/financeiro/*` | Finances (expenses, incomes, budgets, recurring costs, CSV import) |
| `/viagens/*` | Travel (destinations, tips, map, achievements, shopping) |
| `/experiencias/*` | Experience tracking (places, visits, map, achievements) |

Auth lives at `/auth`; `ProtectedRoute` checks Supabase session on every protected route.

### Data Layer Pattern

All data fetching is encapsulated in custom hooks (`src/hooks/`) using React Query. The typical pattern:

```typescript
export function useShoppingLists() {
  const listsQuery = useQuery({
    queryKey: ["shopping-lists"],
    queryFn: async () => { /* Supabase query */ }
  });
  // mutations for create/update/delete also returned here
}
```

Supabase client: `src/integrations/supabase/client.ts`  
Auto-generated TypeScript types: `src/integrations/supabase/types.ts`

**Multi-user model:** Data is scoped to `households`. Users belong to households; RLS policies enforce isolation.

### Shared State

- **`DateFilterContext`** (`src/contexts/`) — shared date range filter for financial pages, persisted to localStorage
- No global state manager (no Redux/Zustand) — React Query cache + Context + local `useState` is the full picture

### Served under `/casa/`

The app lives at `/casa/` on every origin (`base` in `vite.config.ts`, router `basename`, PWA scope). The build lands in `dist/casa`; Netlify publishes `dist`. My Brain's domain reaches it through a rewrite. Never write a root-absolute path (`"/maps/x.svg"`, `href="/"`): use `import.meta.env.BASE_URL` or a router link. The one exception is the way back to My Brain (`src/lib/brainLink.ts`), which leaves this application on purpose and is offered only on My Brain's host.

The session lives in cookies via `@supabase/ssr` (`src/integrations/supabase/client.ts`), the same format My Brain's server uses, so both apps share one sign-in under My Brain's domain.

### Path Alias

`@/` maps to `src/` — use this for all internal imports.

### Code Splitting

`vite.config.ts` manually splits vendor chunks: `vendor`, `charts` (recharts), `ui` (radix), `maps` (leaflet/react-simple-maps). Keep heavy dependencies within these groups.
