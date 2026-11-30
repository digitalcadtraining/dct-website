const test=require('node:test');
const assert=require('node:assert/strict');
const {indianDestination,whatsappPolicy}=require('../src/utils/whatsappAdminPolicy');
const student={phone:'9876543210',is_active:true};
const dest='+919876543210';
const policy=(over={})=>whatsappPolicy({student,eligible:true,...over});
test('existing sender formats only; no international or ambiguous legacy formats',()=>{
 for(const phone of ['9876543210','919876543210',dest])assert.equal(indianDestination({phone}),dest);
 for(const phone of ['98765 43210','09876543210','1234567890','+60123456789'])assert.equal(indianDestination({phone}),null);
 assert.equal(indianDestination({...student,international_profile:{country_code:'MY'}}),null);
});
test('eligible nonactivated student can be activated or queued',()=>{const p=policy();assert.equal(p.can_activate,true);assert.equal(p.can_queue,true);});
test('active consent is not duplicated and can be deactivated',()=>{const p=policy({consent:{destination:dest,revoked_at:null}});assert.equal(p.status,'ACTIVE');assert.equal(p.can_activate,false);assert.equal(p.can_queue,false);assert.equal(p.can_deactivate,true);});
test('opt-outs block manual activation and new invitations',()=>{for(const over of [{consent:{destination:dest,revoked_at:new Date()}},{invitation:{destination:dest,status:'DECLINED'}}]){const p=policy(over);assert.equal(p.status,'STOPPED');assert.equal(p.can_activate,false);assert.equal(p.can_queue,false);}});
test('invalid, international, duplicate, inactive and ineligible records blocked',()=>{for(const over of [{student:{...student,phone:'123'}},{student:{...student,international_profile:{country_code:'MY'}}},{conflict:true},{student:{...student,is_active:false}},{eligible:false}]){const p=policy(over);assert.equal(p.can_activate,false);assert.equal(p.can_queue,false);}});
test('existing invitation cannot be queued twice',()=>{for(const status of ['QUEUED','RESERVED','ACCEPTED','NEEDS_REVIEW','CANCELLED'])assert.equal(policy({invitation:{destination:dest,status}}).can_queue,false);});
test('corrected number requires fresh consent, not inherited consent',()=>{const p=policy({consent:{destination:'+919876543211',revoked_at:new Date()}});assert.equal(p.status,'NUMBER_CHANGED');assert.equal(p.can_activate,true);assert.equal(p.can_queue,false);});

test('database-validated international destinations enable the same controls',()=>{
 for(const [country,destination] of [['MY','+60123456789'],['ID','+6281234567890']]){
   const p=policy({student:{...student,international_profile:{country_code:country}},destination});
   assert.equal(p.destination,destination);assert.equal(p.can_activate,true);assert.equal(p.can_queue,true);
 }
});
test('international opt-out and conflict still block both actions',()=>{
 const destination='+60123456789';
 for(const extra of [{conflict:true},{consent:{destination,revoked_at:new Date()}},{invitation:{destination,status:'DECLINED'}}]){
  const p=policy({destination,...extra});assert.equal(p.can_activate,false);assert.equal(p.can_queue,false);
 }
});
test('explicit null from database validator overrides legacy fallback',()=>{
 const p=policy({destination:null});assert.equal(p.status,'NUMBER_HOLD');assert.equal(p.can_activate,false);assert.equal(p.can_queue,false);
});
