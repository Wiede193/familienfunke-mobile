begin;
do $$
declare uid uuid:=gen_random_uuid();
begin
 insert into auth.users(id,email,aud,role,created_at,updated_at)
 values(uid,uid::text||'@example.invalid','authenticated','authenticated',now(),now());
 update auth.users set email_confirmed_at=now() where id=uid;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'role','authenticated','aal','aal1')::text,true);
end; $$;
set local role authenticated;
select auth.uid() is not null as synthetic_account,
(select count(*) from public.profiles where user_id=auth.uid()) own_profile,
(select count(*) from public.verifications where user_id=auth.uid() and status='unverified') own_unverified,
(select count(*) from public.memberships where user_id=auth.uid() and status='beta') own_beta,
(select count(*) from public.ff_discover_page(p_limit=>40)) families,
(select count(*) from public.ff_contacts_page(p_limit=>40)) contacts,
(select count(*) from public.ff_organizations where owner_id=auth.uid()) own_orgs,
(select count(*) from public.profiles where user_id<>auth.uid()) other_profiles,
(select count(*) from public.profile_photos) other_photos;
rollback;
