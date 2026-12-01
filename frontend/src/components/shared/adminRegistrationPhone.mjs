// Match the existing backend Indian phone parser without truncating digits.
export function normalizeAdminIndianPhone(value) {
  if (typeof value !== "string") return null;
  let s=value.trim().replace(/[\s().\-–—]/g,"");
  if (!/^\+?\d{5,17}$/.test(s)) return null;
  if (s.startsWith("00")) s="+"+s.slice(2);
  if (s.startsWith("+")) {
    if (!s.startsWith("+91")) return null;
    s=s.slice(3);
  } else if (!/^[6-9]\d{9}$/.test(s) && s.startsWith("91")) {
    s=s.slice(2);
  }
  if (/^0[6-9]\d{9}$/.test(s)) s=s.slice(1);
  return /^[6-9]\d{9}$/.test(s) ? s : null;
}

// Confirm against the displayed international country code and local number.
// Require the full +country number in the second field; never truncate it.
export function confirmAdminInternationalPhone(phone, confirmation, dialCode) {
  if (!/^\+\d{1,3}$/.test(dialCode || "")) return false;
  const local=String(phone || "").trim().replace(/[\s().\-–—]/g,"");
  const full=String(confirmation || "").trim().replace(/[\s().\-–—]/g,"");
  if (!/^\d{5,14}$/.test(local) || !/^\+\d{6,15}$/.test(full)) return false;
  return dialCode + local === full;
}
