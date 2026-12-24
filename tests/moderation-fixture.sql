-- Only passed to the disposable container. Synthetic staff and authentication.
BEGIN;
CREATE SCHEMA auth;
CREATE SCHEMA private;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT current_setting('fixture.actor')::uuid $$;
CREATE FUNCTION private.ff_admin_mfa_ok() RETURNS boolean LANGUAGE sql AS $$ SELECT current_setting('fixture.mfa')::boolean $$;
CREATE FUNCTION private.ff_market_review_is_staff() RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
CREATE FUNCTION private.is_active_adult(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT nullif(current_setting('fixture.adult'),'unknown')::boolean $$;
CREATE TABLE private.admin_staff(user_id uuid,is_active boolean,role text);
CREATE TABLE public.profile_photos(id uuid,owner_id uuid,moderation_status text);
CREATE TABLE private.admin_photo_decisions(photo_id uuid,actor_user_id uuid,previous_status text,new_status text);
CREATE TABLE public.ff_market_listings(id uuid,seller_id uuid,moderation_status text,review_version bigint,organization_id uuid);
CREATE TABLE public.ff_market_review_jobs(listing_id uuid,state text,review_version bigint);
CREATE TABLE public.ff_organizations(id uuid,status text,owner_id uuid);
CREATE TABLE private.ff_market_manual_decisions(listing_id uuid,reviewed_by uuid,decision text,review_version bigint,note text);
-- PROCEDURES
DO $test$
DECLARE
 seller uuid := gen_random_uuid();
 reviewer uuid := gen_random_uuid();
 item uuid := gen_random_uuid();
 photo uuid := gen_random_uuid();
 reason text := 'Synthetic review';
BEGIN
 INSERT INTO private.admin_staff VALUES (seller,true,'moderator'),(reviewer,true,'moderator');
 INSERT INTO public.profile_photos VALUES(photo,seller,'pending');
 INSERT INTO public.ff_market_listings VALUES(item,seller,'pending',1,null);
 INSERT INTO public.ff_market_review_jobs VALUES(item,'manual',1);
 PERFORM set_config('fixture.actor',seller::text,true);
 PERFORM set_config('fixture.adult','true',true);
 PERFORM set_config('fixture.mfa','true',true);
 BEGIN
  PERFORM public.familienfunke_admin_approve_photo(photo);
  RAISE EXCEPTION 'Self approval of photo';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
  PERFORM public.familienfunke_admin_market_decide(item,'approved',reason,1,true);
  RAISE EXCEPTION 'Self approval of listing';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('fixture.actor',reviewer::text,true);
 PERFORM set_config('fixture.adult','unknown',true);
 BEGIN
  PERFORM public.familienfunke_admin_market_decide(item,'approved',reason,1,true);
  RAISE EXCEPTION 'Unknown eligibility accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('fixture.adult','true',true);
 PERFORM set_config('fixture.mfa','false',true);
 BEGIN
  PERFORM public.familienfunke_admin_approve_photo(photo);
  RAISE EXCEPTION 'Missing MFA accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM set_config('fixture.mfa','true',true);
 PERFORM public.familienfunke_admin_approve_photo(photo);
 PERFORM public.familienfunke_admin_market_decide(item,'approved',reason,1,true);
 IF (SELECT count(*) FROM private.admin_photo_decisions WHERE actor_user_id=reviewer)<>1
 OR (SELECT count(*) FROM private.ff_market_manual_decisions WHERE reviewed_by=reviewer)<>1
 OR (SELECT moderation_status FROM public.profile_photos WHERE id=photo) IS DISTINCT FROM 'approved'
 OR (SELECT moderation_status FROM public.ff_market_listings WHERE id=item) IS DISTINCT FROM 'approved'
 THEN RAISE EXCEPTION 'Approval or audit missing'; END IF;
END $test$;
ROLLBACK;
