const { COUNTRIES } = require('../services/internationalStudent.service');
const codes = new Set(['91', ...COUNTRIES.map(c => c.dial_code.slice(1))]);
const dialCodes = [...codes].sort((a,b) => b.length-a.length);
// Only remove national trunk zero for countries that use it. Never drop arbitrary digits.
const trunk = new Set(['44','60','61','971','966','49','33','27','234','63','62','81','66','64']);
function clean(value) {
  if (typeof value !== 'string') return null;
  const s = value.trim().replace(/[\s().\-–—]/g, '');
  if (!/^\+?\d{5,17}$/.test(s)) return null;
  return s.startsWith('00') ? '+' + s.slice(2) : s;
}
function nationalToFull(dial, national) {
  if (dial === '91') {
    if (/^0[6-9]\d{9}$/.test(national)) national = national.slice(1);
    return /^[6-9]\d{9}$/.test(national) ? dial + national : null;
  }
  if (trunk.has(dial) && national.startsWith('0')) national = national.slice(1);
  if (!/^[1-9]\d{4,13}$/.test(national) || dial.length + national.length > 15) return null;
  if (dial === '1' && !/^[2-9]\d{2}[2-9]\d{6}$/.test(national)) return null;
  if (['65','974'].includes(dial) && national.length !== 8) return null;
  return dial + national;
}
function parseFull(digits) {
  const dial = dialCodes.find(c => digits.startsWith(c));
  if (!dial) return null;
  const full = nationalToFull(dial, digits.slice(dial.length));
  return full ? { full, dial, storage: dial === '91' ? full.slice(2) : full } : null;
}
function parsePhone(value) {
  const s = clean(value);
  if (!s) return null;
  if (s.startsWith('+')) return parseFull(s.slice(1));
  // Backward compatible Indian local numbers, then explicitly recognizable full numbers.
  const ind = nationalToFull('91', s);
  if (ind) return { full: ind, dial:'91', storage:ind.slice(2) };
  return parseFull(s);
}
function parseForCountry(value, countryCode='IN', {stored=false}={}) {
  const country = String(countryCode || 'IN').toUpperCase();
  const dial = country === 'IN' ? '91' : COUNTRIES.find(c => c.code === country)?.dial_code.slice(1);
  const s = clean(value);
  if (!dial || !s) return null;
  let full;
  if (s.startsWith('+')) {
    if (!s.slice(1).startsWith(dial)) return null;
    full = nationalToFull(dial,s.slice(1+dial.length));
  } else if (stored && dial !== '91') {
    if (!s.startsWith(dial)) return null;
    full = nationalToFull(dial,s.slice(dial.length));
  } else if (dial === '91') {
    full = nationalToFull(dial,s) || (s.startsWith(dial) ? nationalToFull(dial,s.slice(dial.length)) : null);
  } else {
    full = nationalToFull(dial,s);
  }
  return full ? {full,dial,storage:dial==='91'?full.slice(2):full} : null;
}
function aliases(identity) {
  const n=identity.full.slice(identity.dial.length);
  const a=[identity.full,'00'+identity.full];
  if(identity.dial==='91') a.push(n,'0'+n,'910'+n,'00910'+n);
  else if(trunk.has(identity.dial)) a.push(identity.dial+'0'+n,'00'+identity.dial+'0'+n);
  return [...new Set(a)];
}
function storedIdentity(user) {
  return parseForCountry(user.phone,user.international_profile?.country_code||'IN',{stored:true});
}
// Lookup exact normalized identity, never a last-10-digit or fuzzy match.
// The expression fallback handles already-stored spaces, +, dashes and parentheses.
async function matchingUsers(db, identity) {
  if (!identity) return [];
  const ids = await db.$queryRaw`SELECT id FROM public.users WHERE regexp_replace(phone, '[^0-9]', '', 'g') = ANY(${aliases(identity)}::text[])`;
  if (!ids.length) return [];
  const users=await db.user.findMany({where:{id:{in:ids.map(r=>r.id)}},include:{international_profile:true}});
  return users.filter(u=>storedIdentity(u)?.full===identity.full);
}
async function findIdentityUser(db, input) {
  if(typeof input !== 'string') return null;
  const s=input.trim();
  if(s.includes('@')) return db.user.findUnique({where:{email:s.toLowerCase()},include:{international_profile:true}});
  const matches=await matchingUsers(db,parsePhone(s));
  // Fail closed if legacy aliases identify multiple accounts.
  return matches.length===1?matches[0]:null;
}
function invalidPhone() { const e=new Error('Enter a valid phone number with the correct country code.'); e.statusCode=400; return e; }
function requireIndianPhone(value) { const p=parseForCountry(value,'IN'); if(!p) throw invalidPhone(); return p.storage; }
function otpIdentity(phone,purpose) {
  if(purpose==='PASSWORD_RESET') {const p=parsePhone(phone); if(!p) throw invalidPhone(); return p.full;}
  return requireIndianPhone(phone);
}
// Confirmation is mandatory for automated invitations. Older admin clients may
// register without it, but cannot queue invitations without matching confirmation.
function confirmIndianRegistrationPhone(phone, confirmation, invitationRequested=false) {
  const normalized=requireIndianPhone(phone);
  if (confirmation === undefined && !invitationRequested) return normalized;
  if (typeof confirmation !== 'string' || parseForCountry(confirmation,'IN')?.storage !== normalized) {
    const e=new Error('Re-enter the student’s registered WhatsApp number. Both numbers must match.');
    e.statusCode=400;
    throw e;
  }
  return normalized;
}
// International registration receives a local number, but confirmation must include
// the explicit country code. Never infer consent from registration alone.
function confirmInternationalRegistrationPhone(identity, country, confirmation, invitationRequested=false) {
  if (!invitationRequested) return identity.storage;
  const raw=clean(confirmation);
  if (!raw?.startsWith('+') || parseForCountry(raw,country)?.full !== identity.full) {
    const e=new Error('Re-enter the student’s full international WhatsApp number, including + and country code. Both numbers must match.');
    e.statusCode=400;
    throw e;
  }
  return identity.storage;
}
module.exports={confirmInternationalRegistrationPhone,parsePhone,parseForCountry,storedIdentity,aliases,matchingUsers,findIdentityUser,requireIndianPhone,otpIdentity,confirmIndianRegistrationPhone};
