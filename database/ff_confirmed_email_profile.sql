-- Only confirmed email accounts get family data. No privilege or status changes.
create or replace function private.on_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email_confirmed_at is null or nullif(btrim(new.email),'') is null then
    return new;
  end if;
  insert into public.profiles(user_id) values(new.id) on conflict do nothing;
  insert into public.verifications(user_id) values(new.id) on conflict do nothing;
  insert into public.memberships(user_id) values(new.id) on conflict do nothing;
  return new;
end;
$$;
revoke all on function private.on_new_user() from public, anon, authenticated;
drop trigger if exists familienfunke_auth_user_created on auth.users;
create trigger familienfunke_auth_user_created
after insert or update of email_confirmed_at on auth.users
for each row when (new.email_confirmed_at is not null)
execute function private.on_new_user();
