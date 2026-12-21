-- DCT student journey, additive rollout. Run in Supabase SQL Editor BEFORE deploying
-- the new functions/backend. Does not enable sending or change countdown eligibility.
BEGIN;

ALTER TABLE public.pending_registrations
  ADD COLUMN IF NOT EXISTS whatsapp_invitation_permission boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS whatsapp_permission_at timestamp(3);

CREATE TABLE IF NOT EXISTS public.dct_student_journey_config (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  enabled boolean NOT NULL DEFAULT false,
  activated_at timestamptz,
  test_destination text CHECK (test_destination IS NULL OR test_destination ~ '^\+[1-9][0-9]{5,14}$'),
  allow_all_courses boolean NOT NULL DEFAULT false,
  CHECK (NOT enabled OR activated_at IS NOT NULL)
);
INSERT INTO public.dct_student_journey_config(id) VALUES(true) ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS public.dct_student_journey_queue (
  student_id text NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK(kind IN ('CAREER_PROFILE','CATIA_INSTALLATION')),
  enrollment_id text NOT NULL REFERENCES public.enrollments(id) ON DELETE CASCADE,
  destination text NOT NULL CHECK(destination ~ '^\+[1-9][0-9]{5,14}$'),
  due_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'QUEUED' CHECK(status IN ('QUEUED','RESERVED','ACCEPTED','NEEDS_REVIEW','CANCELLED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  claimed_at timestamptz,
  processed_at timestamptz,
  provider_status integer,
  PRIMARY KEY(student_id, kind)
);
CREATE INDEX IF NOT EXISTS dct_student_journey_due_idx ON public.dct_student_journey_queue(due_at,student_id,kind) WHERE status='QUEUED';
ALTER TABLE public.dct_student_journey_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dct_student_journey_queue ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.dct_student_journey_config, public.dct_student_journey_queue FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE ON public.dct_student_journey_queue TO service_role;
GRANT SELECT ON public.dct_student_journey_config TO service_role;

-- Leave dct_mission_can_activate unchanged. Broader invitation/consent scope
-- is explicitly enabled only after reviewing the existing approved invitation.
CREATE OR REPLACE FUNCTION public.dct_student_onboarding_can_activate(p_student_id text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT CASE WHEN COALESCE((SELECT allow_all_courses FROM public.dct_student_journey_config WHERE id),false)
    THEN EXISTS (
      SELECT 1 FROM public.enrollments e JOIN public.users u ON u.id=e.student_id
      JOIN public.batches b ON b.id=e.batch_id JOIN public.courses c ON c.id=b.course_id
      WHERE e.student_id=p_student_id AND u.role='STUDENT' AND u.is_active
        AND e.payment_status='PAID' AND b.status IN ('UPCOMING','ACTIVE') AND c.is_active
        AND COALESCE(e.payment_ref,'') <> 'ADMIN_CAD_ACCESS' AND upper(COALESCE(e.discount_code,'')) <> 'CAD_TOOL_ACCESS'
    )
    ELSE public.dct_mission_can_activate(p_student_id) END;
$$;

-- Only the eligibility call changes; preserve the existing due/consent/phone checks.
CREATE OR REPLACE FUNCTION public.dct_onboarding_candidates()
RETURNS TABLE(student_id text,destination text,student_name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
 SELECT q.student_id,q.destination,u.name
 FROM public.dct_whatsapp_onboarding q JOIN public.users u ON u.id=q.student_id
 LEFT JOIN public.student_international_profiles p ON p.student_id=u.id
 WHERE q.status='QUEUED' AND q.due_at<=now()
 AND u.role='STUDENT' AND u.is_active
 AND q.destination=public.dct_whatsapp_destination(u.phone,p.country_code,p.dial_code)
 AND public.dct_student_onboarding_can_activate(u.id)
 AND NOT EXISTS(SELECT 1 FROM public.dct_whatsapp_consent c WHERE c.student_id=u.id OR c.destination=q.destination)
 AND NOT EXISTS(SELECT 1 FROM public.users v LEFT JOIN public.student_international_profiles vp ON vp.student_id=v.id WHERE v.id<>u.id AND public.dct_whatsapp_destination(v.phone,vp.country_code,vp.dial_code)=q.destination)
 AND (q.destination NOT LIKE '+91%' OR NOT EXISTS(SELECT 1 FROM public.users v WHERE v.id<>u.id AND regexp_replace(v.phone,'[^0-9]','','g') IN (substring(q.destination from 4),substring(q.destination from 2),'0'||substring(q.destination from 4),'00'||substring(q.destination from 2))))
 ORDER BY q.due_at,q.student_id;
$$;

-- Mixed CAD packages are deliberately conservative: use CATIA-specific batch
-- names only. Do not guess that a generic package includes CATIA.
CREATE OR REPLACE FUNCTION public.dct_journey_is_catia(p_slug text,p_batch_name text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
 SELECT COALESCE(p_slug IN ('plastic-product-design','biw-product-design','catia-basic')
   OR (p_slug='cad-software-tools' AND p_batch_name ~* 'catia'),false);
$$;

-- New enrollments only. Queue once per student/message type after consent.
-- This runs only on enrollment confirmation or consent changes, not page loads.
CREATE OR REPLACE FUNCTION public.dct_journey_enqueue(p_student_id text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
 cfg public.dct_student_journey_config%ROWTYPE;
 dest text;
 eid text;
 enrolled timestamptz;
 install_due timestamptz;
 next_slot timestamptz;
BEGIN
 SELECT * INTO cfg FROM public.dct_student_journey_config WHERE id;
 IF NOT FOUND OR NOT cfg.enabled THEN RETURN; END IF;
 SELECT w.destination INTO dest
 FROM public.dct_whatsapp_consent w JOIN public.users u ON u.id=w.student_id
 LEFT JOIN public.student_international_profiles p ON p.student_id=u.id
 WHERE w.student_id=p_student_id AND w.revoked_at IS NULL AND u.role='STUDENT' AND u.is_active
   AND w.destination=public.dct_whatsapp_destination(u.phone,p.country_code,p.dial_code)
   AND (cfg.test_destination IS NULL OR w.destination=cfg.test_destination);
 IF NOT FOUND THEN RETURN; END IF;

 SELECT e.id INTO eid FROM public.enrollments e
 JOIN public.batches b ON b.id=e.batch_id JOIN public.courses c ON c.id=b.course_id
 WHERE e.student_id=p_student_id AND e.payment_status='PAID'
   AND b.status IN ('UPCOMING','ACTIVE') AND c.is_active
   AND COALESCE(e.payment_ref,'')<>'ADMIN_CAD_ACCESS' AND upper(COALESCE(e.discount_code,''))<>'CAD_TOOL_ACCESS'
   AND (e.enrolled_at AT TIME ZONE 'UTC')>=cfg.activated_at
 ORDER BY e.enrolled_at,e.id LIMIT 1;
 IF FOUND THEN
  INSERT INTO public.dct_student_journey_queue(student_id,kind,enrollment_id,destination,due_at)
  VALUES(p_student_id,'CAREER_PROFILE',eid,dest,now()) ON CONFLICT(student_id,kind) DO NOTHING;
 END IF;

 IF EXISTS(SELECT 1 FROM public.dct_catia_preferences WHERE student_id=p_student_id AND response='KNOWN') THEN RETURN; END IF;
 SELECT e.id,e.enrolled_at AT TIME ZONE 'UTC' INTO eid,enrolled FROM public.enrollments e
 JOIN public.batches b ON b.id=e.batch_id JOIN public.courses c ON c.id=b.course_id
 WHERE e.student_id=p_student_id AND e.payment_status='PAID'
   AND b.status IN ('UPCOMING','ACTIVE') AND c.is_active
   AND COALESCE(e.payment_ref,'')<>'ADMIN_CAD_ACCESS' AND upper(COALESCE(e.discount_code,''))<>'CAD_TOOL_ACCESS'
   AND (e.enrolled_at AT TIME ZONE 'UTC')>=cfg.activated_at
   AND public.dct_journey_is_catia(c.slug,b.name)
 ORDER BY e.enrolled_at,e.id LIMIT 1;
 IF NOT FOUND THEN RETURN; END IF;
 -- 19:00 IST on the day after enrollment; late consent waits for the next 19:00 slot.
 install_due := (((enrolled AT TIME ZONE 'Asia/Kolkata')::date+1+time '19:00') AT TIME ZONE 'Asia/Kolkata');
 next_slot := (((now() AT TIME ZONE 'Asia/Kolkata')::date+time '19:00') AT TIME ZONE 'Asia/Kolkata');
 IF next_slot<now() THEN next_slot := next_slot+interval '1 day'; END IF;
 INSERT INTO public.dct_student_journey_queue(student_id,kind,enrollment_id,destination,due_at)
 VALUES(p_student_id,'CATIA_INSTALLATION',eid,dest,GREATEST(install_due,next_slot))
 ON CONFLICT(student_id,kind) DO NOTHING;
END;
$$;

CREATE OR REPLACE FUNCTION public.dct_journey_consent_trigger()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
 IF NEW.revoked_at IS NOT NULL THEN
   UPDATE public.dct_student_journey_queue SET status='CANCELLED',processed_at=now()
   WHERE student_id=NEW.student_id AND status IN ('QUEUED','RESERVED');
 ELSE
   -- A changed destination never inherits pending messages addressed to the old number.
   UPDATE public.dct_student_journey_queue SET status='CANCELLED',processed_at=now()
   WHERE student_id=NEW.student_id AND destination<>NEW.destination AND status IN ('QUEUED','RESERVED');
   PERFORM public.dct_journey_enqueue(NEW.student_id);
 END IF;
 RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS dct_student_journey_consent ON public.dct_whatsapp_consent;
CREATE TRIGGER dct_student_journey_consent
AFTER INSERT OR UPDATE OF revoked_at,destination,consented_at ON public.dct_whatsapp_consent
FOR EACH ROW EXECUTE FUNCTION public.dct_journey_consent_trigger();

CREATE OR REPLACE FUNCTION public.dct_journey_enrollment_trigger()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
 IF NEW.payment_status='PAID' THEN
   PERFORM public.dct_journey_enqueue(NEW.student_id);
 END IF;
 RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS dct_student_journey_enrollment ON public.enrollments;
CREATE TRIGGER dct_student_journey_enrollment
AFTER INSERT OR UPDATE OF payment_status ON public.enrollments
FOR EACH ROW EXECUTE FUNCTION public.dct_journey_enrollment_trigger();

-- Re-check consent, enrollment, tested number and ambiguous aliases at claim time.
-- Claim one message at a time, without scanning full student lists or retrying
-- uncertain provider outcomes automatically.
CREATE OR REPLACE FUNCTION public.dct_journey_candidates(p_limit integer DEFAULT 20)
RETURNS TABLE(student_id text,kind text,destination text,student_name text,due_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
 SELECT q.student_id,q.kind,q.destination,u.name,q.due_at
 FROM public.dct_student_journey_queue q
 JOIN public.dct_student_journey_config cfg ON cfg.id AND cfg.enabled
 JOIN public.users u ON u.id=q.student_id
 JOIN public.enrollments e ON e.id=q.enrollment_id AND e.student_id=q.student_id
 JOIN public.batches b ON b.id=e.batch_id JOIN public.courses c ON c.id=b.course_id
 LEFT JOIN public.student_international_profiles p ON p.student_id=u.id
 WHERE q.status='QUEUED' AND q.due_at<=now()
   AND (e.enrolled_at AT TIME ZONE 'UTC')>=cfg.activated_at
   AND (cfg.test_destination IS NULL OR q.destination=cfg.test_destination)
   AND u.role='STUDENT' AND u.is_active AND e.payment_status='PAID'
   AND b.status IN ('UPCOMING','ACTIVE') AND c.is_active
   AND COALESCE(e.payment_ref,'')<>'ADMIN_CAD_ACCESS' AND upper(COALESCE(e.discount_code,''))<>'CAD_TOOL_ACCESS'
   AND q.destination=public.dct_whatsapp_destination(u.phone,p.country_code,p.dial_code)
   AND EXISTS(SELECT 1 FROM public.dct_whatsapp_consent w WHERE w.student_id=q.student_id AND w.destination=q.destination AND w.revoked_at IS NULL)
   AND NOT EXISTS(SELECT 1 FROM public.users v LEFT JOIN public.student_international_profiles vp ON vp.student_id=v.id WHERE v.id<>u.id AND public.dct_whatsapp_destination(v.phone,vp.country_code,vp.dial_code)=q.destination)
   AND (q.destination NOT LIKE '+91%' OR NOT EXISTS(SELECT 1 FROM public.users v WHERE v.id<>u.id AND regexp_replace(v.phone,'[^0-9]','','g') IN (substring(q.destination from 4),substring(q.destination from 2),'0'||substring(q.destination from 4),'00'||substring(q.destination from 2))))
   AND (q.kind<>'CATIA_INSTALLATION' OR (
     public.dct_journey_is_catia(c.slug,b.name)
     AND NOT EXISTS(SELECT 1 FROM public.dct_catia_preferences f WHERE f.student_id=q.student_id AND f.response='KNOWN')
     AND (now() AT TIME ZONE 'Asia/Kolkata')::time >= time '19:00'
     AND (now() AT TIME ZONE 'Asia/Kolkata')::time < time '19:30'
   ))
 ORDER BY q.due_at,q.student_id,q.kind
 LIMIT LEAST(GREATEST(COALESCE(p_limit,20),0),100);
$$;

CREATE OR REPLACE FUNCTION public.dct_journey_claim(p_student_id text,p_kind text,p_destination text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE n integer;
BEGIN
 UPDATE public.dct_student_journey_queue q SET status='RESERVED',claimed_at=now()
 WHERE q.student_id=p_student_id AND q.kind=p_kind AND q.destination=p_destination AND q.status='QUEUED'
 AND EXISTS(SELECT 1 FROM public.dct_journey_candidates(100) c WHERE c.student_id=q.student_id AND c.kind=q.kind AND c.destination=q.destination);
 GET DIAGNOSTICS n=ROW_COUNT;
 RETURN n=1;
END;
$$;

-- Internal-only functions. The existing onboarding RPC retains its existing ACL.
REVOKE ALL ON FUNCTION public.dct_student_onboarding_can_activate(text),
 public.dct_journey_is_catia(text,text),public.dct_journey_enqueue(text),
 public.dct_journey_consent_trigger(),public.dct_journey_enrollment_trigger(),
 public.dct_journey_candidates(integer),public.dct_journey_claim(text,text,text)
 FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dct_student_onboarding_can_activate(text),
 public.dct_journey_candidates(integer),public.dct_journey_claim(text,text,text) TO service_role;

COMMIT;
