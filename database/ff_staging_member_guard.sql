-- Staging only. No account IDs accepted or returned.
create or replace function private.ff_staging_member_eligible()
returns boolean language sql stable security definer set search_path = '' as $$
 select auth.uid() is not null
   and not exists(select 1 from private.admin_staff s where s.user_id=auth.uid() and s.is_active)
   and exists(select 1 from public.memberships m
      join public.verifications v using (user_id)
      join public.profiles p using (user_id)
      where m.user_id=auth.uid() and m.status='beta' and v.status='verified'
        and p.moderation_status='approved')
$$;
revoke all on function private.ff_staging_member_eligible() from public,anon,authenticated;
grant execute on function private.ff_staging_member_eligible() to authenticated;
create or replace function public.ff_staging_member_eligible()
returns boolean language sql stable security invoker set search_path = '' as $$
 select private.ff_staging_member_eligible()
$$;
revoke all on function public.ff_staging_member_eligible() from public,anon,authenticated;
grant execute on function public.ff_staging_member_eligible() to authenticated;
