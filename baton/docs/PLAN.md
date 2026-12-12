# Baton — plan

Meet-day app for Helensburgh Athletics Club. It replaces the parent WhatsApp group for
meet information: club admins and each meet's **meet manager** publish; families receive
information, chat in the meet's group chat and message the meet manager directly.
Baton gives admins a link to post in the existing WhatsApp group.

## Decisions so far

| Topic | Decision | Why |
|---|---|---|
| Relationship to Carnival Companion | Separate app in `baton/`. No shared code or data. | Different product, different privacy model. |
| Frontend | Next.js (App Router) + TypeScript + Tailwind, installable PWA | One codebase for iOS and Android; free hosting on Vercel. |
| Backend | Supabase: Postgres, row-level security (RLS), Auth, Storage | Relational data; access rules enforced in the database, not only in the UI. Sydney region. |
| Login | Email + 6-digit one-time code | No passwords; works inside the installed iPhone app (magic links open in Safari instead). |
| Push | Standard Web Push (VAPID keys, `web-push`) | Free, no Firebase. iOS needs 16.4+ and the app added to the home screen. |
| Program import | Claude API (PDF and photo input) → admin review → publish | Nothing is published without review. |
| Away-meet places | Google Places API (New), cached per town and category for 30 days | Good regional data; cache keeps cost near zero. |
| Scheduled jobs | Vercel Cron hitting one `/api/cron/tick` route every 5 minutes | Event reminders, dinner deadline reminder and auto-close, lift expiry. |

## Roles and access

- **Club admin** (the club owner, e.g. Nat) and **co-admins** they add. Admins see and
  manage everything in their club.
- **Meet manager**: allocated per meet by an admin (any admin or approved parent, one or
  more per meet). Runs that meet: announcements, running late, scratches inbox, check-in,
  volunteer jobs, chat moderation, and receives families' direct messages for that meet.
  No access to club-wide settings, other meets or the athlete register. Families see
  "Meet manager" in the app rather than a person's role title, with the name and photo.
- **Family**: one or more parent accounts plus one or more children. A family is approved
  once per season by an admin. Unapproved families see only a "waiting for approval" page.
- **Meet access** needs both: an approved family login AND the meet's join code. The code
  alone does nothing.
- **Athletes** can have their own login (optional). Only a parent or admin can set one up,
  by inviting the athlete's email, and only from the club's minimum age (default 12 this
  calendar year). Parents can revoke it at any time. An athlete login sees only that
  athlete's own data and can't edit their record. It shares the family's season approval.
- Parents cannot post to everyone. Everything parents send goes to admins (scratches,
  feedback) or to one other family (lift offers, swap requests).

- **Masquerade** ("view as"): an admin picks a family, or one athlete, and sees the parent
  or athlete screens exactly as they would, with a banner and an exit button. It runs on
  the admin's own login and is read-only: nothing can be changed or sent while viewing as
  someone else.

Every rule above is enforced by Postgres RLS policies (`supabase/migrations`), so a parent
using the API directly sees the same as in the app.

## Data model

All tables carry `club_id` (directly or through their meet), so more clubs can be added later.

```
clubs ─┬─ club_admins (user, role: owner | admin)
       ├─ seasons ── family_season_approvals (family, status)
       ├─ families ─┬─ family_members (user)
       │            └─ athletes (first/last name, birth year, gender, age group,
       │                 │       registration no., usual events; admins can enter
       │                 │       these before the family signs up, then link them)
       │                 └─ athlete_accounts / athlete_invites (athlete's own login)
       ├─ meet_templates (saved meet setup, JSON)
       └─ meets ─┬─ meet_families        (family joined with code)
                 ├─ meet_managers        (admin allocates per meet)
                 ├─ chat_threads ── chat_messages, chat_reads
                 ├─ program_events        (name, age group, gender, round/heat, time, location)
                 │    └─ program_entries  (athlete name, club, lane/bib → optional link to athletes)
                 ├─ follows               (family follows a public program athlete)
                 ├─ announcements         (push / banner / list)
                 ├─ schedule_shifts       ("running late +20 min")
                 ├─ scratches             (athlete out of event: needs replacement | do not replace)
                 ├─ volunteer_jobs (kind: shifts | task)
                 │    └─ volunteer_slots (time block or one-off; people needed)
                 │         └─ volunteer_signups ── volunteer_swaps
                 ├─ checkins
                 ├─ results               (per athlete; PB flag computed)
                 ├─ photos ── photo_tags  (each tagged child's family approves)
                 ├─ lift_requests ── lift_offers
                 ├─ travel_pins           (admin recommendations)
                 ├─ dinner + dinner_rsvps (adults, kids)
                 ├─ feedback
                 └─ archive_snapshots     (per child, sent when archived)

users ── push_subscriptions, notification_log (dedupes reminders)
place_cache (town + category → results, fetched_at)
```

Notes:
- **Feature toggles** live in `meets.features` (JSON), with a separate switch for
  parents and for athletes, e.g. `{"photos": {"parents": true, "athletes": false}}`.
  Always-on features (code, program, announcements, scratches) are not toggleable.
  Defaults for athletes: timetable, reminders, announcements and results on; photos,
  lifts, dinner RSVP, volunteering and check-in off. Scratches are sent by parents only.
- **Volunteer jobs** come in two kinds. *Shift jobs* (e.g. timekeeping) are split into
  blocks: admin gives start, end and block length (e.g. 1 hour) and people per block, and
  one slot is created per block. *One-off tasks* (e.g. set up / pull down gazebo) have a
  single slot with an optional time or a label such as "end of day". Parents sign up for
  slots, and swaps work per slot.
- **Running late**: the schedule offset is the sum of `schedule_shifts`; displayed times and
  reminders use `scheduled_at + offset`. The original program stays unchanged.
- **Follows** point at `program_entries`, i.e. public program data only. Followers get name,
  events, times and reminders. Nothing else about non-member children is stored or shown.
- **Photos** are stored in a private bucket. A photo is visible only when every tag is
  approved by that child's family, and only to approved families of the club, via
  short-lived signed URLs.
- **Results**: one numeric mark plus unit (seconds or metres). PB = best mark for that
  athlete and discipline, where lower is better for time and higher for distance.
- **Archive**: meet becomes read-only (RLS refuses writes when `status = 'archived'`) and
  can't be joined. Snapshots are written per child and families are notified. An admin
  can reinstate.

## Security and encryption

- **In transit**: everything over HTTPS/TLS (app on Vercel, database and storage on Supabase).
- **At rest**: Supabase encrypts the database, backups and file storage with AES-256.
  Database in the Sydney region, so the data stays in Australia.
- **Photos**: private storage bucket, never public URLs. Viewers get signed links that
  expire after a few minutes, issued only after the access rules pass.
- **Push notifications**: encrypted end to end per the Web Push standard; Apple and Google
  relay them but cannot read them. Push text is kept short and generic where it concerns a
  child (e.g. "New photo awaiting your approval", not names).
- **Not end-to-end encrypted**: club admins and the server must read the data (names,
  events, results) to run the app. This is standard for club software and matches what the
  club already holds in its registration systems.
- **Minimal data**: no dates of birth (birth year only), addresses, phone numbers, medical
  or payment details. The most sensitive items are children's names with photos, which is
  why photos need every tagged child's family to approve them.
- **Access**: enforced in the database (row-level security) and covered by automated tests,
  so a bug in a screen can't leak another family's data. The service key that bypasses
  these rules is used only server-side, for sending notifications and scheduled jobs.
- **Optional extra**: registration numbers could additionally be encrypted per column with
  Supabase Vault. They aren't sensitive enough to need it yet.

## Stages

Each stage ends deployable and usable.

1. **Foundation** (done): project scaffold, database schema + RLS, email-code login, club setup,
   family sign-up with children, season approval by admins, co-admins, admin athlete
   register (basic athletics details, link to family), athlete logins, masquerade,
   PWA install, push subscription.
2. **Meet core**: create meet (name, date, venue, home/away), templates, feature toggles,
   join code + share link, manual program entry, personal timetable, announcements
   (push/banner/list), scratches, running-late shift, 30-minute reminders.
3. **Program import and follows**: PDF/photo upload → Claude extraction → review/edit →
   publish; match entries to club children; parents add missing events; follow athletes.
4. **Meet-day logistics**: volunteer jobs + swaps, check-in board, team dinner RSVP with
   deadline reminder and auto-close.
5. **Results, photos, lifts**: results + automatic PBs, photo policy, upload, tagging and
   approval, lift requests and offers with confirmations and expiry.
6. **Away meets, feedback, archive**: travel guide with cached places and admin pins,
   structured feedback, archive with per-child snapshot notification, reinstate.
7. **Launch readiness**: privacy summary for the club committee, data retention and
   deletion, end-to-end tests, production deploy.

## Requested additions (12 Dec 2026)

Agreed with the owner; to be built in the stages noted.

1. **Chat** (stage 4). Two kinds, both switchable per meet by an admin:
   - **Meet group chat**: everyone with access to the meet (approved families, athletes
     with their own login if the athlete toggle allows, admins, meet managers).
   - **Direct messages to the meet manager(s)**: a family or athlete messages "Meet
     manager" privately; every meet manager of that meet and the club admins see the
     thread. No family-to-family private messages.
   - Unread messages show a **red dot / count on the home-screen app icon** (App Badging
     API: iPhone 16.4+ when installed to the home screen, Android Chrome), set when a
     push arrives and cleared when read.
   - Read vs unread is clear in the app: unread threads in bold with a dot, and a
     "new messages" divider. Per-person read markers (`chat_reads.last_read_at`).
   - Meet managers and admins can delete messages and mute a person. Chat becomes
     read-only when the meet is archived. Data: `meet_managers`, `chat_threads`
     (kind: group | direct, family_id for direct), `chat_messages`, `chat_reads`.
     Realtime via Supabase Realtime.
2. **Photo approval is a toggle** (stage 5). Admin setting "Tagged families must approve
   photos", **off by default**. Off: a parent uploads, tagging is optional, and approved
   club families see it straight away (like WhatsApp, but club-only). On: the original
   rule (hidden until every tagged child's family approves). Either way, a family can ask
   for a photo of their child to be taken down, and admins can remove any photo.
3. **Profiles with a photo** (stage 1b, next), for **parents and athletes**.
   - Parents: name, optional mobile number (shown only to admins, meet managers and
     families they arrange lifts or swaps with) and an optional profile photo.
   - Athletes: optional profile photo, added by a parent, or by the athlete if they have
     their own login (a parent can remove or replace it).
   - The thumbnail follows the person through the app: chat, timetables, volunteer lists,
     lift offers, admin lists. Initials on a club-colour circle when there's no photo.
   - Stored in a private bucket, cropped square and shrunk to 256 px on upload (no
     location or camera data kept), visible to approved club families only via
     short-lived links. Children's photos follow the club photo policy.

## Open questions (defaults used until answered)

1. **Child details**: store first name, last name, birth year and gender only (needed for
   age groups and matching program entries). No full date of birth. OK?
2. **Untagged photos**: a photo with no tagged children needs admin approval before it is
   visible. OK?
3. **Feedback**: shows the family name to admins, with an "anonymous" tick box. OK?
4. **Season**: one season at a time, admin-defined start and end dates; approvals reset
   when a new season starts. OK?
5. **Volunteer swaps**: a parent can offer their slot to a named family or to anyone;
   the swap completes when the other family accepts, with no admin approval. OK?
6. **Athlete logins**: minimum age 12 (in the current calendar year), changeable per club.
   Needs explicit sign-off from the club committee, since these are accounts for minors. OK?
7. **Time zone**: all meets in `Australia/Sydney` for now (per-meet field exists for later).
