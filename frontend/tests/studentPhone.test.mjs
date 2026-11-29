import {test} from 'node:test';
import assert from 'node:assert/strict';
import {COUNTRIES,loginIdentifier} from '../src/components/shared/studentPhone.mjs';
test('India default, pasted numbers and leading zero',()=>{
 for(const s of ['9876543210','98765 43210','+91 98765-43210','919876543210','09876543210','0091 9876543210']) assert.equal(loginIdentifier(s,'IN'),'+919876543210',s);
});
test('International selector and explicit full number',()=>{
 assert.equal(loginIdentifier('012 345 6789','MY'),'+600123456789');
 assert.equal(loginIdentifier('+60 12 345 6789','IN'),'+60123456789');
 assert.equal(loginIdentifier('(202) 555-0123','US'),'+12025550123');
 assert.equal(loginIdentifier('8123 4567','SG'),'+6581234567');
});
test('Email is trimmed and case normalized',()=>assert.equal(loginIdentifier(' Student@Example.test ','IN'),'student@example.test'));
test('Bad input is rejected; 21 choices include all 20 international countries',()=>{
 for(const s of ['12345','98765abcd','name@','98765432101234'])assert.throws(()=>loginIdentifier(s,'IN'));
 assert.equal(COUNTRIES.length,21);
});
