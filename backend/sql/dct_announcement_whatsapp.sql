BEGIN;
CREATE TABLE IF NOT EXISTS public.dct_announcement_whatsapp_queue (
 announcement_id text NOT NULL,
 student_id text NOT NULL,
 destination text NOT NULL CHECK (destination ~ '^\+[1-9][0-9]{5,14}$'),
 queued_by text NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
 is_test boolean NOT NULL DEFAULT false,
 status text NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED','RESERVED','API_ACCEPTED','NEEDS_REVIEW','SKIPPED')),
 queued_at timestamptz NOT NULL DEFAULT now(),
 reserved_at timestamptz,
 processed_at timestamptz,
 provider_message_id text UNIQUE,
 provider_http_status int,
 reason text,
 PRIMARY KEY(announcement_id,student_id),
 UNIQUE(announcement_id,destination),
 FOREIGN KEY(announcement_id,student_id) REFERENCES public.dct_announcement_recipients(announcement_id,student_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS dct_announcement_queue_pending_idx ON public.dct_announcement_whatsapp_queue(status,queued_at);
ALTER TABLE public.dct_announcement_whatsapp_queue ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.dct_announcement_whatsapp_queue FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE ON public.dct_announcement_whatsapp_queue TO service_role;
-- Current enrollment, canonical number and valid recurring consent, not just the original snapshot.
CREATE OR REPLACE FUNCTION public.dct_announcement_whatsapp_candidates(p_announcement_id text)
RETURNS TABLE(student_id text,destination text,eligibility text)
LANGUAGE sql STABLE SET search_path=public,pg_temp AS $fn$
 SELECT r.student_id, d.destination,
 CASE WHEN NOT u.is_active OR NOT u.is_verified OR u.role::text<>'STUDENT' THEN 'ACCOUNT_INACTIVE'
 WHEN NOT EXISTS(SELECT 1 FROM public.enrollments e WHERE e.student_id=r.student_id AND e.batch_id=a.batch_id AND e.payment_status::text='PAID') THEN 'NOT_CURRENTLY_ENROLLED'
 WHEN d.destination IS NULL THEN 'INVALID_NUMBER'
 WHEN NOT EXISTS(SELECT 1 FROM public.dct_whatsapp_consent w WHERE w.student_id=r.student_id AND w.destination=d.destination AND w.revoked_at IS NULL) THEN 'NO_ACTIVE_CONSENT'
 WHEN EXISTS(SELECT 1 FROM public.users other LEFT JOIN public.student_international_profiles oi ON oi.student_id=other.id
 WHERE other.id<>u.id AND other.role::text='STUDENT' AND public.dct_whatsapp_destination(other.phone,oi.country_code,oi.dial_code)=d.destination) THEN 'DUPLICATE_NUMBER'
 WHEN EXISTS(SELECT 1 FROM public.dct_whatsapp_consent w WHERE w.student_id<>r.student_id AND w.destination=d.destination AND w.revoked_at IS NULL) THEN 'DUPLICATE_NUMBER'
 ELSE 'ELIGIBLE' END
 FROM public.dct_announcement_recipients r
 JOIN public.dct_batch_announcements a ON a.id=r.announcement_id
 JOIN public.users u ON u.id=r.student_id
 LEFT JOIN public.student_international_profiles i ON i.student_id=u.id
 CROSS JOIN LATERAL (SELECT public.dct_whatsapp_destination(u.phone,i.country_code,i.dial_code) AS destination) d
 WHERE r.announcement_id=p_announcement_id;
$fn$;
REVOKE ALL ON FUNCTION public.dct_announcement_whatsapp_candidates(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.dct_announcement_whatsapp_candidates(text) TO service_role;
CREATE OR REPLACE FUNCTION public.dct_announcement_claim(p_allow_bulk boolean,p_test_destination text)
RETURNS TABLE(announcement_id text,student_id text,destination text,student_name text,batch_name text,title text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $fn$
BEGIN
 -- No automatic resends of uncertain requests, and no stale announcements sent later.
 UPDATE public.dct_announcement_whatsapp_queue q SET status='NEEDS_REVIEW',reason='Reservation expired; verify provider before any resend',processed_at=now()
 WHERE q.status='RESERVED' AND q.reserved_at<now()-interval '15 minutes';
 UPDATE public.dct_announcement_whatsapp_queue q SET status='SKIPPED',reason='Queue expired before sending',processed_at=now()
 WHERE q.status='QUEUED' AND q.queued_at<now()-interval '24 hours';
 RETURN QUERY
 WITH selected AS (
 SELECT q.announcement_id,q.student_id FROM public.dct_announcement_whatsapp_queue q
 WHERE q.status='QUEUED' AND (p_allow_bulk OR (q.is_test AND q.destination=p_test_destination))
 ORDER BY q.queued_at,q.announcement_id,q.student_id LIMIT 10 FOR UPDATE SKIP LOCKED
 ), claimed AS (
 UPDATE public.dct_announcement_whatsapp_queue q SET status='RESERVED',reserved_at=now()
 FROM selected s WHERE q.announcement_id=s.announcement_id AND q.student_id=s.student_id
 RETURNING q.announcement_id,q.student_id,q.destination
 )
 SELECT c.announcement_id,c.student_id,c.destination,r.student_name,a.batch_name,a.title
 FROM claimed c JOIN public.dct_announcement_recipients r ON r.announcement_id=c.announcement_id AND r.student_id=c.student_id
 JOIN public.dct_batch_announcements a ON a.id=c.announcement_id;
END;
$fn$;
REVOKE ALL ON FUNCTION public.dct_announcement_claim(boolean,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.dct_announcement_claim(boolean,text) TO service_role;
COMMIT;
