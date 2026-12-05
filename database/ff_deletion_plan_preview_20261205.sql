-- FF-PRIV-002 / R05. Staging-only, read-only extension of deletion preflight.
-- No deletion capability, no confirmation token, no actual account suspension.
CREATE OR REPLACE FUNCTION public.ff_admin_deletion_plan_preview(p_request_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE actor uuid:=auth.uid(); sid uuid; target uuid;
BEGIN
 IF actor IS NULL OR coalesce(auth.jwt()->>'aal','')<>'aal2' OR NOT private.ff_admin_mfa_ok()
 OR NOT EXISTS(SELECT 1 FROM private.admin_staff s WHERE s.user_id=actor AND s.is_active AND s.role='owner')
 OR NOT EXISTS(SELECT 1 FROM private.ff_admin_mfa_required m WHERE m.user_id=actor)
 OR NOT EXISTS(SELECT 1 FROM auth.users u WHERE u.id=actor AND u.deleted_at IS NULL AND (u.banned_until IS NULL OR u.banned_until<=now()))
 THEN RAISE EXCEPTION 'Geschützte Betreiberberechtigung erforderlich' USING ERRCODE='42501'; END IF;
 IF coalesce(auth.jwt()->>'session_id','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
 THEN RAISE EXCEPTION 'Aktive Betreibersitzung erforderlich' USING ERRCODE='42501'; END IF;
 sid:=(auth.jwt()->>'session_id')::uuid;
 IF NOT EXISTS(SELECT 1 FROM auth.sessions s WHERE s.id=sid AND s.user_id=actor AND s.aal='aal2'
 AND (s.not_after IS NULL OR s.not_after>now()) AND s.oauth_client_id IS NULL)
 THEN RAISE EXCEPTION 'Aktive Betreibersitzung erforderlich' USING ERRCODE='42501'; END IF;
 SELECT r.user_id INTO target FROM public.ff_support_requests r JOIN auth.users u ON u.id=r.user_id AND u.deleted_at IS NULL
 WHERE r.id=p_request_id AND r.subject='Datenschutz: Kontolöschung' AND r.status IN ('open','reviewing');
 IF target IS NULL THEN RAISE EXCEPTION 'Offener Löschantrag nicht gefunden' USING ERRCODE='P0002'; END IF;

 RETURN jsonb_build_object('schema_version',1,'mode','plan_only','request_id',p_request_id,
 'execution_permitted',false,'generated_at',now(),
 'inventory',private.ff_account_deletion_inventory(target),
 'direct_fk_blockers',jsonb_build_object(
   'suspension_actor',(SELECT count(*) FROM private.familienfunke_account_suspension_log WHERE actor_user_id=target),
   'suspension_subject',(SELECT count(*) FROM private.familienfunke_account_suspension_log WHERE subject_user_id=target),
   'verification_reviewer',(SELECT count(*) FROM private.familienfunke_verification_audit WHERE reviewer_user_id=target),
   'verification_subject',(SELECT count(*) FROM private.familienfunke_verification_audit WHERE subject_user_id=target),
   'revocation_reviewer',(SELECT count(*) FROM private.familienfunke_verification_revocations WHERE reviewer_user_id=target),
   'revocation_subject',(SELECT count(*) FROM private.familienfunke_verification_revocations WHERE subject_user_id=target),
   'market_review_actor',(SELECT count(*) FROM private.ff_market_manual_decisions WHERE reviewed_by=target),
   'market_seller',(SELECT count(*) FROM public.ff_market_listings WHERE seller_id=target),
   'organization_owner',(SELECT count(*) FROM public.ff_organizations WHERE owner_id=target),
   'partner_event_creator',(SELECT count(*) FROM public.ff_partner_events WHERE creator_id=target)
 ),
 'third_party_effects',jsonb_build_object(
   'other_chat_messages',(SELECT count(*) FROM public.messages m JOIN public.contact_requests c ON c.id=m.contact_id WHERE (c.sender_id=target OR c.recipient_id=target) AND m.sender_id<>target),
   'other_event_requests',(SELECT count(*) FROM public.event_requests e JOIN public.events v ON v.id=e.event_id WHERE v.organizer_id=target AND e.requester_id<>target),
   'other_family_calendar_entries',(SELECT count(*) FROM public.ff_personal_calendar c JOIN public.events e ON e.id=c.family_event_id WHERE e.organizer_id=target AND c.user_id<>target),
   'other_partner_calendar_entries',(SELECT count(*) FROM public.ff_personal_calendar c JOIN public.ff_partner_events e ON e.id=c.partner_event_id LEFT JOIN public.ff_organizations o ON o.id=e.organization_id WHERE (e.creator_id=target OR o.owner_id=target) AND c.user_id<>target),
   'other_organization_listings',(SELECT count(*) FROM public.ff_market_listings l JOIN public.ff_organizations o ON o.id=l.organization_id WHERE o.owner_id=target AND l.seller_id<>target),
   'other_organization_events',(SELECT count(*) FROM public.ff_partner_events e JOIN public.ff_organizations o ON o.id=e.organization_id WHERE o.owner_id=target AND e.creator_id<>target),
   'other_market_favorites',(SELECT count(*) FROM public.ff_market_favorites f JOIN public.ff_market_listings l ON l.id=f.listing_id WHERE l.seller_id=target AND f.user_id<>target)
 ),
 'residual_candidates',jsonb_build_object(
   'storage_metadata',(SELECT count(*) FROM storage.objects WHERE bucket_id IN ('familienfunke-photos','ff-market-photos') AND (storage.foldername(name))[1]=target::text),
   'geocode_counters',(SELECT count(*) FROM private.ff_geocode_user WHERE user_id=target),
   'photo_audit_actor',(SELECT count(*) FROM private.admin_photo_decisions WHERE actor_user_id=target),
   'report_audit_actor',(SELECT count(*) FROM private.familienfunke_report_actions WHERE admin_user_id=target),
   'market_publication_cursor',(SELECT count(*) FROM private.ff_market_publications WHERE cursor_user=target),
   'market_price_cursor',(SELECT count(*) FROM private.ff_market_price_events WHERE cursor_user=target),
   'export_audit_references',(SELECT count(*) FROM private.ff_privacy_export_access a WHERE a.actor_user_id=target OR EXISTS(SELECT 1 FROM public.ff_support_requests r WHERE r.id=a.request_id AND r.user_id=target)),
   'auth_session_rows',(SELECT count(*) FROM auth.sessions WHERE user_id=target),
   'push_devices',(SELECT count(*) FROM private.ff_push_devices WHERE user_id=target)
 ),
 'unresolved',jsonb_build_array('identity_and_authorized_scope','retention_and_audit_policy','third_party_rights','physical_storage_and_external_services','local_data_and_backups','revocation_and_restore_acceptance'),
 'notice','Read-only selected counts; no deletion authorization; not a complete data inventory');
END $function$;
REVOKE ALL ON FUNCTION public.ff_admin_deletion_plan_preview(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.ff_admin_deletion_plan_preview(uuid) TO authenticated;
