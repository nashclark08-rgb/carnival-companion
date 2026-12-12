-- Club setup. Run once on a new Supabase project (SQL editor), after the
-- migrations. Replace the email with the team manager's real address before
-- running; she becomes the club owner the first time she signs in with it.
insert into public.clubs (slug, name, short_name)
values ('helensburgh', 'Helensburgh & Districts Little Athletics Club', 'Helensburgh LAC')
on conflict (slug) do nothing;

insert into public.admin_invites (club_id, email, role)
select id, 'nat@example.com', 'owner' from public.clubs where slug = 'helensburgh'
on conflict (club_id, email) do nothing;
