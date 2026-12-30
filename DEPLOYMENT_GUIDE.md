# Deployment Guide (GitHub Pages + Optional Supabase)

## Architecture
- **Frontend:** Static React + Vite build hosted on GitHub Pages (`HashRouter`, relative `base: './'`).
- **Local Storage:** Dexie (IndexedDB) for immediate offline persistence.
- **Backend (Optional):** Supabase (Auth + PostgreSQL + RLS) for cross-device sync and Admin CMS.

## Local Development
```bash
cd D:\Learnings\TRE_English_Academy
npm install
npm run dev
```

## GitHub Pages Deployment (When Approved)
1. Create a **new** GitHub repository named `TRE-English-Academy`.
2. Go to **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. If using Supabase, add repository secrets:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
4. Push to `main`. `.github/workflows/deploy.yml` runs `typecheck`, `test`, `build`, and deploys `dist/`.
5. Ordinary content additions via the Admin CMS (**/#/admin**) do **not** require redeploying GitHub Pages once Supabase is connected.
