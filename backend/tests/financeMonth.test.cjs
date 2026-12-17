const test = require("node:test");
const assert = require("node:assert/strict");
const { monthBounds } = require("../src/utils/financeMonth");
test("IST month boundary, year rollover and leap year", () => {
  assert.equal(monthBounds("2026-12").start.toISOString(), "2026-11-30T18:30:00.000Z");
  assert.equal(monthBounds("2026-12").end.toISOString(), "2026-12-31T18:30:00.000Z");
  assert.equal(monthBounds("2027-01").start.toISOString(), "2026-12-31T18:30:00.000Z");
  assert.equal(monthBounds("2028-02").end.toISOString(), "2028-02-29T18:30:00.000Z");
  for (const v of ["2026-13", "2026-00", "", ["2026-12"], undefined]) assert.equal(monthBounds(v), null);
});
