import test from "node:test";
import assert from "node:assert/strict";
import { matchesStudentSearch } from "../src/utils/studentSearch.mjs";

test("normalizes Indian phone formatting and preserves text search", () => {
  const student = { name: "Sample Student", email: "sample@example.test", phone: "+91 98765 43210" };
  for (const q of ["9876543210", "9876 543 210", "+91 98765-43210", "Sample", "sample@example.test"]) {
    assert.equal(matchesStudentSearch(student, q), true, q);
  }
  for (const q of ["9876500000", "another", "sample 987"]) assert.equal(matchesStudentSearch(student, q), false, q);
});
test("matches formatted international numbers", () => {
  const student = { phone: "+971 50 123 4567", international_profile: { country_code: "AE" } };
  assert.equal(matchesStudentSearch(student, "+971501234567"), true);
  assert.equal(matchesStudentSearch(student, "50-123-4567"), true);
  assert.equal(matchesStudentSearch(student, "+91 5012345678"), false);
});
