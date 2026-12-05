-- Staging-only, deliberately partial structured account export.
-- No stored export payload, no free text, no public links, no email attachments.
CREATE TABLE private.ff_privacy_delivery (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 request_id uuid NOT NULL REFERENCES public.ff_support_requests(id) ON DELETE CASCADE,
 recipient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 approved_by uuid NOT NULL,
 digest text NOT NULL CHECK(digest ~ '^[0-9a-f]{64}$'),
 approved_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL,
 revoked_at timestamptz,
 revoked_by uuid,
 first_read_at timestamptz,
 CHECK(expires_at>approved_at),
 CHECK((revoked_at IS NULL)=(revoked_by IS NULL))
);
CREATE UNIQUE INDEX ff_privacy_delivery_one_active ON private.ff_privacy_delivery(request_id) WHERE revoked_at IS NULL;
ALTER TABLE private.ff_privacy_delivery ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.ff_privacy_delivery FROM PUBLIC,anon,authenticated,service_role;

-- Deterministic limited snapshot. Never include free text, raw metadata, contact
-- IDs, image links, secrets or third-party records. Canonical timezone for hash.
CREATE FUNCTION private.ff_privacy_delivery_payload(target uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO '' SET timezone TO 'UTC'
AS $fn$
 SELECT jsonb_build_object(
 'schema_version',1,'scope','structured_account_pilot','complete_export',false,
 'account',jsonb_build_object('user_id',u.id,'email',u.email,'email_confirmed_at',u.email_confirmed_at,'created_at',u.created_at),
 'visibility',(SELECT p.is_discoverable FROM public.profiles p WHERE p.user_id=u.id),
 'verification',(SELECT jsonb_build_object('status',v.status,'reviewed_at',v.reviewed_at) FROM public.verifications v WHERE v.user_id=u.id),
 'membership',(SELECT jsonb_build_object('status',m.status,'trial_ends_at',m.trial_ends_at) FROM public.memberships m WHERE m.user_id=u.id),
 'notifications',(SELECT jsonb_build_object('notify_matches',n.notify_matches,'notify_requests',n.notify_requests,'notify_messages',n.notify_messages) FROM public.ff_notification_preferences n WHERE n.user_id=u.id),
 'push_preferences',(SELECT jsonb_build_object('push_enabled',p.push_enabled,'match_alerts',p.match_alerts,'request_alerts',p.request_alerts,'message_alerts',p.message_alerts,'market_alerts',p.market_alerts) FROM private.ff_push_preferences p WHERE p.user_id=u.id),
 'price_alerts',(SELECT p.enabled FROM private.ff_market_price_preferences p WHERE p.user_id=u.id)
 ) FROM auth.users u WHERE u.id=target AND u.deleted_at IS NULL AND u.email_confirmed_at IS NOT NULL AND NOT coalesce(u.is_anonymous,false)
$fn$;
REVOKE ALL ON FUNCTION private.ff_privacy_delivery_payload(uuid) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.ff_admin_privacy_delivery(p_request_id uuid,p_action text,p_digest text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $fn$
DECLARE actor uuid:=auth.uid(); target uuid; sid uuid; payload jsonb; h text; rec private.ff_privacy_delivery%ROWTYPE; ts timestamptz;
BEGIN
 IF private.ff_privacy_live_session_created_at() IS NULL OR coalesce(auth.jwt()->>'aal','')<>'aal2'
 OR NOT private.ff_admin_mfa_ok()
 OR NOT EXISTS(SELECT 1 FROM private.admin_staff s WHERE s.user_id=actor AND s.is_active AND s.role='owner')
 OR NOT EXISTS(SELECT 1 FROM private.ff_admin_mfa_required m WHERE m.user_id=actor)
 THEN RAISE EXCEPTION 'Geschützte Betreiberberechtigung erforderlich' USING ERRCODE='42501'; END IF;
 sid:=(auth.jwt()->>'session_id')::uuid;
 IF NOT EXISTS(SELECT 1 FROM auth.sessions s WHERE s.id=sid AND s.user_id=actor AND s.aal='aal2')
 THEN RAISE EXCEPTION 'Aktive Betreibersitzung erforderlich' USING ERRCODE='42501'; END IF;
 IF p_action IS NULL OR p_action NOT IN ('preview','approve','revoke')
 OR (p_action='approve' AND coalesce(p_digest,'') !~ '^[0-9a-f]{64}$')
 OR (p_action<>'approve' AND p_digest IS NOT NULL)
 THEN RAISE EXCEPTION 'Ungültige Aktion' USING ERRCODE='22023'; END IF;
 -- Lock request before delivery record, same order in every operation.
 SELECT r.user_id INTO target FROM public.ff_support_requests r
 WHERE r.id=p_request_id AND r.subject IN ('Datenschutz: Auskunft','Datenschutz: Datenexport')
 AND (p_action='revoke' OR (r.status='reviewing' AND EXISTS(SELECT 1 FROM private.ff_privacy_review_started a WHERE a.request_id=r.id))) FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Geeigneter Datenschutzantrag nicht gefunden' USING ERRCODE='P0002'; END IF;
 SELECT * INTO rec FROM private.ff_privacy_delivery d WHERE d.request_id=p_request_id AND d.revoked_at IS NULL FOR UPDATE;
 IF p_action='revoke' THEN
  IF rec.id IS NULL THEN RETURN jsonb_build_object('request_id',p_request_id,'state','unavailable','complete_export',false); END IF;
  UPDATE private.ff_privacy_delivery SET revoked_at=clock_timestamp(),revoked_by=actor WHERE id=rec.id;
  RETURN jsonb_build_object('request_id',p_request_id,'state','revoked','complete_export',false);
 END IF;
 payload:=private.ff_privacy_delivery_payload(target);
 IF payload IS NULL THEN RAISE EXCEPTION 'Empfängerkonto nicht verfügbar' USING ERRCODE='P0002'; END IF;
 h:=encode(sha256(convert_to(payload::text,'UTF8')),'hex');
 IF p_action='preview' THEN
  RETURN jsonb_build_object('request_id',p_request_id,'state','preview','digest',h,'payload',payload,
  'active_approval',rec.id IS NOT NULL,'expires_at',rec.expires_at,'complete_export',false);
 END IF;
 IF rec.id IS NOT NULL THEN RAISE EXCEPTION 'Bestehende Freigabe zuerst widerrufen' USING ERRCODE='22023'; END IF;
 IF h IS DISTINCT FROM p_digest THEN RAISE EXCEPTION 'Entwurf hat sich geändert; erneut prüfen' USING ERRCODE='22023'; END IF;
 ts:=clock_timestamp();
 INSERT INTO private.ff_privacy_delivery(request_id,recipient_id,approved_by,digest,approved_at,expires_at)
 VALUES(p_request_id,target,actor,h,ts,ts+interval '24 hours') RETURNING * INTO rec;
 RETURN jsonb_build_object('request_id',p_request_id,'state','approved','expires_at',rec.expires_at,'complete_export',false);
END $fn$;
REVOKE ALL ON FUNCTION public.ff_admin_privacy_delivery(uuid,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.ff_admin_privacy_delivery(uuid,text,text) TO authenticated;

CREATE FUNCTION public.ff_privacy_read_delivery(p_request_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $fn$
DECLARE actor uuid:=auth.uid(); session_created timestamptz; rec private.ff_privacy_delivery%ROWTYPE; payload jsonb;
BEGIN
 session_created:=private.ff_privacy_live_session_created_at();
 IF session_created IS NULL OR session_created<now()-interval '15 minutes' OR session_created>now()
 OR session_created<=coalesce((SELECT revoked_before FROM private.ff_privacy_push_cutoff WHERE user_id=actor),'-infinity'::timestamptz)
 THEN RAISE EXCEPTION 'Neue Anmeldung erforderlich' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.ff_support_requests r WHERE r.id=p_request_id AND r.user_id=actor
 AND r.status='reviewing' AND r.subject IN ('Datenschutz: Auskunft','Datenschutz: Datenexport') FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Export nicht verfügbar' USING ERRCODE='P0002'; END IF;
 SELECT * INTO rec FROM private.ff_privacy_delivery d WHERE d.request_id=p_request_id AND d.recipient_id=actor
 AND d.revoked_at IS NULL AND d.expires_at>clock_timestamp() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Export nicht verfügbar' USING ERRCODE='P0002'; END IF;
 IF session_created<=rec.approved_at THEN RAISE EXCEPTION 'Neue Anmeldung erforderlich' USING ERRCODE='42501'; END IF;
 payload:=private.ff_privacy_delivery_payload(actor);
 IF payload IS NULL OR encode(sha256(convert_to(payload::text,'UTF8')),'hex') IS DISTINCT FROM rec.digest
 THEN RAISE EXCEPTION 'Export nicht verfügbar; erneute Prüfung erforderlich' USING ERRCODE='P0002'; END IF;
 UPDATE private.ff_privacy_delivery SET first_read_at=clock_timestamp() WHERE id=rec.id AND first_read_at IS NULL;
 RETURN jsonb_build_object('request_id',p_request_id,'state','available','complete_export',false,'expires_at',rec.expires_at,'payload',payload);
END $fn$;
REVOKE ALL ON FUNCTION public.ff_privacy_read_delivery(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.ff_privacy_read_delivery(uuid) TO authenticated;
