CREATE OR REPLACE FUNCTION public.ff_admin_privacy_requests()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 IF NOT private.ff_admin_mfa_ok() OR coalesce(auth.jwt()->>'aal','')<>'aal2'
 OR NOT EXISTS(SELECT 1 FROM private.admin_staff s WHERE s.user_id=auth.uid() AND s.is_active AND s.role='owner')
 OR NOT EXISTS(SELECT 1 FROM private.ff_admin_mfa_required m WHERE m.user_id=auth.uid())
 THEN RAISE EXCEPTION 'Geschützte Betreiberberechtigung erforderlich' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('total',(SELECT count(*) FROM public.ff_support_requests WHERE subject IN ('Datenschutz: Auskunft','Datenschutz: Datenexport','Datenschutz: Kontolöschung') AND status IN ('open','reviewing')),
 'requests',coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.created_at,r.id) FROM (SELECT id,user_id,subject,status,created_at FROM public.ff_support_requests WHERE subject IN ('Datenschutz: Auskunft','Datenschutz: Datenexport','Datenschutz: Kontolöschung') AND status IN ('open','reviewing') ORDER BY created_at,id LIMIT 100) r),'[]'::jsonb));
END $function$;
REVOKE ALL ON FUNCTION public.ff_admin_privacy_requests() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.ff_admin_privacy_requests() TO authenticated;

CREATE OR REPLACE FUNCTION public.ff_request_privacy_action(p_action text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u uuid:=auth.uid(); label text; result uuid;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Anmeldung erforderlich' USING ERRCODE='42501'; END IF;
 label:=CASE p_action WHEN 'access' THEN 'Datenschutz: Auskunft' WHEN 'export' THEN 'Datenschutz: Datenexport' WHEN 'delete' THEN 'Datenschutz: Kontolöschung' ELSE NULL END;
 IF label IS NULL THEN RAISE EXCEPTION 'Ungültige Anfrage' USING ERRCODE='22023'; END IF;
 -- Serialize identical requests without changing any account data.
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text||':'||label,0));
 SELECT id INTO result FROM public.ff_support_requests WHERE user_id=u AND subject=label AND status IN ('open','reviewing') ORDER BY created_at DESC LIMIT 1;
 IF result IS NOT NULL THEN RETURN result; END IF;
 INSERT INTO public.ff_support_requests(user_id,category,subject,description)
 VALUES(u,'Sonstiges',label,'Antrag aus dem angemeldeten Familienfunke-Konto. Identität und gesetzliche Vorgaben vor Bearbeitung prüfen.')
 RETURNING id INTO result;
 RETURN result;
END $function$;
REVOKE ALL ON FUNCTION public.ff_request_privacy_action(p_action text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.ff_request_privacy_action(p_action text) TO authenticated;