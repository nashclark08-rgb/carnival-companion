-- Baton stage 1: clubs, admins, seasons, families, athletes, approvals, push.
-- Every table has row-level security. Writes that need several rows at once
-- go through security-definer functions that check the caller themselves.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.clubs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  name text not null check (length(name) between 2 and 120),
  -- Shown in the phone header, where the full name doesn't fit.
  short_name text check (short_name is null or length(short_name) <= 24),
  timezone text not null default 'Australia/Sydney',
  photo_policy text,
  -- Branding: the admin uploads a logo; colours drive the app theme.
  logo_url text,
  brand_primary text not null default '#111111' check (brand_primary ~ '^#[0-9a-fA-F]{6}$'),
  brand_accent text not null default '#EBC54D' check (brand_accent ~ '^#[0-9a-fA-F]{6}$'),
  -- Athletes this age or older (in the current calendar year) may be given
  -- their own login by a parent.
  athlete_login_min_age int not null default 12 check (athlete_login_min_age between 8 and 18),
  created_at timestamptz not null default now()
);

-- One row per account (parent, admin or athlete). Filled by a trigger on auth.users.
create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text check (display_name is null or length(display_name) <= 80),
  created_at timestamptz not null default now()
);

create type public.admin_role as enum ('owner', 'admin');

create table public.club_admins (
  club_id uuid not null references public.clubs (id) on delete cascade,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  role public.admin_role not null default 'admin',
  added_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (club_id, user_id)
);

-- An admin invites a co-admin by email; it is accepted on that person's next login.
create table public.admin_invites (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  email text not null check (email = lower(email) and email like '%@%'),
  role public.admin_role not null default 'admin',
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (club_id, email)
);

create table public.seasons (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  starts_on date not null,
  ends_on date not null,
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);
create index on public.seasons (club_id, starts_on);

create table public.families (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (id, club_id)
);
create index on public.families (club_id);

create table public.family_members (
  family_id uuid not null,
  club_id uuid not null,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (family_id, user_id),
  unique (club_id, user_id), -- one family per person per club
  foreign key (family_id, club_id) references public.families (id, club_id) on delete cascade
);

-- A parent invites their partner by email; accepted on the partner's next login.
create table public.family_invites (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families (id) on delete cascade,
  email text not null check (email = lower(email) and email like '%@%'),
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (family_id, email)
);

-- Children (athletes). Kept to what the club needs: no full date of birth,
-- no medical or contact details. family_id is null when an admin has entered
-- the athlete before the family has signed up.
create table public.athletes (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs (id) on delete cascade,
  family_id uuid,
  first_name text not null check (length(first_name) between 1 and 60),
  last_name text not null check (length(last_name) between 1 and 60),
  birth_year int not null check (birth_year between 1990 and 2030),
  gender text not null check (gender in ('F', 'M', 'X')),
  age_group text check (age_group is null or length(age_group) <= 20),
  registration_number text check (registration_number is null or length(registration_number) <= 30),
  usual_events text[] not null default '{}' check (cardinality(usual_events) <= 30),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (family_id, club_id) references public.families (id, club_id) on delete set null (family_id)
);
create index on public.athletes (club_id);
create index on public.athletes (family_id);

-- An athlete's own login. Only a parent (or admin) can create one, by invite.
create table public.athlete_accounts (
  athlete_id uuid primary key references public.athletes (id) on delete cascade,
  club_id uuid not null references public.clubs (id) on delete cascade,
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (club_id, user_id)
);

create table public.athlete_invites (
  athlete_id uuid primary key references public.athletes (id) on delete cascade,
  email text not null check (email = lower(email) and email like '%@%'),
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create type public.approval_status as enum ('pending', 'approved', 'rejected');

create table public.family_season_approvals (
  family_id uuid not null references public.families (id) on delete cascade,
  season_id uuid not null references public.seasons (id) on delete cascade,
  status public.approval_status not null default 'pending',
  requested_at timestamptz not null default now(),
  decided_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz,
  primary key (family_id, season_id)
);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
create index on public.push_subscriptions (user_id);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id, email)
  values (new.id, lower(coalesce(new.email, '')))
  on conflict (user_id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger athletes_touch before update on public.athletes
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Helper functions used by policies (security definer avoids RLS recursion)
-- ---------------------------------------------------------------------------

create function public.is_club_admin(p_club uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from club_admins where club_id = p_club and user_id = auth.uid()
  );
$$;

create function public.is_club_owner(p_club uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from club_admins
    where club_id = p_club and user_id = auth.uid() and role = 'owner'
  );
$$;

create function public.is_family_member(p_family uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from family_members where family_id = p_family and user_id = auth.uid()
  );
$$;

create function public.is_athlete_user(p_athlete uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from athlete_accounts where athlete_id = p_athlete and user_id = auth.uid()
  );
$$;

-- Is the caller a parent (family member) of this athlete?
create function public.is_parent_of(p_athlete uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from athletes a join family_members fm on fm.family_id = a.family_id
    where a.id = p_athlete and fm.user_id = auth.uid()
  );
$$;

create function public.is_club_member(p_club uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_club_admin(p_club)
    or exists (select 1 from family_members where club_id = p_club and user_id = auth.uid())
    or exists (select 1 from athlete_accounts where club_id = p_club and user_id = auth.uid());
$$;

-- Does the caller already have a role (admin, parent or athlete) in this club?
create function public.has_club_role(p_club uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_club_member(p_club);
$$;

-- The season covering today in the club's time zone; if seasons overlap,
-- the one that started last.
create function public.current_season_id(p_club uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select s.id
  from seasons s join clubs c on c.id = s.club_id
  where s.club_id = p_club
    and (now() at time zone c.timezone)::date between s.starts_on and s.ends_on
  order by s.starts_on desc
  limit 1;
$$;

create function public.is_approved_family(p_family uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from families f
    join family_season_approvals a
      on a.family_id = f.id and a.season_id = public.current_season_id(f.club_id)
    where f.id = p_family and a.status = 'approved'
  );
$$;

-- Can the caller see this user's profile? Yourself, people in your family,
-- and anyone in a club you administer.
create function public.can_see_profile(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_user = auth.uid()
    or exists (
      select 1 from family_members mine
      join family_members theirs on theirs.family_id = mine.family_id
      where mine.user_id = auth.uid() and theirs.user_id = p_user
    )
    or exists (
      select 1 from athlete_accounts aa
      where aa.user_id = p_user and public.is_parent_of(aa.athlete_id)
    )
    or exists (
      select 1 from club_admins ca
      where ca.user_id = auth.uid()
        and (
          exists (select 1 from family_members fm where fm.club_id = ca.club_id and fm.user_id = p_user)
          or exists (select 1 from club_admins ca2 where ca2.club_id = ca.club_id and ca2.user_id = p_user)
          or exists (select 1 from athlete_accounts aa where aa.club_id = ca.club_id and aa.user_id = p_user)
        )
    );
$$;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.clubs enable row level security;
alter table public.profiles enable row level security;
alter table public.club_admins enable row level security;
alter table public.admin_invites enable row level security;
alter table public.seasons enable row level security;
alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.family_invites enable row level security;
alter table public.athletes enable row level security;
alter table public.family_season_approvals enable row level security;
alter table public.athlete_accounts enable row level security;
alter table public.athlete_invites enable row level security;
alter table public.push_subscriptions enable row level security;

-- clubs: the name is shown on the login page, so any signed-in user may read.
create policy clubs_read on public.clubs for select to authenticated using (true);
create policy clubs_admin_update on public.clubs for update to authenticated
  using (public.is_club_admin(id)) with check (public.is_club_admin(id));

-- profiles
create policy profiles_read on public.profiles for select to authenticated
  using (public.can_see_profile(user_id));
create policy profiles_update_own on public.profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- club_admins: admins see the team; only the owner removes co-admins,
-- and the owner row itself can't be deleted here. Rows are added by accept_invites().
create policy club_admins_read on public.club_admins for select to authenticated
  using (public.is_club_admin(club_id));
create policy club_admins_owner_delete on public.club_admins for delete to authenticated
  using (public.is_club_owner(club_id) and role <> 'owner');

-- admin_invites: admins invite co-admins (never owners).
create policy admin_invites_read on public.admin_invites for select to authenticated
  using (public.is_club_admin(club_id));
create policy admin_invites_insert on public.admin_invites for insert to authenticated
  with check (public.is_club_admin(club_id) and role = 'admin' and invited_by = auth.uid());
create policy admin_invites_delete on public.admin_invites for delete to authenticated
  using (public.is_club_admin(club_id));

-- seasons
create policy seasons_read on public.seasons for select to authenticated
  using (public.is_club_member(club_id));
create policy seasons_admin_insert on public.seasons for insert to authenticated
  with check (public.is_club_admin(club_id));
create policy seasons_admin_update on public.seasons for update to authenticated
  using (public.is_club_admin(club_id)) with check (public.is_club_admin(club_id));
create policy seasons_admin_delete on public.seasons for delete to authenticated
  using (public.is_club_admin(club_id));

-- families: created through create_family().
create policy families_read on public.families for select to authenticated
  using (public.is_family_member(id) or public.is_club_admin(club_id));
create policy families_update on public.families for update to authenticated
  using (public.is_family_member(id) or public.is_club_admin(club_id))
  with check (public.is_family_member(id) or public.is_club_admin(club_id));
create policy families_admin_delete on public.families for delete to authenticated
  using (public.is_club_admin(club_id));

-- family_members: added through create_family() / accept_invites().
-- A parent may leave their family; an admin may remove anyone.
create policy family_members_read on public.family_members for select to authenticated
  using (public.is_family_member(family_id) or public.is_club_admin(club_id));
create policy family_members_delete on public.family_members for delete to authenticated
  using (user_id = auth.uid() or public.is_club_admin(club_id));

-- family_invites
create policy family_invites_read on public.family_invites for select to authenticated
  using (
    public.is_family_member(family_id)
    or exists (select 1 from families f where f.id = family_id and public.is_club_admin(f.club_id))
  );
create policy family_invites_insert on public.family_invites for insert to authenticated
  with check (public.is_family_member(family_id) and invited_by = auth.uid());
create policy family_invites_delete on public.family_invites for delete to authenticated
  using (public.is_family_member(family_id));

-- athletes: a family manages its own children; admins manage every athlete in
-- the club, including ones not yet linked to a family. A parent can't move a
-- child into another family or club.
create policy athletes_read on public.athletes for select to authenticated
  using (
    public.is_club_admin(club_id)
    or (family_id is not null and public.is_family_member(family_id))
    or public.is_athlete_user(id) -- an athlete sees their own record, read-only
  );
create policy athletes_insert on public.athletes for insert to authenticated
  with check (
    public.is_club_admin(club_id)
    or (family_id is not null and public.is_family_member(family_id))
  );
create policy athletes_update on public.athletes for update to authenticated
  using (
    public.is_club_admin(club_id)
    or (family_id is not null and public.is_family_member(family_id))
  )
  with check (
    public.is_club_admin(club_id)
    or (family_id is not null and public.is_family_member(family_id))
  );
create policy athletes_delete on public.athletes for delete to authenticated
  using (
    public.is_club_admin(club_id)
    or (family_id is not null and public.is_family_member(family_id))
  );

-- athlete logins: the athlete, their parents and admins can see them;
-- parents or admins can revoke one. Created only through accept_invites().
create policy athlete_accounts_read on public.athlete_accounts for select to authenticated
  using (user_id = auth.uid() or public.is_parent_of(athlete_id) or public.is_club_admin(club_id));
create policy athlete_accounts_delete on public.athlete_accounts for delete to authenticated
  using (public.is_parent_of(athlete_id) or public.is_club_admin(club_id));

-- athlete invites: created through invite_athlete(), which checks the age rule.
create policy athlete_invites_read on public.athlete_invites for select to authenticated
  using (
    public.is_parent_of(athlete_id)
    or exists (select 1 from athletes a where a.id = athlete_id and public.is_club_admin(a.club_id))
  );
create policy athlete_invites_delete on public.athlete_invites for delete to authenticated
  using (
    public.is_parent_of(athlete_id)
    or exists (select 1 from athletes a where a.id = athlete_id and public.is_club_admin(a.club_id))
  );

-- approvals: families read their own; only admins decide (decide_family()).
create policy approvals_read on public.family_season_approvals for select to authenticated
  using (
    public.is_family_member(family_id)
    or exists (
      select 1 from athletes a join athlete_accounts aa on aa.athlete_id = a.id
      where a.family_id = family_season_approvals.family_id and aa.user_id = auth.uid()
    )
    or exists (select 1 from families f where f.id = family_id and public.is_club_admin(f.club_id))
  );

-- push_subscriptions: your own devices only. Sending uses the service role.
create policy push_own on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Functions called by the app
-- ---------------------------------------------------------------------------

-- Ask for approval in the club's current season, if not already asked.
create function public.request_family_approval(p_family uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_club uuid;
  v_season uuid;
begin
  if not public.is_family_member(p_family) then
    raise exception 'not a member of this family' using errcode = '42501';
  end if;
  select club_id into v_club from families where id = p_family;
  v_season := public.current_season_id(v_club);
  if v_season is null then
    return; -- no season yet; asked again on a later login
  end if;
  insert into family_season_approvals (family_id, season_id)
  values (p_family, v_season)
  on conflict do nothing;
end $$;

-- Accept any admin or family invites for the caller's email, then make sure
-- the caller's families have asked for approval this season.
create function public.accept_invites() returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(coalesce(auth.email(), ''));
  r record;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  for r in delete from admin_invites where email = v_email returning club_id, role, invited_by loop
    insert into club_admins (club_id, user_id, role, added_by)
    values (r.club_id, v_uid, r.role, r.invited_by)
    on conflict (club_id, user_id) do nothing;
  end loop;

  for r in
    delete from family_invites fi using families f
    where fi.email = v_email and f.id = fi.family_id
    returning fi.family_id, f.club_id
  loop
    if not exists (select 1 from athlete_accounts where club_id = r.club_id and user_id = v_uid) then
      insert into family_members (family_id, club_id, user_id)
      values (r.family_id, r.club_id, v_uid)
      on conflict do nothing; -- already in a family in this club: invite is dropped
    end if;
  end loop;

  -- Athlete logins: skipped if this email already has a role in that club
  -- (a parent's own email can't double as their child's login).
  for r in
    select ai.athlete_id, a.club_id, ai.invited_by
    from athlete_invites ai join athletes a on a.id = ai.athlete_id
    where ai.email = v_email
  loop
    if not public.has_club_role(r.club_id) then
      insert into athlete_accounts (athlete_id, club_id, user_id, invited_by)
      values (r.athlete_id, r.club_id, v_uid, r.invited_by)
      on conflict do nothing;
      delete from athlete_invites where athlete_id = r.athlete_id;
    end if;
  end loop;

  for r in select family_id from family_members where user_id = v_uid loop
    perform public.request_family_approval(r.family_id);
  end loop;
end $$;

-- A parent sets up their family and children in one step.
-- p_children: [{"first_name","last_name","birth_year","gender"}, ...]
create function public.create_family(p_club uuid, p_name text, p_children jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_family uuid;
  c jsonb;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if exists (select 1 from family_members where club_id = p_club and user_id = v_uid) then
    raise exception 'you already belong to a family in this club';
  end if;
  if exists (select 1 from athlete_accounts where club_id = p_club and user_id = v_uid) then
    raise exception 'this is an athlete login; ask a parent to sign in instead';
  end if;
  if jsonb_typeof(p_children) <> 'array' or jsonb_array_length(p_children) > 10 then
    raise exception 'children must be a list of at most 10';
  end if;

  insert into families (club_id, name, created_by)
  values (p_club, trim(p_name), v_uid)
  returning id into v_family;

  insert into family_members (family_id, club_id, user_id)
  values (v_family, p_club, v_uid);

  for c in select * from jsonb_array_elements(p_children) loop
    insert into athletes (club_id, family_id, first_name, last_name, birth_year, gender, created_by)
    values (
      p_club, v_family,
      trim(c ->> 'first_name'), trim(c ->> 'last_name'),
      (c ->> 'birth_year')::int, c ->> 'gender', v_uid
    );
  end loop;

  perform public.request_family_approval(v_family);
  return v_family;
end $$;

-- Admin approves or rejects a family for the current season.
create function public.decide_family(p_family uuid, p_status public.approval_status)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_club uuid;
  v_season uuid;
begin
  select club_id into v_club from families where id = p_family;
  if v_club is null or not public.is_club_admin(v_club) then
    raise exception 'not an admin of this club' using errcode = '42501';
  end if;
  v_season := public.current_season_id(v_club);
  if v_season is null then
    raise exception 'create a season covering today first';
  end if;
  insert into family_season_approvals (family_id, season_id, status, decided_by, decided_at)
  values (p_family, v_season, p_status, auth.uid(), now())
  on conflict (family_id, season_id) do update
    set status = excluded.status, decided_by = excluded.decided_by, decided_at = excluded.decided_at;
end $$;

-- Admin links an athlete they entered to a family (or unlinks with null).
create function public.link_athlete(p_athlete uuid, p_family uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_club uuid;
begin
  select club_id into v_club from athletes where id = p_athlete;
  if v_club is null or not public.is_club_admin(v_club) then
    raise exception 'not an admin of this club' using errcode = '42501';
  end if;
  if p_family is not null and not exists (
    select 1 from families where id = p_family and club_id = v_club
  ) then
    raise exception 'family is not in this club';
  end if;
  update athletes set family_id = p_family where id = p_athlete;
end $$;

-- A parent (or admin) gives an athlete their own login, if old enough.
create function public.invite_athlete(p_athlete uuid, p_email text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_club uuid;
  v_birth int;
  v_min int;
  v_tz text;
begin
  select a.club_id, a.birth_year, c.athlete_login_min_age, c.timezone
    into v_club, v_birth, v_min, v_tz
  from athletes a join clubs c on c.id = a.club_id where a.id = p_athlete;
  if v_club is null or not (public.is_parent_of(p_athlete) or public.is_club_admin(v_club)) then
    raise exception 'not allowed for this athlete' using errcode = '42501';
  end if;
  if extract(year from now() at time zone v_tz)::int - v_birth < v_min then
    raise exception 'athletes need to be % or older this year to have their own login', v_min;
  end if;
  if exists (select 1 from athlete_accounts where athlete_id = p_athlete) then
    raise exception 'this athlete already has a login';
  end if;
  insert into athlete_invites (athlete_id, email, invited_by)
  values (p_athlete, lower(trim(p_email)), auth.uid())
  on conflict (athlete_id) do update
    set email = excluded.email, invited_by = excluded.invited_by, created_at = now();
end $$;

-- Everything the app needs to decide where to send the user, in one call.
-- role: admin | parent | athlete | null. An admin who is also a parent gets
-- role 'admin' with family details filled in.
create function public.my_state(p_club uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  with me as (
    select
      (select role from club_admins where club_id = p_club and user_id = auth.uid()) as admin_role,
      (select family_id from family_members where club_id = p_club and user_id = auth.uid()) as parent_family,
      (select athlete_id from athlete_accounts where club_id = p_club and user_id = auth.uid()) as athlete_id
  ), fam as (
    select me.*,
      coalesce(me.parent_family, (select family_id from athletes where id = me.athlete_id)) as family_id
    from me
  )
  select jsonb_build_object(
    'user_id', auth.uid(),
    'role', case
      when admin_role is not null then 'admin'
      when parent_family is not null then 'parent'
      when athlete_id is not null then 'athlete'
    end,
    'admin_role', admin_role,
    'family_id', family_id,
    'family_name', (select name from families where id = family_id),
    'athlete_id', athlete_id,
    'season_id', public.current_season_id(p_club),
    'approval', (
      select status from family_season_approvals
      where family_id = fam.family_id and season_id = public.current_season_id(p_club)
    )
  )
  from fam;
$$;

-- Functions are callable by signed-in users only.
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
