BEGIN;
-- Only a send receipt log; no message contents or student portal announcements.
CREATE TABLE IF NOT EXISTS public.dct_batch_whatsapp_log (
 run_id text NOT NULL,
 batch_id text NOT NULL,
 batch_name text NOT NULL,
 student_id text NOT NULL,
 student_name text NOT NULL,
 destination text NOT NULL CHECK(destination ~ '^\+[1-9][0-9]{5,14}$'),
 sent_by text NOT NULL,
 mode text NOT NULL CHECK(mode IN ('test','live')),
 campaign_name text NOT NULL,
 status text NOT NULL DEFAULT 'RESERVED' CHECK(status IN ('RESERVED','API_ACCEPTED','NEEDS_REVIEW','SKIPPED')),
 provider_message_id text,
 provider_http_status int,
 reason text,
 created_at timestamptz NOT NULL DEFAULT now(),
 processed_at timestamptz,
 PRIMARY KEY(run_id,student_id),
 UNIQUE(run_id,destination)
);
CREATE INDEX IF NOT EXISTS dct_batch_whatsapp_log_batch_idx ON public.dct_batch_whatsapp_log(batch_id,created_at DESC);
ALTER TABLE public.dct_batch_whatsapp_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.dct_batch_whatsapp_log FROM PUBLIC,anon,authenticated;
COMMIT;
