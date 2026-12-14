# Baton

Meet-day app for Helensburgh & Districts Little Athletics Club: an installable web app
(PWA) that replaces the parent WhatsApp group for meet information.

- Plan, data model and stages: [docs/PLAN.md](docs/PLAN.md)
- Colours, logo and tone: [docs/STYLE_GUIDE.md](docs/STYLE_GUIDE.md)

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (Postgres with row-level
security, Auth, Storage) · Web Push (VAPID) · hosted on Vercel.

## Status

**Stage 1 (foundation): done.**

- Sign in with a 6-digit email code (no passwords)
- Family sign-up with children; admin approval once per season
- Second parent/carer invite; athlete's own login (parent invites, minimum age per club)
- Admin: dashboard, families (approve/reject/revoke), athlete register with athletics
  details (age group, registration no., usual events) and linking to families, co-admins,
  seasons, club name, colours and logo upload
- **View as** (masquerade): admin sees Baton as any family or athlete, read-only
- Installable PWA with the club logo as app icon; push notification opt-in and test
- Phone-first: bottom tab bar, notch and home-indicator safe areas, install prompt
  (Android one-tap, iPhone Share → Add to Home Screen steps), 44px tap targets

Next: stage 2 (meets, program, timetable, announcements, scratches, running late).

## Local development

Needs Node 20+ and Docker Desktop (open and running). From the `baton` folder:

```bash
npm run setup     # first time: installs, starts the local database, writes .env.local, starts the app
npm run dev       # every time after that (with Docker open)
```

Sign in at http://localhost:3000 as `nat@example.com` (the seeded owner). Sign-in codes
arrive in the local test inbox at http://127.0.0.1:54324. Stop the database with
`npx supabase stop`.

## Tests

```bash
./scripts/test-db.sh        # access rules: 40 checks against a throwaway Postgres
node e2e/stage1.mjs         # full browser walk-through (needs supabase start + app on :3000)
node e2e/mobile.mjs         # every screen on iPhone SE / 15 Pro Max, Pixel 7, Galaxy S9+:
                            # no sideways scroll, nothing under the tab bar, 44px tap targets
```

## Going live

1. **Supabase**: create a project in the **Sydney** region. Run the files in
   `supabase/migrations/` in order in the SQL editor (or `npx supabase db push`).
2. **Owner**: edit `supabase/seed.sql`, replace `nat@example.com` with the team manager's
   real email, and run it. She becomes the owner on her first sign-in.
3. **Sign-in emails**: in Authentication → Emails, set the *Magic link* and *Confirm
   signup* templates to the contents of `supabase/templates/sign-in-code.html` (it shows
   the 6-digit code). Then set up **custom SMTP** (e.g. Resend or Postmark free tier):
   Supabase's built-in email only sends a few emails per hour and isn't meant for real use.
4. **Vercel**: import the repo, set the root directory to `baton`, and add the variables
   from `.env.example` (use the production Supabase URL/keys and new VAPID keys).
5. In Supabase Authentication → URL configuration, set the site URL to the Vercel URL.
6. Before launch: club committee sign-off on the privacy approach (see PLAN.md).
