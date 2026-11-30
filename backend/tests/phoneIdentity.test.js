const test=require('node:test');
const assert=require('node:assert/strict');
const {COUNTRIES}=require('../src/services/internationalStudent.service');
const {parsePhone,parseForCountry,storedIdentity,aliases,findIdentityUser,matchingUsers,requireIndianPhone,otpIdentity}=require('../src/utils/phoneIdentity');

test('Indian local, country code, spaces, dashes, parentheses, 0 and 00 resolve to one identity',()=>{
 for(const raw of ['9876543210',' 98765 43210 ','+91 98765-43210','919876543210','(09876543210)','00919876543210','+91 (0)98765 43210']){
  assert.equal(parsePhone(raw)?.full,'919876543210',raw);
  assert.equal(requireIndianPhone(raw),'9876543210',raw);
 }
});
test('Indian registration never silently truncates international or malformed input',()=>{
 for(const raw of ['+60 12 345 6789','12345','+91 12345 67890','+91987654321099','98765a43210',null])assert.throws(()=>requireIndianPhone(raw));
});
test('International phone parsing does not take last ten digits',()=>{
 for(const [country,raw,expected] of [['MY','012-345 6789','60123456789'],['GB','07700 900123','447700900123'],['US','(202) 555-0123','12025550123'],['SG','8123 4567','6581234567'],['AE','050 123 4567','971501234567']]){
  assert.equal(parseForCountry(raw,country)?.full,expected);
  assert.equal(parsePhone('+'+expected)?.full,expected);
  assert.equal(storedIdentity({phone:expected,international_profile:{country_code:country}})?.full,expected);
 }
});
test('Indian and foreign reset OTP keys are full identities; registration keys remain backward compatible',()=>{
 assert.equal(otpIdentity('+91 98765 43210','PASSWORD_RESET'),'919876543210');
 assert.equal(otpIdentity('+65 8123 4567','PASSWORD_RESET'),'6581234567');
 assert.equal(otpIdentity('+60 12 345 6789','PASSWORD_RESET'),'60123456789');
 assert.equal(otpIdentity('+91 98765 43210','STUDENT_REGISTER'),'9876543210');
});
test('Legacy stored representations use country context',()=>{
 assert.equal(storedIdentity({phone:' +91 98765-43210 '}).full,'919876543210');
 assert.equal(storedIdentity({phone:'600123456789',international_profile:{country_code:'MY'}}).full,'60123456789');
 assert.equal(storedIdentity({phone:'6581234567',international_profile:{country_code:'SG'}}).full,'6581234567');
 assert.equal(storedIdentity({phone:'6581234567'}).full,'916581234567');
 assert.ok(aliases(parsePhone('+60123456789')).includes('600123456789'));
});
function fakeDb(users) {return {$queryRaw:async(strings,list)=>users.filter(u=>list.includes(u.phone.replace(/[^0-9]/g,''))).map(u=>({id:u.id})),user:{findMany:async({where})=>users.filter(u=>where.id.in.includes(u.id)),findUnique:async({where})=>users.find(u=>u.email===where.email)||null}};}
test('Exact lookup works for stored whitespace and email; duplicate normalized records fail closed',async()=>{
 const users=[{id:'a',phone:'+91 98765-43210',email:'student@example.test'}];
 assert.equal((await findIdentityUser(fakeDb(users),'98765 43210')).id,'a');
 assert.equal((await findIdentityUser(fakeDb(users),' STUDENT@EXAMPLE.TEST ')).id,'a');
 assert.equal(await findIdentityUser(fakeDb([...users,{id:'b',phone:'9876543210'}]),'+919876543210'),null);
});
test('Equal-looking local and foreign digits never select the wrong country',async()=>{
 const users=[{id:'in',phone:'6581234567'},{id:'sg',phone:'+65 8123 4567',international_profile:{country_code:'SG'}}];
 assert.equal((await findIdentityUser(fakeDb(users),'+916581234567')).id,'in');
 assert.equal((await findIdentityUser(fakeDb(users),'+6581234567')).id,'sg');
 assert.equal((await matchingUsers(fakeDb(users),parsePhone('+6581234567'))).length,1);
});
test('All existing countries have a supported calling code and India is separately supported',()=>{
 assert.equal(COUNTRIES.length,20);
 for(const c of COUNTRIES)assert.ok(/^\+\d{1,3}$/.test(c.dial_code));
});

test('admin invitation requires matching independently confirmed Indian number',()=>{
 const {confirmIndianRegistrationPhone:confirm}=require('../src/utils/phoneIdentity');
 assert.equal(confirm('98765 43210','+91 98765-43210',true),'9876543210');
 assert.throws(()=>confirm('9876543210',undefined,true),/Both numbers must match/);
 assert.throws(()=>confirm('9876543210','9876543211',true),/Both numbers must match/);
 assert.throws(()=>confirm('9876543210','abc',false),/Both numbers must match/);
 assert.equal(confirm('9876543210',undefined,false),'9876543210');
});
