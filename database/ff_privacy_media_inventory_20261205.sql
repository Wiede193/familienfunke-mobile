-- Staging only. Read-only reconciliation; never mutate storage.objects.
-- FF-PRIV-002 / FF-SEC-003. Metadata is not proof of actual bytes.
CREATE FUNCTION public.ff_admin_privacy_media_inventory(p_request_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $fn$
DECLARE actor uuid:=auth.uid(); target uuid; sid uuid; result jsonb;
BEGIN
 IF private.ff_privacy_live_session_created_at() IS NULL OR coalesce(auth.jwt()->>'aal','')<>'aal2'
 OR NOT private.ff_admin_mfa_ok()
 OR NOT EXISTS(SELECT 1 FROM private.admin_staff s WHERE s.user_id=actor AND s.is_active AND s.role='owner')
 OR NOT EXISTS(SELECT 1 FROM private.ff_admin_mfa_required m WHERE m.user_id=actor)
 THEN RAISE EXCEPTION 'Geschützte Betreiberberechtigung erforderlich' USING ERRCODE='42501'; END IF;
 sid:=(auth.jwt()->>'session_id')::uuid;
 IF NOT EXISTS(SELECT 1 FROM auth.sessions s WHERE s.id=sid AND s.user_id=actor AND s.aal='aal2')
 THEN RAISE EXCEPTION 'Aktive Betreibersitzung erforderlich' USING ERRCODE='42501'; END IF;
 SELECT r.user_id INTO target FROM public.ff_support_requests r JOIN auth.users u ON u.id=r.user_id AND u.deleted_at IS NULL
 WHERE r.id=p_request_id AND r.subject IN ('Datenschutz: Auskunft','Datenschutz: Datenexport','Datenschutz: Kontolöschung')
 AND r.status='reviewing' AND EXISTS(SELECT 1 FROM private.ff_privacy_review_started a WHERE a.request_id=r.id);
 IF NOT FOUND THEN RAISE EXCEPTION 'Datenschutzantrag in Bearbeitung erforderlich' USING ERRCODE='P0002'; END IF;
 WITH all_refs AS MATERIALIZED (
 SELECT 'familienfunke-photos'::text AS bucket,storage_path AS path,owner_id AS uid FROM public.profile_photos
 UNION
 SELECT 'ff-market-photos',photo_path,seller_id FROM public.ff_market_listings WHERE photo_path IS NOT NULL
 UNION
 SELECT 'ff-market-photos',photo_path,seller_id FROM public.ff_market_photos
 ), own_refs AS (
 SELECT bucket,path FROM all_refs WHERE uid=target
 ), all_objects AS MATERIALIZED (
 SELECT bucket_id AS bucket,name AS path,owner_id,owner,archived_at,is_delete_marker
 FROM storage.objects WHERE bucket_id IN ('familienfunke-photos','ff-market-photos')
 ), own_objects AS (
 SELECT * FROM all_objects WHERE split_part(path,'/',1)=target::text OR owner_id=target::text OR owner=target
 ), buckets AS (
 SELECT unnest(ARRAY['familienfunke-photos','ff-market-photos']) AS bucket
 ), counts AS (
 SELECT b.bucket,
 (SELECT count(*) FROM own_refs r WHERE r.bucket=b.bucket) AS referenced_paths,
 (SELECT count(*) FROM own_refs r WHERE r.bucket=b.bucket AND NOT EXISTS(SELECT 1 FROM all_objects o WHERE o.bucket=r.bucket AND o.path=r.path AND o.archived_at IS NULL AND NOT coalesce(o.is_delete_marker,false))) AS missing_current_metadata,
 (SELECT count(*) FROM own_objects o WHERE o.bucket=b.bucket AND o.archived_at IS NULL AND NOT coalesce(o.is_delete_marker,false)) AS current_metadata,
 (SELECT count(*) FROM own_objects o WHERE o.bucket=b.bucket AND (o.archived_at IS NOT NULL OR coalesce(o.is_delete_marker,false))) AS archived_or_marker,
 (SELECT count(*) FROM own_objects o WHERE o.bucket=b.bucket AND o.archived_at IS NULL AND NOT coalesce(o.is_delete_marker,false) AND NOT EXISTS(SELECT 1 FROM own_refs r WHERE r.bucket=o.bucket AND r.path=o.path)) AS not_linked_to_own_record,
 (SELECT count(*) FROM own_refs r WHERE r.bucket=b.bucket AND split_part(r.path,'/',1)<>target::text) AS reference_prefix_mismatch,
 (SELECT count(*) FROM own_objects o WHERE o.bucket=b.bucket AND (split_part(o.path,'/',1)<>target::text OR (o.owner_id IS NOT NULL AND o.owner_id<>target::text) OR (o.owner IS NOT NULL AND o.owner<>target))) AS object_owner_mismatch,
 (SELECT count(*) FROM own_refs r WHERE r.bucket=b.bucket AND EXISTS(SELECT 1 FROM all_refs f WHERE f.bucket=r.bucket AND f.path=r.path AND f.uid<>target)) AS foreign_reference_conflict,
 (SELECT count(*) FROM own_objects o WHERE o.bucket=b.bucket AND EXISTS(SELECT 1 FROM all_refs f WHERE f.bucket=o.bucket AND f.path=o.path AND f.uid<>target)) AS foreign_object_reference
 FROM buckets b
 )
 SELECT jsonb_object_agg(bucket,to_jsonb(counts)-'bucket') INTO result FROM counts;
 RETURN jsonb_build_object('request_id',p_request_id,'mode','metadata_inventory_only','execution_permitted',false,
 'physical_files_verified',false,'buckets',result,'generated_at',now());
END $fn$;
REVOKE ALL ON FUNCTION public.ff_admin_privacy_media_inventory(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.ff_admin_privacy_media_inventory(uuid) TO authenticated;
