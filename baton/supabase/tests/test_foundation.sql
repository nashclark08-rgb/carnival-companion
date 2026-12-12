-- Access-rule tests for the stage 1 schema. Run by scripts/test-db.sh.
-- Users: Nat (owner), Cody (co-admin), Pat + Sam (Clark family),
-- Bea (Smith family), Olly (signed in, belongs to nothing).

create schema test;
grant usage on schema test to authenticated, anon;
create function test.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FAIL: %', msg; end if;
  raise notice 'ok - %', msg;
end $$;
grant execute on function test.ok(boolean, text) to authenticated, anon;

-- Act as a signed-in user (role + JWT claims) or go back to superuser.
create function test.login(p_email text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', (select id::text from auth.users where email = p_email), false);
  perform set_config('request.jwt.claim.email', p_email, false);
end $$;

-- Fixtures (as superuser).
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001', 'nat@example.com'),
  ('00000000-0000-0000-0000-000000000002', 'cody@example.com'),
  ('00000000-0000-0000-0000-000000000003', 'pat@example.com'),
  ('00000000-0000-0000-0000-000000000004', 'sam@example.com'),
  ('00000000-0000-0000-0000-000000000005', 'bea@example.com'),
  ('00000000-0000-0000-0000-000000000006', 'olly@example.com');
insert into clubs (id, slug, name) values
  ('c0000000-0000-0000-0000-000000000001', 'helensburgh', 'Helensburgh Athletics Club'),
  ('c0000000-0000-0000-0000-000000000002', 'other', 'Other Club');
insert into admin_invites (club_id, email, role) values
  ('c0000000-0000-0000-0000-000000000001', 'nat@example.com', 'owner');

select test.ok((select count(*) = 6 from profiles), 'profiles created for new users');

-- Nat signs in and becomes owner.
select test.login('nat@example.com');
set role authenticated;
select accept_invites();
select test.ok((my_state('c0000000-0000-0000-0000-000000000001') ->> 'admin_role') = 'owner', 'Nat is owner after first login');
insert into seasons (club_id, name, starts_on, ends_on)
values ('c0000000-0000-0000-0000-000000000001', '2026/27', current_date - 30, current_date + 150);
insert into admin_invites (club_id, email, invited_by)
values ('c0000000-0000-0000-0000-000000000001', 'cody@example.com', '00000000-0000-0000-0000-000000000001');
do $$ begin
  insert into admin_invites (club_id, email, role, invited_by)
  values ('c0000000-0000-0000-0000-000000000001', 'x@example.com', 'owner', auth.uid());
  raise exception 'FAIL: admin could invite an owner';
exception when insufficient_privilege then perform test.ok(true, 'cannot invite a second owner');
end $$;
-- Nat enters an athlete before the family has signed up.
insert into athletes (id, club_id, first_name, last_name, birth_year, gender, age_group, registration_number, usual_events)
values ('a0000000-0000-0000-0000-000000000009', 'c0000000-0000-0000-0000-000000000001',
        'Mia', 'Clark', 2014, 'F', 'U13', 'NSW12345', '{100m,"Long jump"}');
reset role;

-- Cody accepts and is an admin, not owner.
select test.login('cody@example.com');
set role authenticated;
select accept_invites();
select test.ok((my_state('c0000000-0000-0000-0000-000000000001') ->> 'admin_role') = 'admin', 'Cody is co-admin');
delete from club_admins where user_id = '00000000-0000-0000-0000-000000000001';
reset role;
select test.ok(exists (select 1 from club_admins where user_id = '00000000-0000-0000-0000-000000000001'),
  'co-admin cannot remove the owner');
set role authenticated;
reset role;

-- Pat creates the Clark family with two children and invites Sam.
select test.login('pat@example.com');
set role authenticated;
select test.ok((select count(*) = 0 from athletes), 'new user sees no athletes');
select test.ok((select count(*) = 0 from club_admins), 'parent cannot read admin list');
select create_family('c0000000-0000-0000-0000-000000000001', 'Clark family',
  '[{"first_name":"Tom","last_name":"Clark","birth_year":2016,"gender":"M"},
    {"first_name":"Ava","last_name":"Clark","birth_year":2018,"gender":"F"}]');
select test.ok((my_state('c0000000-0000-0000-0000-000000000001') ->> 'approval') = 'pending', 'Clark family is pending');
select test.ok((select count(*) = 2 from athletes), 'Pat sees own two children only (not admin-entered Mia)');
insert into family_invites (family_id, email, invited_by)
select family_id, 'sam@example.com', auth.uid() from family_members where user_id = auth.uid();
do $$ begin
  perform create_family('c0000000-0000-0000-0000-000000000001', 'Second', '[]');
  raise exception 'FAIL: created a second family';
exception when others then
  if sqlerrm like 'FAIL:%' then raise; end if;
  perform test.ok(true, 'cannot create a second family in the same club');
end $$;
do $$ begin
  perform decide_family((select family_id from family_members where user_id = auth.uid()), 'approved');
  raise exception 'FAIL: parent approved themselves';
exception when insufficient_privilege then perform test.ok(true, 'parent cannot approve own family');
end $$;
do $$ begin
  insert into family_season_approvals (family_id, season_id, status)
  select family_id, current_season_id(club_id), 'approved' from family_members where user_id = auth.uid();
  raise exception 'FAIL: parent inserted approval row';
exception when insufficient_privilege then perform test.ok(true, 'parent cannot write approval rows');
end $$;
reset role;

-- Sam accepts the family invite.
select test.login('sam@example.com');
set role authenticated;
select accept_invites();
select test.ok((my_state('c0000000-0000-0000-0000-000000000001') ->> 'family_name') = 'Clark family', 'Sam joined Clark family');
select test.ok((select count(*) = 2 from profiles), 'Sam sees own and Pat''s profile');
reset role;

-- Bea creates the Smith family; she must not see the Clarks.
select test.login('bea@example.com');
set role authenticated;
select create_family('c0000000-0000-0000-0000-000000000001', 'Smith family',
  '[{"first_name":"Leo","last_name":"Smith","birth_year":2015,"gender":"M"}]');
select test.ok((select count(*) = 1 from athletes), 'Bea sees only Leo');
select test.ok((select count(*) = 1 from families), 'Bea sees only her family');
select test.ok((select count(*) = 1 from profiles), 'Bea sees only her own profile');
update athletes set first_name = 'Hacked' where last_name = 'Clark';
do $$ begin
  update athletes set family_id = (select id from families where name = 'Smith family') where first_name = 'Leo';
  insert into athletes (club_id, family_id, first_name, last_name, birth_year, gender)
  values ('c0000000-0000-0000-0000-000000000001', null, 'Ghost', 'Kid', 2015, 'M');
  raise exception 'FAIL: parent created an unlinked athlete';
exception when insufficient_privilege then perform test.ok(true, 'parent cannot create an athlete outside their family');
end $$;
reset role;
select test.ok(not exists (select 1 from athletes where first_name = 'Hacked'), 'Bea could not edit Clark children');

-- Olly: signed in, no family, no admin.
select test.login('olly@example.com');
set role authenticated;
select test.ok((select count(*) = 0 from athletes) and (select count(*) = 0 from families)
  and (select count(*) = 0 from seasons) and (select count(*) = 0 from family_season_approvals),
  'outsider sees nothing');
reset role;

-- Anonymous: nothing at all.
select set_config('request.jwt.claim.sub', '', false);
set role anon;
select test.ok((select count(*) = 0 from athletes) and (select count(*) = 0 from clubs), 'anon sees nothing');
do $$ begin
  perform my_state('c0000000-0000-0000-0000-000000000001');
  raise exception 'FAIL: anon called my_state';
exception when insufficient_privilege then perform test.ok(true, 'anon cannot call functions');
end $$;
reset role;

-- Nat approves Clarks, links Mia to them, and sees everyone.
select test.login('nat@example.com');
set role authenticated;
select decide_family((select id from families where name = 'Clark family'), 'approved');
select link_athlete('a0000000-0000-0000-0000-000000000009', (select id from families where name = 'Clark family'));
select test.ok((select count(*) = 4 from athletes), 'admin sees all four athletes');
select test.ok((select count(*) = 5 from profiles), 'admin sees club profiles but not Olly (not in the club)');
reset role;

select test.login('pat@example.com');
set role authenticated;
select test.ok((my_state('c0000000-0000-0000-0000-000000000001') ->> 'approval') = 'approved', 'Clark family approved');
select test.ok((select count(*) = 3 from athletes), 'Pat now sees Mia too, with her athletics details');
select test.ok((select registration_number from athletes where first_name = 'Mia') = 'NSW12345', 'registration number visible to family');
reset role;

-- Admin of one club has no reach into another.
insert into families (id, club_id, name) values ('f0000000-0000-0000-0000-000000000099', 'c0000000-0000-0000-0000-000000000002', 'Other family');
select test.login('nat@example.com');
set role authenticated;
select test.ok(not exists (select 1 from families where club_id = 'c0000000-0000-0000-0000-000000000002'), 'admin cannot see another club''s families');
do $$ begin
  perform decide_family('f0000000-0000-0000-0000-000000000099', 'approved');
  raise exception 'FAIL: approved another club''s family';
exception when insufficient_privilege then perform test.ok(true, 'admin cannot approve another club''s family');
end $$;
reset role;

-- Athlete logins.
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000007', 'mia@example.com');
select test.login('pat@example.com');
set role authenticated;
do $$ begin
  perform invite_athlete((select id from athletes where first_name = 'Tom'), 'tom@example.com');
  raise exception 'FAIL: invited a 10-year-old';
exception when others then
  if sqlerrm like 'FAIL:%' then raise; end if;
  perform test.ok(sqlerrm like '%12 or older%', 'cannot give a login to an athlete under the club minimum age');
end $$;
select invite_athlete('a0000000-0000-0000-0000-000000000009', 'Mia@Example.com');
do $$ begin
  insert into athlete_invites (athlete_id, email, invited_by)
  values ((select id from athletes where first_name = 'Ava'), 'ava@example.com', auth.uid());
  raise exception 'FAIL: inserted invite directly';
exception when insufficient_privilege then perform test.ok(true, 'athlete invites only through invite_athlete()');
end $$;
reset role;

select test.login('bea@example.com');
set role authenticated;
do $$ begin
  perform invite_athlete('a0000000-0000-0000-0000-000000000009', 'bea2@example.com');
  raise exception 'FAIL: Bea invited a Clark child';
exception when insufficient_privilege then perform test.ok(true, 'other parents cannot invite someone else''s child');
end $$;
reset role;

select test.login('mia@example.com');
set role authenticated;
select accept_invites();
select test.ok((my_state('c0000000-0000-0000-0000-000000000001') ->> 'role') = 'athlete', 'Mia signs in as athlete');
select test.ok((my_state('c0000000-0000-0000-0000-000000000001') ->> 'approval') = 'approved', 'Mia inherits her family''s approval');
select test.ok((select count(*) = 1 from athletes), 'Mia sees only her own athlete record');
select test.ok((select count(*) = 0 from families) and (select count(*) = 0 from family_members),
  'Mia cannot see family or parent membership rows');
update athletes set registration_number = 'CHANGED' where id = 'a0000000-0000-0000-0000-000000000009';
do $$ begin
  perform create_family('c0000000-0000-0000-0000-000000000001', 'Mia family', '[]');
  raise exception 'FAIL: athlete created a family';
exception when others then
  if sqlerrm like 'FAIL:%' then raise; end if;
  perform test.ok(true, 'athlete login cannot create a family');
end $$;
reset role;
select test.ok((select registration_number from athletes where first_name = 'Mia') = 'NSW12345', 'athlete cannot edit own record');

select test.login('sam@example.com');
set role authenticated;
select test.ok((select count(*) = 1 from athlete_accounts), 'parent sees child''s login');
delete from athlete_accounts where athlete_id = 'a0000000-0000-0000-0000-000000000009';
reset role;
select test.ok(not exists (select 1 from athlete_accounts), 'parent can revoke child''s login');
