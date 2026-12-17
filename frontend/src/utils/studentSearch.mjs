export function matchesStudentSearch(student, value) {
  const query = String(value || "").trim().toLowerCase();
  if (!query) return true;
  const text = [student?.name, student?.email, student?.phone]
    .filter(Boolean).join(" ").toLowerCase();
  if (text.includes(query)) return true;
  if (!/^[+\d\s().-]+$/.test(query)) return false;
  let input = query.replace(/\D/g, "");
  let phone = String(student?.phone || "").replace(/\D/g, "");
  if (!input || !phone) return false;
  const country = student?.international_profile?.country_code || "IN";
  if (country === "IN") {
    if (input.length === 12 && input.startsWith("91")) input = input.slice(2);
    if (phone.length === 12 && phone.startsWith("91")) phone = phone.slice(2);
  }
  return phone.includes(input);
}
