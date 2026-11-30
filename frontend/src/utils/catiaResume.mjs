export function resumeCatiaLesson(lessons = []) {
  const unlocked = (Array.isArray(lessons) ? lessons : []).filter(l => l.is_unlocked);
  return unlocked.find(l => !l.completed) || unlocked[unlocked.length - 1] || null;
}
export function catiaLoginDestination(from) {
  // Only the known protected CATIA page is allowed; normal login remains unchanged.
  return from === "/student/prerequisites/catia-basics" ? from : "/student/courses";
}
