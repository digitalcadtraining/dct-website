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
