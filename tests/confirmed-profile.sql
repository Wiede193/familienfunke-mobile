-- Only in a disposable test database or a transaction ending in rollback.
do $$
declare uid uuid:=gen_random_uuid();
begin
 insert into auth.users(id,email,aud,role,created_at,updated_at)
 values(uid,uid::text||'@example.invalid','authenticated','authenticated',now(),now());
 if exists(select from public.profiles where user_id=uid)
 or exists(select from public.verifications where user_id=uid)
 or exists(select from public.memberships where user_id=uid)
 then raise exception 'early provisioning'; end if;
 update auth.users set email_confirmed_at=now() where id=uid;
 update auth.users set email_confirmed_at=now() where id=uid;
 if not exists(
 select from public.profiles p join public.memberships m using(user_id) join public.verifications v using(user_id)
 where user_id=uid and m.status='beta' and p.moderation_status='pending'
 and not p.is_discoverable and v.status='unverified')
 or private.is_active_adult(uid) then raise exception 'invalid defaults'; end if;
end;
$$;
