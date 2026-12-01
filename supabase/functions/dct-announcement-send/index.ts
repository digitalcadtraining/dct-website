// Independent sender. Requires existing Supabase secrets, no browser API key.
const env=(key:string)=>Deno.env.get(key)||"";
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json"}});
async function db(path:string,init:RequestInit={}){
 const key=env("SUPABASE_SERVICE_ROLE_KEY");
 const res=await fetch(env("SUPABASE_URL")+"/rest/v1/"+path,{...init,headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",...init.headers},signal:AbortSignal.timeout(15000)});
 if(!res.ok)throw new Error("Database request failed: "+res.status);
 return res.status===204?null:await res.json();
}
const rpc=(name:string,body:unknown)=>db("rpc/"+name,{method:"POST",body:JSON.stringify(body)});
type Job={announcement_id:string;student_id:string;destination:string;student_name:string;batch_name:string;title:string};
async function finish(job:Job,fields:Record<string,unknown>){
 const params=new URLSearchParams({announcement_id:"eq."+job.announcement_id,student_id:"eq."+job.student_id,status:"eq.RESERVED"});
 const rows=await db("dct_announcement_whatsapp_queue?"+params,{method:"PATCH",headers:{Prefer:"return=representation"},body:JSON.stringify({...fields,processed_at:new Date().toISOString()})});
 if(!Array.isArray(rows)||rows.length!==1)throw new Error("Reservation no longer available");
}
Deno.serve(async(req)=>{
 if(req.method!=="POST")return json({success:false},405);
 const secret=env("DCT_NOTIFICATION_SECRET");
 if(!secret||req.headers.get("x-dct-secret")!==secret)return json({success:false},401);
 try{
 const body=await req.json();
 const enabled=env("DCT_ANNOUNCEMENTS_ENABLED")==="true";
 const allowBulk=env("DCT_ANNOUNCEMENTS_ALLOW_BULK")==="true";
 const testDestination=env("DCT_ANNOUNCEMENTS_TEST_DESTINATION");
 if(body.action==="preview")return json({success:true,mode:"preview",enabled,allow_bulk:allowBulk,test_destination_configured:/^\+[1-9]\d{5,14}$/.test(testDestination),whatsapp_sent:false});
 if(body.action!=="run")return json({success:false,message:"Unknown action"},400);
 if(!enabled)return json({success:true,enabled:false,whatsapp_sent:false});
 if(!allowBulk&&!/^\+[1-9]\d{5,14}$/.test(testDestination))return json({success:false,message:"Configure test destination"},400);
 const apiKey=env("AISENSY_API_KEY"),campaign=env("AISENSY_ANNOUNCEMENT_CAMPAIGN");
 if(!apiKey||campaign!=="DCT_BATCH_ANNOUNCEMENT")return json({success:false,message:"Missing announcement campaign configuration"},500);
 const jobs:Job[]=await rpc("dct_announcement_claim",{p_allow_bulk:allowBulk,p_test_destination:testDestination});
 let accepted=0,skipped=0,needsReview=0,logErrors=0;
 await Promise.all(jobs.map(async(job)=>{
  let outcome:Record<string,unknown>={status:"NEEDS_REVIEW",reason:"Request outcome not confirmed"};
  try{
   const candidates=await rpc("dct_announcement_whatsapp_candidates",{p_announcement_id:job.announcement_id});
   const current=candidates.find((c:{student_id:string})=>c.student_id===job.student_id);
   if(!current||current.eligibility!=="ELIGIBLE"||current.destination!==job.destination){
    outcome={status:"SKIPPED",reason:"Eligibility or destination changed"};
   }else{
    const response=await fetch("https://backend.aisensy.com/campaign/t1/api/v2",{method:"POST",headers:{"Content-Type":"application/json"},signal:AbortSignal.timeout(10000),body:JSON.stringify({
     apiKey,campaignName:campaign,destination:job.destination,userName:job.student_name,
     templateParams:[job.batch_name,job.title],source:"DCT Smart Announcements",media:{},
     buttons:[{type:"button",sub_type:"url",index:0,parameters:[{type:"text",text:job.announcement_id}]}],
     carouselCards:[],location:{},attributes:{},paramsFallbackValue:{FirstName:"user"}
    })});
    const result=await response.json().catch(()=>null);
    const id=result?.submitted_message_id;
    if(response.ok&&typeof id==="string"&&id.length>0&&id.length<=200){
     outcome={status:"API_ACCEPTED",provider_message_id:id,provider_http_status:response.status,reason:null};
    }else outcome={status:"NEEDS_REVIEW",provider_http_status:response.status,reason:"Provider acceptance not confirmed"};
   }
  }catch(_){/* Uncertain outcomes are never retried automatically. */}
  try{
   await finish(job,outcome);
   if(outcome.status==="API_ACCEPTED")accepted++;else if(outcome.status==="SKIPPED")skipped++;else needsReview++;
  }catch(_){logErrors++}
 }));
 return json({success:true,claimed:jobs.length,accepted,skipped,needs_review:needsReview,log_errors:logErrors});
 }catch(_){return json({success:false,message:"Announcement sender failed; inspect queue before retrying"},500)}
});
