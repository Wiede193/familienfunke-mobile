CREATE OR REPLACE FUNCTION private.ff_account_deletion_inventory(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 SELECT jsonb_build_object(
 'account_exists',exists(select 1 from auth.users where id=p_user_id),
 'profile_photos',(select count(*) from public.profile_photos where owner_id=p_user_id),
 'market_listings',(select count(*) from public.ff_market_listings where seller_id=p_user_id),
 'market_photos',(select count(*) from public.ff_market_photos where seller_id=p_user_id),
 'storage_files',(select count(*) from storage.objects where bucket_id in ('familienfunke-photos','ff-market-photos') and (storage.foldername(name))[1]=p_user_id::text),
 'contacts',(select count(*) from public.contact_requests where sender_id=p_user_id or recipient_id=p_user_id),
 'own_messages',(select count(*) from public.messages where sender_id=p_user_id),
 'other_participants_messages',(select count(*) from public.messages m join public.contact_requests c on c.id=m.contact_id where (c.sender_id=p_user_id or c.recipient_id=p_user_id) and m.sender_id<>p_user_id),
 'events',(select count(*) from public.events where organizer_id=p_user_id),
 'organizations',(select count(*) from public.ff_organizations where owner_id=p_user_id),
 'partner_events',(select count(*) from public.ff_partner_events where creator_id=p_user_id),
 'calendar_entries',(select count(*) from public.ff_personal_calendar where user_id=p_user_id),
 'support_requests',(select count(*) from public.ff_support_requests where user_id=p_user_id),
 'reports',(select count(*) from public.reports where reporter_id=p_user_id),
 'audit_references',(
   (select count(*) from private.familienfunke_account_suspension_log where actor_user_id=p_user_id or subject_user_id=p_user_id)
   +(select count(*) from private.familienfunke_verification_audit where reviewer_user_id=p_user_id or subject_user_id=p_user_id)
   +(select count(*) from private.familienfunke_verification_revocations where reviewer_user_id=p_user_id or subject_user_id=p_user_id)
   +(select count(*) from private.ff_market_manual_decisions where reviewed_by=p_user_id)
   +(select count(*) from private.admin_photo_decisions where actor_user_id=p_user_id)),
 'admin_account',exists(select 1 from private.admin_staff where user_id=p_user_id),
 'mode','inventory_only'
 );
$function$;
REVOKE ALL ON FUNCTION private.ff_account_deletion_inventory(p_user_id uuid) FROM PUBLIC,anon,authenticated,service_role;


CREATE OR REPLACE FUNCTION public.ff_admin_deletion_preflight(p_request_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE target uuid;
BEGIN
 IF NOT private.ff_admin_mfa_ok() OR coalesce(auth.jwt()->>'aal','')<>'aal2'
 OR NOT EXISTS(SELECT 1 FROM private.admin_staff s WHERE s.user_id=auth.uid() AND s.is_active AND s.role='owner')
 OR NOT EXISTS(SELECT 1 FROM private.ff_admin_mfa_required m WHERE m.user_id=auth.uid())
 THEN RAISE EXCEPTION 'Geschützte Betreiberberechtigung erforderlich' USING ERRCODE='42501'; END IF;
 SELECT user_id INTO target FROM public.ff_support_requests WHERE id=p_request_id
 AND subject='Datenschutz: Kontolöschung' AND status IN ('open','reviewing');
 IF target IS NULL THEN RAISE EXCEPTION 'Offener Löschantrag nicht gefunden' USING ERRCODE='P0002'; END IF;
 RETURN private.ff_account_deletion_inventory(target);
END $function$;
REVOKE ALL ON FUNCTION public.ff_admin_deletion_preflight(p_request_id uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.ff_admin_deletion_preflight(p_request_id uuid) TO authenticated;