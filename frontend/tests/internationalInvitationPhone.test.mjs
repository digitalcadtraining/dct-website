import {test} from 'node:test';
import assert from 'node:assert/strict';
import {confirmAdminInternationalPhone as confirm} from '../src/components/shared/adminRegistrationPhone.mjs';
test('preserves Mexican WhatsApp prefix and accepts formatting',()=>assert.equal(confirm('12220000000','+52 1 222 000 0000','+52'),true));
test('rejects wrong number, country or missing plus',()=>{for(const v of ['+52 2220000000','+60 12220000000','5212220000000',''])assert.equal(confirm('12220000000',v,'+52'),false)});
test('supports other countries without truncation',()=>assert.equal(confirm('81200000000','+62 81200000000','+62'),true));
