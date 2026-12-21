# DCT student journey: staged rollout

**Prepared, not deployed.** New enrollments only. Do not merge/deploy the Render
backend before applying the additive SQL. Do not enable the sender before the
single-number test, template review, and recorded student permission.

## 1. Backup and additive database changes

Save the current three Edge Function sources and SQL function definition
of `dct_onboarding_candidates()` privately. Back up the database. In Supabase
SQL Editor run `backend/sql/dct_student_journey.sql` once (transactional,
idempotent). The new settings row starts disabled and broader consent scope is
off. No historical backfill or countdown-related function/cron changes.

Read-only checks:

```sql
SELECT * FROM public.dct_student_journey_config;
SELECT public.dct_journey_is_catia('plastic-product-design','') AS plastic,
       public.dct_journey_is_catia('biw-product-design','') AS biw,
       public.dct_journey_is_catia('catia-basic','') AS catia,
       public.dct_journey_is_catia('cad-software-tools','CATIA V5 + NX') AS combo,
       public.dct_journey_is_catia('cad-software-tools','NX + SolidWorks') AS non_catia_combo,
       public.dct_journey_is_catia('nx-basic','') AS nx;
SELECT count(*) FROM public.dct_journey_candidates(20);
```

Expect disabled config, true/true/true/true/false/false, zero due candidates.
The SQL adds columns to pending_registrations for actual online invitation
permission; the matching Prisma migration is idempotent. Never mark old rows true.

## 2. Edge Functions (Supabase)

Deploy new function `dct-student-journey` using its index.ts in this branch.
Disable gateway JWT verification **only for the new function**; it authenticates
every call with the existing private DCT_NOTIFICATION_SECRET header. Do not
change JWT settings of existing functions.

New secrets (set through dashboard, never share API keys in chat):
- DCT_STUDENT_JOURNEY_ENABLED = false
- DCT_CAREER_PROFILE_PARAMS = exact JSON array of body-parameter tokens from
  the approved AiSensy career template. `[]` for none; `["student_name"]`
  if exactly one body variable is the name. If a body variable is the Google
  Form URL, use `"form_url"` in its actual position and set
  DCT_CAREER_FORM_URL to the published respondent URL. A fixed URL button
  needs no extra parameter. **Dynamic URL buttons, headers or other parameters
  must be verified against the campaign test payload before enabling.**
- Existing AISENSY_API_KEY, DCT_NOTIFICATION_SECRET, SUPABASE_URL and
  SUPABASE_SERVICE_ROLE_KEY are reused.

Installation campaign is configured with zero template variables, as shown in
the approved installation template screenshot. Verify the exact API Test
Campaign payload in AiSensy. Confirm both campaigns are Live and test both
on the owner's number before enabling.

Replace dct-whatsapp-consent's source with
`supabase/functions/dct-whatsapp-consent/index.ts` **after** SQL deployment.
Its existing secret header, test and stop behavior are preserved. The sole
eligibility gate is now the rollout-controlled function; countdown gate remains
unchanged. Keep existing dct-whatsapp-onboarding, except before supporting
international students replace `destination:s.destination.slice(1)` with
`destination:s.destination` (full E.164). Preserve its existing scheduler and
campaign. No change to dct-catia-reminders or dct-mission-live. No CATIA
reminder cron was present when reviewed; do not silently recreate it.

## 3. Git / Render / Hostinger

Review and cherry-pick the isolated branch commit after backing up local edits.
Run existing backend/frontend tests and build; generate Prisma client and
deploy Render only after the SQL migration succeeds. Deploy the built frontend
to Hostinger, not the entire source tree. The public enrollment form and admin
manual registration use one unchecked permission checkbox. No permission =
no invitation, but enrollment can proceed. Both payment and registration
logic are otherwise preserved. An online invitation is queued after verified
payment and exact account match; failures are logged and can be reviewed
without undoing payment. For an existing student without consent, use the
existing WhatsApp Updates modal to verify permission and queue an invitation.
A new enrollment for an already consenting student can queue the eligible new
journey without another invitation.

## 4. Isolated test (new confirmed enrollment with user's own number)

Set DCT_STUDENT_JOURNEY_ENABLED=true only once parameters are verified. In
SQL Editor, set the test destination to your own complete E.164 number,
then activate the test gate **before** creating a new paid test enrollment:

```sql
UPDATE public.dct_student_journey_config
SET enabled=true, activated_at=now(), test_destination='+91YOUR_TEST_NUMBER',
    allow_all_courses=false
WHERE id;
```

Replace the placeholder with the real number. It must be a uniquely registered
test number and new paid, upcoming Plastic enrollment (the original consent
eligibility stays in force). Remember to record one-invitation permission. Use
your own test account/number; do not alter a real student's enrollment for testing.

Create both named secrets in Supabase Vault and run
`backend/sql/dct_student_journey_schedule.sql`. It schedules a tiny due-queue
check each five minutes and invokes the new sender only if a message is due.
The existing 5-minute consent invitation cron, mission countdown cron and old
test cron remain unchanged. Alternatively invoke the new function securely
from the dashboard with POST, the private x-dct-secret header, and body
`{"action":"preview"}` (read-only) or `{"action":"run"}` (sends to eligible
test destination only). Do not paste secret values into chat.

Accept the initial consent on WhatsApp. Confirm career form arrives once
within five minutes. Submit the form and verify its private response sheet.
Check queued installation due time in IST (no student PII needed):

```sql
SELECT kind,status,due_at AT TIME ZONE 'Asia/Kolkata' AS due_ist,provider_status
FROM public.dct_student_journey_queue ORDER BY created_at DESC LIMIT 20;
```

Installation normally runs next day during 19:00–19:29 IST, and late consent
uses the next available 19:00 after enrollment. Missed checks wait until the
next window. CAREER_PROFILE is due as soon as eligible consent is saved.
Test each Sketcher reply and opt-out; never treat a URL click as a consent.
The queue records provider acceptance, not actual delivery. Verify delivery
in AiSensy. RESERVED/NEEDS_REVIEW are not automatically retried: review the
provider report before retrying manually.

## 5. Flow Builder reply sync (no extra campaigns)

The existing dct-catia-reminders endpoint supports action=reply even when its
sender is disabled. Add API Request to the corresponding quick reply nodes,
using the same already configured private consent header and registered
sender-number variable from your existing AiSensy consent API Request:
POST /functions/v1/dct-catia-reminders
x-dct-consent-secret: existing saved secret
Content-Type: application/json
JSON: {"action":"reply","phone":"<existing contact phone variable>","response":"KNOWN"}
Map Yes, Started -> STARTED; Not Started Yet -> SOON; Already Know CATIA -> KNOWN.
Only KNOWN suppresses old CATIA reminders; keep STOP opt-out separate. Preserve
normal student feedback even if the API call fails; review the response in AiSensy.
The database won't know AiSensy tags without these API calls. No new separate
campaign needed for immediate replies inside the active conversation window.

## 6. Production only after successful test

Review the approved consent invitation wording to ensure it covers onboarding
and all confirmed courses, not just Plastic countdowns. If it does not, update
the approved invitation before enabling broader eligibility. Once ready:

```sql
BEGIN;
UPDATE public.dct_student_journey_config SET enabled=false WHERE id;
UPDATE public.dct_student_journey_queue
SET status='CANCELLED',processed_at=now()
WHERE status='QUEUED'; -- only the isolated test queue exists at this stage
UPDATE public.dct_student_journey_config
SET enabled=true,activated_at=now(),test_destination=NULL,allow_all_courses=true
WHERE id;
COMMIT;
```

New enrollments thereafter only; no existing-student broadcast. Career Profile
is once per student; CATIA installation once per student for Plastic, BIW, CATIA
Basic, or mixed CAD batches identified as CATIA by their batch name. NX-only,
SolidWorks-only, unidentified mixed batches and free additional CAD access
enrollments are excluded from installation messages. Existing successful
consent is reused. Already known CATIA students are excluded from installation
checks. For a generic CAD package without a CATIA-specific batch name, the
installation check is intentionally skipped until tool enrollment is verified.

Emergency pause: set DCT_STUDENT_JOURNEY_ENABLED=false and
`UPDATE public.dct_student_journey_config SET enabled=false WHERE id;`.
This pauses only the new journey. To also restore the original invitation scope,
set allow_all_courses=false. Any request already in flight may still be delivered.
Do not delete message history or blindly resend failed/time-out submissions.
