export function resumeCatiaLesson(lessons = []) {
  const unlocked = (Array.isArray(lessons) ? lessons : []).filter(l => l.is_unlocked);
  return unlocked.find(l => !l.completed) || unlocked[unlocked.length - 1] || null;
}
export function catiaLoginDestination(from) {
  // Only the known protected CATIA page is allowed; normal login remains unchanged.
  if (from === "/student/prerequisites/catia-basics" || from === "/student/announcements" || (typeof from === "string" && /^\/student\/announcements\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(from))) return from;
  return "/student/courses";
}
