CREATE OR REPLACE FUNCTION public.ff_admin_ops_status()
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
 RETURN coalesce((SELECT jsonb_build_object('observed_at',s.observed_at,'database_bytes',s.database_bytes,'database_quota_percent',s.database_quota_percent,'connections_percent',s.connections_percent,'waiting_locks',s.waiting_locks,'cron_failures_last_hour',s.cron_failures_last_hour,'technical_status',s.technical_status) FROM private.ff_ops_latest_status s),jsonb_build_object('technical_status','no_data'));
END $function$;
REVOKE ALL ON FUNCTION public.ff_admin_ops_status() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.ff_admin_ops_status() TO authenticated;
