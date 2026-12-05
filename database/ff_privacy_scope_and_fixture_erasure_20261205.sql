-- Staging-only: extend operator draft, not the user delivery pilot.
ALTER TABLE private.ff_privacy_export_access DROP CONSTRAINT ff_privacy_export_access_section_check;
ALTER TABLE private.ff_privacy_export_access ADD CONSTRAINT ff_privacy_export_access_section_check CHECK(section IN ('account','calendar','listings','searches','requests','profile_photos','sent_messages','notifications'));
CREATE OR REPLACE FUNCTION public.ff_admin_privacy_export_page(p_request_id uuid, p_section text, p_after_id uuid DEFAULT NULL::uuid, p_limit integer DEFAULT 50)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
 actor uuid := auth.uid();
 sid uuid;
 target uuid;
 result_rows jsonb;
 more boolean;
 next_id uuid;
BEGIN
 -- A signed JWT alone is not enough: check current staff, MFA enrolment,
 -- verified factor and the exact still-existing AAL2 session.
 IF actor IS NULL OR coalesce(auth.jwt()->>'aal','') <> 'aal2'
 OR NOT private.ff_admin_mfa_ok()
 OR NOT EXISTS (SELECT 1 FROM private.admin_staff s WHERE s.user_id=actor AND s.is_active AND s.role='owner')
 OR NOT EXISTS (SELECT 1 FROM private.ff_admin_mfa_required m WHERE m.user_id=actor)
 OR NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id=actor AND u.deleted_at IS NULL AND (u.banned_until IS NULL OR u.banned_until<=now()))
 THEN RAISE EXCEPTION 'Geschützte Betreiberberechtigung erforderlich' USING ERRCODE='42501'; END IF;
 IF coalesce(auth.jwt()->>'session_id','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
 THEN RAISE EXCEPTION 'Aktive Betreibersitzung erforderlich' USING ERRCODE='42501'; END IF;
 sid := (auth.jwt()->>'session_id')::uuid;
 IF NOT EXISTS (SELECT 1 FROM auth.sessions s WHERE s.id=sid AND s.user_id=actor AND s.aal='aal2'
 AND (s.not_after IS NULL OR s.not_after>now()) AND s.oauth_client_id IS NULL)
 THEN RAISE EXCEPTION 'Aktive Betreibersitzung erforderlich' USING ERRCODE='42501'; END IF;
 IF p_section IS NULL OR p_section NOT IN ('account','calendar','listings','searches','requests','profile_photos','sent_messages','notifications')
 OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 50 OR (p_section='account' AND p_after_id IS NOT NULL)
 THEN RAISE EXCEPTION 'Ungültige Exportseite' USING ERRCODE='22023'; END IF;
 -- No caller-supplied target user ID; derive it solely from the open request.
 SELECT r.user_id INTO target FROM public.ff_support_requests r
 JOIN auth.users u ON u.id=r.user_id AND u.deleted_at IS NULL
 WHERE r.id=p_request_id AND r.subject IN ('Datenschutz: Auskunft','Datenschutz: Datenexport')
 AND r.status IN ('open','reviewing');
 IF target IS NULL THEN RAISE EXCEPTION 'Offener Auskunfts- oder Exportantrag nicht gefunden' USING ERRCODE='P0002'; END IF;

 -- Explicit field allowlists. No SELECT *, raw Auth metadata, hashes,
 -- third-party message bodies, shared identifiers, precise locations or credentials.
 WITH candidates AS (
 SELECT u.id AS row_id, jsonb_build_object(
   'user_id',u.id,'email',u.email,'email_confirmed_at',u.email_confirmed_at,'created_at',u.created_at,
   'profile',(SELECT jsonb_build_object('display_name',p.display_name,'region_label',p.region_label,'about',p.about,
     'interests',p.interests,'is_discoverable',p.is_discoverable,'moderation_status',p.moderation_status,'created_at',p.created_at,'updated_at',p.updated_at)
     FROM public.profiles p WHERE p.user_id=target),
   'verification',(SELECT jsonb_build_object('status',v.status,'reviewed_at',v.reviewed_at) FROM public.verifications v WHERE v.user_id=target),
   'membership',(SELECT jsonb_build_object('status',m.status,'trial_ends_at',m.trial_ends_at) FROM public.memberships m WHERE m.user_id=target),
   'notifications',(SELECT jsonb_build_object('notify_matches',n.notify_matches,'notify_requests',n.notify_requests,'notify_messages',n.notify_messages,'updated_at',n.updated_at) FROM public.ff_notification_preferences n WHERE n.user_id=target),
   'push_preferences',(SELECT jsonb_build_object('push_enabled',p.push_enabled,'match_alerts',p.match_alerts,'request_alerts',p.request_alerts,'message_alerts',p.message_alerts,'market_alerts',p.market_alerts,'updated_at',p.updated_at) FROM private.ff_push_preferences p WHERE p.user_id=target),
   'price_alerts',(SELECT jsonb_build_object('enabled',p.enabled,'active_since',p.active_since) FROM private.ff_market_price_preferences p WHERE p.user_id=target),
   'decision_subscription',(SELECT jsonb_build_object('enabled',s.enabled,'topics',s.topics,'updated_at',s.updated_at) FROM public.ff_decision_subscriptions s WHERE s.user_id=target)
 ) AS payload FROM auth.users u WHERE p_section='account' AND u.id=target
 UNION ALL
 SELECT c.id,jsonb_build_object('id',c.id,'kind',c.kind,'title',c.title,'day',c.day,'local_time',c.local_time,'note',c.note,'created_at',c.created_at)
 FROM public.ff_personal_calendar c WHERE p_section='calendar' AND c.user_id=target AND (p_after_id IS NULL OR c.id>p_after_id)
 UNION ALL
 SELECT l.id,jsonb_build_object('id',l.id,'title',l.title,'description',l.description,'category',l.category,'item_condition',l.item_condition,'trade_type',l.trade_type,'price_cents',l.price_cents,'region_label',l.region_label,'moderation_status',l.moderation_status,'created_at',l.created_at)
 FROM public.ff_market_listings l WHERE p_section='listings' AND l.seller_id=target AND (p_after_id IS NULL OR l.id>p_after_id)
 UNION ALL
 SELECT s.id,jsonb_build_object('id',s.id,'query',s.query,'category',s.category,'trade_type',s.trade_type,'min_cents',s.min_cents,'max_cents',s.max_cents,'enabled',s.enabled,'created_at',s.created_at,'active_since',s.active_since)
 FROM private.ff_saved_market_searches s WHERE p_section='searches' AND s.user_id=target AND (p_after_id IS NULL OR s.id>p_after_id)
 UNION ALL
 SELECT r.id,jsonb_build_object('id',r.id,'category',r.category,'subject',r.subject,'description',r.description,'status',r.status,'created_at',r.created_at,'answered_at',r.answered_at)
 FROM public.ff_support_requests r WHERE p_section='requests' AND r.user_id=target AND (p_after_id IS NULL OR r.id>p_after_id)
 UNION ALL
 SELECT f.id,jsonb_build_object('id',f.id,'caption',f.caption,'moderation_status',f.moderation_status,'created_at',f.created_at)
 FROM public.profile_photos f WHERE p_section='profile_photos' AND f.owner_id=target AND (p_after_id IS NULL OR f.id>p_after_id)
 UNION ALL
 SELECT m.id,jsonb_build_object('id',m.id,'body',m.body,'created_at',m.created_at)
 FROM public.messages m WHERE p_section='sent_messages' AND m.sender_id=target AND (p_after_id IS NULL OR m.id>p_after_id)
 UNION ALL
 SELECT n.id,jsonb_build_object('id',n.id,'kind',n.kind,'created_at',n.created_at,'read_at',n.read_at,
 'listing_status',n.listing_status,'old_price_cents',n.old_price_cents,'new_price_cents',n.new_price_cents)
 FROM public.ff_notifications n WHERE p_section='notifications' AND n.user_id=target AND (p_after_id IS NULL OR n.id>p_after_id)
 ), page AS MATERIALIZED (
 SELECT row_id,payload FROM candidates ORDER BY row_id LIMIT p_limit+1
 ), selected AS (
 SELECT row_id,payload FROM page ORDER BY row_id LIMIT p_limit
 )
 SELECT coalesce(jsonb_agg(payload ORDER BY row_id),'[]'::jsonb),
 (SELECT count(*)>p_limit FROM page),
 (SELECT row_id FROM selected ORDER BY row_id DESC LIMIT 1)
 INTO result_rows,more,next_id FROM selected;

 INSERT INTO private.ff_privacy_export_access(request_id,actor_user_id,section,returned_rows)
 VALUES(p_request_id,actor,p_section,jsonb_array_length(result_rows));

 RETURN jsonb_build_object('schema_version',1,'mode','review_draft','complete_export',false,
 'request_id',p_request_id,'section',p_section,'generated_at',now(),'rows',result_rows,
 'section_complete',NOT more,'next_after_id',CASE WHEN more THEN next_id ELSE NULL END);
END $function$;
REVOKE ALL ON FUNCTION public.ff_admin_privacy_export_page(uuid,text,uuid,integer) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.ff_admin_privacy_export_page(uuid,text,uuid,integer) TO authenticated;

-- Private fixture-only deletion laboratory. No public RPC and no client grants.
-- The explicit allowlist stays empty outside rollback tests. No existing test account is enrolled.
CREATE TABLE private.ff_privacy_erase_fixture_allowlist (
 request_id uuid PRIMARY KEY REFERENCES public.ff_support_requests(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
);
ALTER TABLE private.ff_privacy_erase_fixture_allowlist ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.ff_privacy_erase_fixture_allowlist FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION private.ff_privacy_erase_fixture(p_request_id uuid,p_action text,p_digest text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO '' SET timezone TO 'UTC'
AS $fn$
DECLARE actor uuid:=auth.uid(); target uuid; sid uuid; snapshot jsonb; h text;
 search_count integer; calendar_count integer; deleted_searches integer; deleted_calendar integer;
BEGIN
 IF private.ff_privacy_live_session_created_at() IS NULL OR coalesce(auth.jwt()->>'aal','')<>'aal2'
 OR NOT private.ff_admin_mfa_ok()
 OR NOT EXISTS(SELECT 1 FROM private.admin_staff s WHERE s.user_id=actor AND s.is_active AND s.role='owner')
 OR NOT EXISTS(SELECT 1 FROM private.ff_admin_mfa_required m WHERE m.user_id=actor)
 THEN RAISE EXCEPTION 'Geschützte Betreiberberechtigung erforderlich' USING ERRCODE='42501'; END IF;
 sid:=(auth.jwt()->>'session_id')::uuid;
 IF NOT EXISTS(SELECT 1 FROM auth.sessions s WHERE s.id=sid AND s.user_id=actor AND s.aal='aal2')
 THEN RAISE EXCEPTION 'Aktive Betreibersitzung erforderlich' USING ERRCODE='42501'; END IF;
 IF p_action IS NULL OR p_action NOT IN ('preview','execute_fixture_only')
 OR (p_action='execute_fixture_only' AND coalesce(p_digest,'') !~ '^[0-9a-f]{64}$')
 OR (p_action='preview' AND p_digest IS NOT NULL)
 THEN RAISE EXCEPTION 'Ungültige Testaktion' USING ERRCODE='22023'; END IF;
 SELECT r.user_id INTO target FROM public.ff_support_requests r
 JOIN private.ff_privacy_erase_fixture_allowlist a ON a.request_id=r.id AND a.user_id=r.user_id
 JOIN auth.users u ON u.id=r.user_id
 WHERE r.id=p_request_id AND r.subject='Datenschutz: Kontolöschung' AND r.status='reviewing'
 AND EXISTS(SELECT 1 FROM private.ff_privacy_review_started s WHERE s.request_id=r.id)
 AND u.email='qa-erase-'||u.id::text||'@example.invalid' AND u.deleted_at IS NULL
 AND r.user_id<>actor AND NOT EXISTS(SELECT 1 FROM private.admin_staff s WHERE s.user_id=r.user_id)
 FOR UPDATE OF r,a,u;
 IF NOT FOUND THEN RAISE EXCEPTION 'Kein ausdrücklich zugelassenes künstliches Löschtestkonto' USING ERRCODE='P0002'; END IF;
 -- Coarse locks intentional for isolated test laboratory, not production.
 -- No concurrent writes can change the two selected data classes between digest and deletion.
 LOCK TABLE private.ff_saved_market_searches,public.ff_personal_calendar IN SHARE ROW EXCLUSIVE MODE;
 -- Fail closed on new inbound FKs or user-defined DELETE triggers that could add side effects.
 IF EXISTS(SELECT 1 FROM pg_constraint c WHERE c.contype='f' AND c.confrelid IN
 ('private.ff_saved_market_searches'::regclass,'public.ff_personal_calendar'::regclass))
 OR EXISTS(SELECT 1 FROM pg_trigger t WHERE NOT t.tgisinternal AND (t.tgtype & 8)<>0 AND t.tgrelid IN
 ('private.ff_saved_market_searches'::regclass,'public.ff_personal_calendar'::regclass))
 THEN RAISE EXCEPTION 'Datenabhängigkeiten geändert; neue Prüfung erforderlich' USING ERRCODE='22023'; END IF;
 SELECT count(*) INTO search_count FROM private.ff_saved_market_searches WHERE user_id=target;
 SELECT count(*) INTO calendar_count FROM public.ff_personal_calendar WHERE user_id=target AND kind IN ('personal','outing') AND family_event_id IS NULL AND partner_event_id IS NULL;
 IF search_count+calendar_count>1000 THEN RAISE EXCEPTION 'Testumfang zu groß' USING ERRCODE='22023'; END IF;
 SELECT jsonb_build_object('request_id',p_request_id,'target_id',target,
 'searches',coalesce((SELECT jsonb_agg(to_jsonb(s) ORDER BY s.id) FROM private.ff_saved_market_searches s WHERE s.user_id=target),'[]'::jsonb),
 'calendar',coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY c.id) FROM public.ff_personal_calendar c WHERE c.user_id=target AND c.kind IN ('personal','outing') AND c.family_event_id IS NULL AND c.partner_event_id IS NULL),'[]'::jsonb)) INTO snapshot;
 h:=encode(sha256(convert_to(snapshot::text,'UTF8')),'hex');
 IF p_action='preview' THEN
  RETURN jsonb_build_object('request_id',p_request_id,'mode','fixture_preview','digest',h,'searches',search_count,'private_calendar',calendar_count,'account_deleted',false);
 END IF;
 IF h IS DISTINCT FROM p_digest THEN RAISE EXCEPTION 'Testdaten geändert; erneut prüfen' USING ERRCODE='22023'; END IF;
 DELETE FROM private.ff_saved_market_searches WHERE user_id=target;
 GET DIAGNOSTICS deleted_searches=ROW_COUNT;
 DELETE FROM public.ff_personal_calendar WHERE user_id=target AND kind IN ('personal','outing') AND family_event_id IS NULL AND partner_event_id IS NULL;
 GET DIAGNOSTICS deleted_calendar=ROW_COUNT;
 IF deleted_searches<>search_count OR deleted_calendar<>calendar_count THEN RAISE EXCEPTION 'Unerwartete Löschmenge' USING ERRCODE='P0001'; END IF;
 RETURN jsonb_build_object('request_id',p_request_id,'mode','fixture_step_complete','searches_removed',deleted_searches,'private_calendar_removed',deleted_calendar,'account_deleted',false);
END $fn$;
REVOKE ALL ON FUNCTION private.ff_privacy_erase_fixture(uuid,text,text) FROM PUBLIC,anon,authenticated,service_role;
