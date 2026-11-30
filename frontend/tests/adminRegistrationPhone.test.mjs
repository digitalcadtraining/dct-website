import {test} from "node:test";
import assert from "node:assert/strict";
import {normalizeAdminIndianPhone as normalize} from "../src/components/shared/adminRegistrationPhone.mjs";
test("same Indian number in supported formats",()=>{
  for(const raw of ["9876543210"," 98765 43210 ","+91 (0)98765-43210","919876543210","09876543210","0091 9876543210","91 0 9876543210"]) assert.equal(normalize(raw),"9876543210",raw);
});
test("reject invalid lengths, letters, wrong prefixes and extra digits",()=>{
  for(const raw of ["1234567890","987654321","98765432101","98765a43210","+60 123456789","+91+9876543210","91919876543210",null]) assert.equal(normalize(raw),null,String(raw));
});
test("two valid but different numbers do not match",()=>{
  assert.notEqual(normalize("9876543210"),normalize("9876543211"));
});
