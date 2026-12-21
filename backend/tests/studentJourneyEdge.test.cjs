const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { stripTypeScriptTypes } = require('node:module');
if (typeof stripTypeScriptTypes !== 'function') {
  test('student journey Edge Function mocks require Node 22.13+', { skip: true }, () => {});
  return;
}
const source = fs.readFileSync(path.join(__dirname,'../../supabase/functions/dct-student-journey/index.ts'),'utf8');
const js = stripTypeScriptTypes(source.replace(/^import .*;\n/, ''));
const student = { student_id:'test-student', destination:'+919876543210', student_name:'Test Student', kind:'CAREER_PROFILE' };

function harness({env={}, candidates=[student], claim=true, provider={success:'true'}, status=200, failFetch=false}={}) {
  const calls={rpc:[],fetch:[],updates:[]};
  const settings={DCT_NOTIFICATION_SECRET:'not-a-real-secret',DCT_STUDENT_JOURNEY_ENABLED:'true',
    AISENSY_API_KEY:'fake-key',DCT_CAREER_PROFILE_PARAMS:'["student_name"]',...env};
  const db={
    rpc(name,args) {calls.rpc.push({name,args});return {abortSignal:async()=>({data:name==='dct_journey_candidates'?candidates:claim,error:null})};},
    from(table) {assert.equal(table,'dct_student_journey_queue');return {update(value) {
      const filters={};calls.updates.push({value,filters});const chain={eq(key,v){filters[key]=v;return chain;},abortSignal:async()=>({error:null})};return chain;
    }};}
  };
  let handler;
  vm.runInNewContext(js,{
    Deno:{env:{get:k=>settings[k]},serve:h=>{handler=h;}},
    createClient:()=>db, Request,Response,AbortSignal,console,Date,
    fetch:async(url,opts)=>{calls.fetch.push({url,body:JSON.parse(opts.body)});if(failFetch)throw new Error('timeout');return new Response(JSON.stringify(provider),{status});}
  });
  return {calls,run:async(action,secret='not-a-real-secret')=>{
    const r=await handler(new Request('https://example.invalid',{method:'POST',headers:{'x-dct-secret':secret},body:JSON.stringify({action})}));
    return {status:r.status,body:await r.json()};
  }};
}
test('unauthorized and disabled runs cannot send or claim',async()=>{
 const h=harness({env:{DCT_STUDENT_JOURNEY_ENABLED:'false'}});
 assert.equal((await h.run('run','wrong')).status,401);
 assert.equal((await h.run('run')).body.sent,0);
 assert.equal(h.calls.rpc.length,0);assert.equal(h.calls.fetch.length,0);
});
test('preview does not claim or send',async()=>{
 const h=harness(); assert.equal((await h.run('preview')).body.career_profile,1);
 assert.equal(h.calls.rpc.length,1);assert.equal(h.calls.fetch.length,0);
});
test('career variables and international E.164 preserved, acceptance not delivery',async()=>{
 const h=harness({candidates:[{...student,destination:'+447911123456'}]});
 const r=await h.run('run');assert.equal(r.body.accepted,1);
 assert.equal(h.calls.fetch[0].body.campaignName,'DCT_CAREER_PROFILE');
 assert.deepEqual(h.calls.fetch[0].body.templateParams,['Test Student']);
 assert.equal(h.calls.fetch[0].body.destination,'+447911123456');
 assert.equal(h.calls.updates[0].value.status,'ACCEPTED');
 assert.equal(h.calls.updates[0].filters.status,'RESERVED');
});
test('installation has zero variables and uses confirmed campaign',async()=>{
 const h=harness({candidates:[{...student,kind:'CATIA_INSTALLATION'}]});
 await h.run('run');
 assert.equal(h.calls.fetch[0].body.campaignName,'DCT_CATIA_INSTALLATION_CHECK');
 assert.deepEqual(h.calls.fetch[0].body.templateParams,[]);
});
test('claim rejection never sends',async()=>{
 const h=harness({claim:false});assert.equal((await h.run('run')).body.skipped,1);assert.equal(h.calls.fetch.length,0);
});
test('invalid config does not reserve or send',async()=>{
 const h=harness({env:{DCT_CAREER_PROFILE_PARAMS:'["unknown"]'}});
 assert.equal((await h.run('run')).status,500);assert.equal(h.calls.rpc.length,1);assert.equal(h.calls.fetch.length,0);
});
test('unknown/failed provider outcomes are never auto-retried',async()=>{
 for(const opts of [{failFetch:true},{provider:{success:'false'}},{provider:{},status:200}]){
  const h=harness(opts);const r=await h.run('run');
  assert.equal(r.body.needs_review,1);assert.equal(h.calls.fetch.length,1);
  assert.equal(h.calls.updates[0].value.status,'NEEDS_REVIEW');
 }
});
