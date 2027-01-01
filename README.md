# Redemption · 2027 Personal Life Tracker

Minimal, iOS-first **2027 Personal Life Tracker PWA** with warm **Espresso**, **Twilight Slate**, **Obsidian**, and **Warm Paper** themes — built to host free on **Cloudflare Pages** with optional free **Supabase** cross-device cloud sync.

## Features
- **Life Overview:** Day-of-365 progress, Work vs Personal summary, animated completion graph + 12-week density heatmap, combined Money Flow (`Received` / `Spent` / `Net` / `To get back`), upcoming deadlines, and **2027 Year-End Report** (`.md` + `.json` export).
- **Work Space:** Daily tasks & priorities, weekly fixed slots, projects & deadlines, goals & milestones, habits with animated streak boost ring, Work Money (`Received` / `Spent` / `Lent`), skills & wins, and weekly/monthly/yearly reviews.
- **Personal Space:** Fitness (`Gym`, `Running`, etc.), body/sleep/nutrition check-ins, Personal Money (`Received` / `Spent` / `Saved` / `Lent`), creative & learning tags (`Editing`, `Cinematography`, `Guitar`, `Cybersecurity`, `Reading`, `Writing`), 1-tap habit starters, and reviews.
- **Weekly Fixed Slots & Google Calendar:** Recurring time blocks with overlap detection, `Plan Tomorrow` single-day overrides, instant GCal links, `.ics` export, and optional client-side Google Calendar two-way sync.

## Local Development
```bash
npm install
npm run dev
```

## Production Build
```bash
npm run build
npm run preview
```

## Free Hosting on Cloudflare Pages (with Your Domain)
1. Push this repo to GitHub.
2. Go to **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
3. Build settings:
   - Framework preset: `Vite`
   - Build command: `npm run build`
   - Build output directory: `dist`
4. Optional environment variables (for Supabase sync):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Attach your custom domain under **Custom Domains**.

## Free Cross-Device Sync with Supabase
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run [supabase/schema.sql](./supabase/schema.sql) (creates `public.redemption_state` with strict Row Level Security so only you can access your data).
3. Copy your **Project URL** and **anon public key** from **Settings → API**.
4. Either add them as Cloudflare Pages env vars (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) or paste them inside **App → Settings → Cloud Sync · Supabase → Project Keys**.
5. Create an account or sign in — changes auto-sync in the background between iPhone and desktop.

## Install on iPhone
Open your deployed domain in **Safari** → tap **Share** → **Add to Home Screen**.
