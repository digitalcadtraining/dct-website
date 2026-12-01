const {test}=require('node:test');
const assert=require('node:assert/strict');
const {parseForCountry,confirmInternationalRegistrationPhone:confirm}=require('../src/utils/phoneIdentity');
test('Mexico invitation requires exact full confirmation',()=>{
 const id=parseForCountry('12220000000','MX');
 assert.equal(confirm(id,'MX','+52 1 222 000 0000',true),'5212220000000');
 for(const bad of ['+522220000000','+6012220000000','5212220000000',undefined])assert.throws(()=>confirm(id,'MX',bad,true),{statusCode:400});
 assert.equal(confirm(id,'MX',undefined,false),'5212220000000');
});
