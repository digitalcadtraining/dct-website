BEGIN;
CREATE TABLE IF NOT EXISTS public.dct_batch_announcements (
 id text PRIMARY KEY,
 batch_id text NOT NULL REFERENCES public.batches(id) ON DELETE RESTRICT,
 batch_name text NOT NULL,
 title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
 body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
 created_by text NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.dct_announcement_recipients (
 announcement_id text NOT NULL REFERENCES public.dct_batch_announcements(id) ON DELETE CASCADE,
 student_id text NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
 student_name text NOT NULL,
 opened_at timestamptz,
 acknowledged_at timestamptz,
 PRIMARY KEY (announcement_id,student_id),
 CHECK (acknowledged_at IS NULL OR opened_at IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS dct_announcements_batch_idx ON public.dct_batch_announcements(batch_id,created_at DESC);
CREATE INDEX IF NOT EXISTS dct_announcement_student_idx ON public.dct_announcement_recipients(student_id,announcement_id);
ALTER TABLE public.dct_batch_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dct_announcement_recipients ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.dct_batch_announcements,public.dct_announcement_recipients FROM anon, authenticated;
COMMIT;
