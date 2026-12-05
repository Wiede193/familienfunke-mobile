-- Staging pilot: controlled review and explicit self-service logout preparation.
-- No direct deletion of Auth users, sessions or refresh tokens.
CREATE TABLE private.ff_privacy_review_started (
 request_id uuid PRIMARY KEY REFERENCES public.ff_support_requests(id) ON DELETE CASCADE,
 actor_user_id uuid NOT NULL,
 started_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE private.ff_privacy_review_started ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.ff_privacy_review_started FROM PUBLIC,anon,authenticated,service_role;

CREATE TABLE private.ff_privacy_push_cutoff (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 revoked_before timestamptz NOT NULL
);
ALTER TABLE private.ff_privacy_push_cutoff ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.ff_privacy_push_cutoff FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION private.ff_privacy_live_session_created_at()
RETURNS timestamptz LANGUAGE plpgsql STABLE SET search_path TO ''
AS $function$
DECLARE actor uuid:=auth.uid(); sid uuid; result timestamptz;
BEGIN
 IF actor IS NULL OR coalesce(auth.jwt()->>'session_id','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN RETURN NULL; END IF;
 sid:=(auth.jwt()->>'session_id')::uuid;
 SELECT s.created_at INTO result FROM auth.sessions s JOIN auth.users u ON u.id=s.user_id
 WHERE s.id=sid AND s.user_id=actor AND s.oauth_client_id IS NULL
 AND (s.not_after IS NULL OR s.not_after>now()) AND u.deleted_at IS NULL
 AND (u.banned_until IS NULL OR u.banned_until<=now()) AND NOT coalesce(u.is_anonymous,false);
 RETURN result;
END $function$;
REVOKE ALL ON FUNCTION private.ff_privacy_live_session_created_at() FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION private.ff_privacy_push_session_allowed()
RETURNS boolean LANGUAGE sql STABLE SET search_path TO ''
AS $function$
 SELECT coalesce(private.ff_privacy_live_session_created_at() >
    coalesce((SELECT revoked_before FROM private.ff_privacy_push_cutoff WHERE user_id=auth.uid()),'-infinity'::timestamptz),false)
$function$;
REVOKE ALL ON FUNCTION private.ff_privacy_push_session_allowed() FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.ff_admin_privacy_begin_review(p_request_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE actor uuid:=auth.uid(); r public.ff_support_requests%ROWTYPE; sid uuid;
BEGIN
 IF private.ff_privacy_live_session_created_at() IS NULL OR coalesce(auth.jwt()->>'aal','')<>'aal2'
 OR NOT private.ff_admin_mfa_ok()
 OR NOT EXISTS(SELECT 1 FROM private.admin_staff s WHERE s.user_id=actor AND s.is_active AND s.role='owner')
 OR NOT EXISTS(SELECT 1 FROM private.ff_admin_mfa_required m WHERE m.user_id=actor)
 THEN RAISE EXCEPTION 'Geschützte Betreiberberechtigung erforderlich' USING ERRCODE='42501'; END IF;
 sid:=(auth.jwt()->>'session_id')::uuid;
 IF NOT EXISTS(SELECT 1 FROM auth.sessions s WHERE s.id=sid AND s.user_id=actor AND s.aal='aal2')
 THEN RAISE EXCEPTION 'Aktive Betreibersitzung erforderlich' USING ERRCODE='42501'; END IF;
 SELECT * INTO r FROM public.ff_support_requests WHERE id=p_request_id
 AND subject IN ('Datenschutz: Auskunft','Datenschutz: Datenexport','Datenschutz: Kontolöschung')
 AND status IN ('open','reviewing') FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Offener Datenschutzantrag nicht gefunden' USING ERRCODE='P0002'; END IF;
 IF r.status='open' THEN
  UPDATE public.ff_support_requests SET status='reviewing' WHERE id=r.id AND status='open';
  INSERT INTO private.ff_privacy_review_started(request_id,actor_user_id) VALUES(r.id,actor) ON CONFLICT(request_id) DO NOTHING;
 END IF;
 RETURN jsonb_build_object('request_id',r.id,'status','reviewing','execution_permitted',false,'review_recorded',exists(SELECT 1 FROM private.ff_privacy_review_started WHERE request_id=r.id));
END $function$;
REVOKE ALL ON FUNCTION public.ff_admin_privacy_begin_review(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.ff_admin_privacy_begin_review(uuid) TO authenticated;

CREATE FUNCTION public.ff_privacy_prepare_global_logout(p_confirmed boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE actor uuid:=auth.uid(); devices integer; queued integer; cutoff timestamptz;
BEGIN
 IF p_confirmed IS DISTINCT FROM true THEN RAISE EXCEPTION 'Bestätigung erforderlich' USING ERRCODE='22023'; END IF;
 IF actor IS NULL OR private.ff_privacy_live_session_created_at() IS NULL THEN RAISE EXCEPTION 'Aktive Anmeldung erforderlich' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('ff_push_enroll:'||actor::text,0));
 IF private.ff_privacy_live_session_created_at() IS NULL THEN RAISE EXCEPTION 'Aktive Anmeldung erforderlich' USING ERRCODE='42501'; END IF;
 cutoff:=clock_timestamp();
 INSERT INTO private.ff_privacy_push_cutoff(user_id,revoked_before) VALUES(actor,cutoff)
 ON CONFLICT(user_id) DO UPDATE SET revoked_before=greatest(private.ff_privacy_push_cutoff.revoked_before,EXCLUDED.revoked_before);
 UPDATE private.ff_push_preferences SET push_enabled=false,updated_at=now() WHERE user_id=actor;
 DELETE FROM private.ff_push_devices WHERE user_id=actor;
 GET DIAGNOSTICS devices=ROW_COUNT;
 DELETE FROM private.ff_push_queue WHERE user_id=actor;
 GET DIAGNOSTICS queued=ROW_COUNT;
 RETURN jsonb_build_object('user_id',actor,'mode','push_revoked','devices_removed',devices,'queued_removed',queued,'auth_logout_completed',false);
END $function$;
REVOKE ALL ON FUNCTION public.ff_privacy_prepare_global_logout(boolean) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.ff_privacy_prepare_global_logout(boolean) TO authenticated;

-- Preserve existing function signatures and ACLs; serialize with the cutoff.
CREATE OR REPLACE FUNCTION public.ff_push_enroll_device(p_token text, p_matches boolean, p_requests boolean, p_messages boolean, p_market boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid();
begin
 if u is null or not private.is_active_adult(u) then raise exception 'Freigegebenes Konto erforderlich' using errcode='42501';end if;
 if p_token is null or p_token !~ '^(Expo|Exponent)PushToken\[[a-zA-Z0-9_-]{15,220}\]$' then
  raise exception 'Ungültiges Geräte-Token' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('ff_push_enroll:'||u::text,0));
 IF NOT private.ff_privacy_push_session_allowed() THEN RAISE EXCEPTION 'Neue Anmeldung erforderlich' USING ERRCODE='42501'; END IF;
 insert into private.ff_push_preferences(user_id,push_enabled,match_alerts,request_alerts,message_alerts,market_alerts,updated_at)
 values(u,true,coalesce(p_matches,false),coalesce(p_requests,false),coalesce(p_messages,false),coalesce(p_market,false),now())
 on conflict(user_id) do update set push_enabled=true,match_alerts=excluded.match_alerts,
 request_alerts=excluded.request_alerts,message_alerts=excluded.message_alerts,market_alerts=excluded.market_alerts,updated_at=now();
 insert into private.ff_push_devices(expo_token,user_id,updated_at) values(p_token,u,now())
 on conflict(expo_token) do update set user_id=excluded.user_id,updated_at=now();
 delete from private.ff_push_devices d where d.user_id=u and d.expo_token not in
 (select x.expo_token from private.ff_push_devices x where x.user_id=u order by x.updated_at desc,x.expo_token limit 3);
 return true;
end $function$;

CREATE OR REPLACE FUNCTION public.ff_push_configure(p_enabled boolean, p_matches boolean DEFAULT true, p_requests boolean DEFAULT true, p_messages boolean DEFAULT true)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_uid uuid := (SELECT auth.uid());
BEGIN
 IF v_uid IS NULL THEN RAISE EXCEPTION 'Bitte anmelden' USING ERRCODE='28000'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('ff_push_enroll:'||v_uid::text,0));
 IF p_enabled IS TRUE AND NOT private.ff_privacy_push_session_allowed() THEN RAISE EXCEPTION 'Neue Anmeldung erforderlich' USING ERRCODE='42501'; END IF;
 IF p_enabled AND NOT private.is_active_adult(v_uid) THEN
  RAISE EXCEPTION 'Freigegebenes Konto erforderlich' USING ERRCODE='42501';
 END IF;
 INSERT INTO private.ff_push_preferences(user_id,push_enabled,match_alerts,request_alerts,message_alerts,updated_at)
 VALUES(v_uid,COALESCE(p_enabled,false),COALESCE(p_matches,true),COALESCE(p_requests,true),COALESCE(p_messages,true),now())
 ON CONFLICT(user_id) DO UPDATE SET
  push_enabled=EXCLUDED.push_enabled,match_alerts=EXCLUDED.match_alerts,
  request_alerts=EXCLUDED.request_alerts,message_alerts=EXCLUDED.message_alerts,
  updated_at=now();
 IF p_enabled IS NOT TRUE THEN
  DELETE FROM private.ff_push_devices WHERE user_id=v_uid;
 END IF;
 RETURN COALESCE(p_enabled,false);
END;
$function$;

-- Legacy registration routes remain inaccessible to ordinary clients.
REVOKE EXECUTE ON FUNCTION public.ff_push_register(text),public.ff_push_register(text,boolean) FROM PUBLIC,anon,authenticated;
