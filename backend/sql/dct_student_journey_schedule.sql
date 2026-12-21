-- Only run AFTER deployment of dct-student-journey and creation of these two
-- named Vault secrets via the Supabase Vault UI. Do not paste values here.
-- dct_journey_project_url = project URL, no trailing slash
-- dct_journey_notification_secret = existing DCT_NOTIFICATION_SECRET value
-- The new Edge Function has gateway JWT verification disabled and validates
-- its private x-dct-secret header itself. Existing function settings unchanged.
-- The worker is only invoked when at least one eligible message is due.
DO $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name='dct_journey_project_url')
 OR NOT EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name='dct_journey_notification_secret') THEN
  RAISE EXCEPTION 'Create the two named Vault secrets before scheduling';
 END IF;
END;
$$;
SELECT cron.schedule(
 'dct-student-journey-live',
 '*/5 * * * *',
 $job$
 SELECT net.http_post(
   url := rtrim((SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='dct_journey_project_url'),'/') || '/functions/v1/dct-student-journey',
   headers := jsonb_build_object('Content-Type','application/json','x-dct-secret',
     (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='dct_journey_notification_secret')),
   body := '{"action":"run"}'::jsonb,
   timeout_milliseconds := 90000
 ) WHERE EXISTS (SELECT 1 FROM public.dct_journey_candidates(1));
 $job$
);
