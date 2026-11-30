// Match the existing mission/onboarding SQL's accepted stored formats exactly.
function indianDestination(student) {
  if (!student || student.international_profile) return null;
  const p=student.phone;
  if(typeof p!=='string') return null;
  if(/^[6-9]\d{9}$/.test(p)) return '+91'+p;
  if(/^91[6-9]\d{9}$/.test(p)) return '+'+p;
  if(/^\+91[6-9]\d{9}$/.test(p)) return p;
  return null;
}
// Production supplies the canonical destination from the shared database validator.
function whatsappPolicy({student,eligible,consent,invitation,conflict=false,destination=indianDestination(student)}) {
  const active=!!(consent&&destination&&consent.destination===destination&&!consent.revoked_at);
  const stopped=!!((consent?.revoked_at&&consent.destination===destination)||
    (invitation?.status==='DECLINED'&&invitation.destination===destination));
  const ready=!!(destination&&eligible&&student.is_active&&!conflict);
  const status=!destination?'NUMBER_HOLD':conflict?'NUMBER_CONFLICT':active?'ACTIVE':
    stopped?'STOPPED':consent&&consent.destination!==destination?'NUMBER_CHANGED':'NOT_ACTIVATED';
  // A previous opt-out must be reversed by a fresh student YES, not an admin override.
  return {destination,status,eligible:Boolean(eligible),can_activate:ready&&!active&&!stopped,
    can_queue:ready&&!active&&!stopped&&!consent&&!invitation,
    can_deactivate:active||Boolean(consent&&!consent.revoked_at)||Boolean(invitation&&['QUEUED','RESERVED'].includes(invitation.status)),
    invitation_status:invitation?.status||null,
    consented_at:consent?.consented_at||null,
    consent_source:consent?.consent_source||null,
    revoked_at:consent?.revoked_at||null};
}
module.exports={indianDestination,whatsappPolicy};
