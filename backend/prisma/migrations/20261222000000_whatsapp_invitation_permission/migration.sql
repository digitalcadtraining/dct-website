-- Optional, explicit permission collected during OTP-verified online registration.
ALTER TABLE public.pending_registrations
  ADD COLUMN IF NOT EXISTS whatsapp_invitation_permission boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS whatsapp_permission_at timestamp(3);
