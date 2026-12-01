const {createHash}=require("node:crypto");
const {prisma}=require("../config/db");
const {success,error}=require("../utils/response");
const CAMPAIGN="DCT_BATCH_WHATSAPP_UPDATE";
const MAX_RECIPIENTS=100;
const validId=s=>typeof s==="string"&&s.length>0&&s.length<=128;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const canonical=/^\+[1-9][0-9]{5,14}$/;
function settings(){
 const mode=process.env.DCT_BATCH_WHATSAPP_MODE||"off";
 const test=process.env.DCT_BATCH_WHATSAPP_TEST_DESTINATION||"";
 const key=process.env.AISENSY_API_KEY||"";
 return {mode,test,key,ready:!!key&&(mode==="live"||(mode==="test"&&canonical.test(test)))};
}
async function batchInfo(db,id){
 const b=await db.batch.findUnique({where:{id},select:{id:true,name:true,status:true}});
 return b&&["UPCOMING","ACTIVE","COMPLETED"].includes(b.status)?b:null;
}
async function audience(db,batchId){
 return db.$queryRaw`SELECT u.id AS student_id,u.name AS student_name,d.destination,
 CASE WHEN NOT u.is_active OR NOT u.is_verified THEN 'INACTIVE_OR_UNVERIFIED'
 WHEN d.destination IS NULL THEN 'INVALID_NUMBER'
 WHEN NOT EXISTS(SELECT 1 FROM public.dct_whatsapp_consent w WHERE w.student_id=u.id AND w.destination=d.destination AND w.revoked_at IS NULL) THEN 'NO_ACTIVE_CONSENT'
 WHEN EXISTS(SELECT 1 FROM public.users o LEFT JOIN public.student_international_profiles oi ON oi.student_id=o.id WHERE o.id<>u.id AND o.role::text='STUDENT' AND public.dct_whatsapp_destination(o.phone,oi.country_code,oi.dial_code)=d.destination) THEN 'DUPLICATE_NUMBER'
 WHEN EXISTS(SELECT 1 FROM public.dct_whatsapp_consent w WHERE w.student_id<>u.id AND w.destination=d.destination AND w.revoked_at IS NULL) THEN 'DUPLICATE_NUMBER'
 ELSE 'ELIGIBLE' END AS eligibility
 FROM public.enrollments e JOIN public.users u ON u.id=e.student_id
 LEFT JOIN public.student_international_profiles i ON i.student_id=u.id
 CROSS JOIN LATERAL (SELECT public.dct_whatsapp_destination(u.phone,i.country_code,i.dial_code) AS destination) d
 WHERE e.batch_id=${batchId} AND e.payment_status::text='PAID' AND u.role::text='STUDENT' ORDER BY u.id`;
}
function targets(rows,cfg){return rows.filter(r=>r.eligibility==="ELIGIBLE"&&canonical.test(r.destination||"")&&(cfg.mode==="live"||(cfg.mode==="test"&&r.destination===cfg.test)))}
function signature(batchId,rows,cfg){
 return createHash("sha256").update(JSON.stringify([batchId,cfg.mode,rows.map(r=>[r.student_id,r.destination])])).digest("hex");
}
function counts(rows){return rows.reduce((a,r)=>{a[r.eligibility]=(a[r.eligibility]||0)+1;return a},{})}
async function preview(req,res,next){
 try{
 if(!validId(req.params.id))return error(res,400,"Invalid batch.");
 const batch=await batchInfo(prisma,req.params.id);
 if(!batch)return error(res,404,"Batch unavailable.");
 const cfg=settings(),rows=await audience(prisma,batch.id),selected=targets(rows,cfg);
 return success(res,200,"WhatsApp audience",{batch_name:batch.name,campaign:CAMPAIGN,mode:cfg.mode,enabled:cfg.ready,total:rows.length,eligible:rows.filter(r=>r.eligibility==="ELIGIBLE").length,selected:selected.length,exclusions:counts(rows),signature:signature(batch.id,selected,cfg),students:rows.map(r=>({name:r.student_name,status:r.eligibility,selected:selected.some(s=>s.student_id===r.student_id)}))});
 }catch(e){next(e)}
}
async function report(db,runId){
 const rows=await db.$queryRaw`SELECT student_name,status,provider_message_id,reason FROM public.dct_batch_whatsapp_log WHERE run_id=${runId} ORDER BY student_name`;
 return {run_id:runId,total:rows.length,accepted:rows.filter(r=>r.status==="API_ACCEPTED").length,needs_review:rows.filter(r=>r.status==="NEEDS_REVIEW"||r.status==="RESERVED").length,skipped:rows.filter(r=>r.status==="SKIPPED").length,students:rows};
}
async function send(req,res,next){
 try{
 const id=req.params.id,{run_id,signature:expected}=req.body||{};
 if(!validId(id)||typeof run_id!=="string"||!uuid.test(run_id)||typeof expected!=="string")return error(res,400,"Preview the audience first.");
 const cfg=settings();
 if(!cfg.ready)return error(res,503,"Batch WhatsApp sending is disabled or not configured.");
 const result=await prisma.$transaction(async tx=>{
 // Serialize reservations for this batch, not external network calls.
 await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${"dct-batch-whatsapp:"+id}))`;
 const [old]=await tx.$queryRaw`SELECT batch_id,sent_by FROM public.dct_batch_whatsapp_log WHERE run_id=${run_id} LIMIT 1`;
 if(old)return old.batch_id===id&&old.sent_by===req.user.id?{existing:true}:{status:409,message:"Request ID already used."};
 const batch=await batchInfo(tx,id);
 if(!batch)return {status:404,message:"Batch unavailable."};
 const rows=targets(await audience(tx,id),cfg);
 if(signature(id,rows,cfg)!==expected)return {status:409,message:"Audience changed. Open the button again to preview."};
 if(!rows.length||rows.length>MAX_RECIPIENTS)return {status:400,message:"No eligible recipients, or more than 100 in this batch. No messages sent."};
 const [recent]=await tx.$queryRaw`SELECT run_id FROM public.dct_batch_whatsapp_log WHERE batch_id=${id} AND created_at>now()-interval '2 minutes' LIMIT 1`;
 if(recent)return {status:409,message:"A send was recently started for this batch. Check the previous result before sending again."};
 await tx.$executeRaw`INSERT INTO public.dct_batch_whatsapp_log(run_id,batch_id,batch_name,student_id,student_name,destination,sent_by,mode,campaign_name)
 SELECT ${run_id},${id},${batch.name},r.student_id,r.student_name,r.destination,${req.user.id},${cfg.mode},${CAMPAIGN}
 FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS r(student_id text,student_name text,destination text)`;
 return {batch,rows};
 },{timeout:15000});
 if(result.status)return error(res,result.status,result.message);
 if(result.existing)return success(res,200,"Existing send report; not resent.",await report(prisma,run_id));
 // Ten concurrent calls maximum. Re-check eligibility before each group.
 for(let i=0;i<result.rows.length;i+=10){
 const group=result.rows.slice(i,i+10);
 let latest;
 try{latest=new Map((await audience(prisma,id)).map(r=>[r.student_id,r]));}catch(_){latest=null;}
 await Promise.all(group.map(async r=>{
 let status="NEEDS_REVIEW",providerId=null,httpStatus=null,reason="Provider acceptance not confirmed";
 try{
 const current=latest?.get(r.student_id);
 if(!latest){reason="Eligibility could not be rechecked; not sent";status="SKIPPED";}
 else if(!current||current.eligibility!=="ELIGIBLE"||current.destination!==r.destination){status="SKIPPED";reason="Enrollment or WhatsApp consent changed";}
 else {
 const response=await fetch("https://backend.aisensy.com/campaign/t1/api/v2",{method:"POST",headers:{"Content-Type":"application/json"},signal:AbortSignal.timeout(8000),body:JSON.stringify({apiKey:cfg.key,campaignName:CAMPAIGN,destination:r.destination,userName:r.student_name,templateParams:[result.batch.name,"Important Training Update"],source:"DCT batch "+id+" / "+run_id,media:{},buttons:[],carouselCards:[],location:{},attributes:{}})});
 httpStatus=response.status;const body=await response.json().catch(()=>null);
 if(response.ok&&typeof body?.submitted_message_id==="string"&&body.submitted_message_id.length>0){status="API_ACCEPTED";providerId=body.submitted_message_id;reason=null;}
 }
 }catch(_){reason="Request outcome uncertain; do not automatically resend";}
 try{await prisma.$executeRaw`UPDATE public.dct_batch_whatsapp_log SET status=${status},provider_message_id=${providerId},provider_http_status=${httpStatus},reason=${reason},processed_at=now() WHERE run_id=${run_id} AND student_id=${r.student_id} AND status='RESERVED'`;}catch(_){/* Reserved rows remain visible for manual review. */}
 }));
 }
 return success(res,200,"Campaign requests processed; delivery is not confirmed.",await report(prisma,run_id));
 }catch(e){if(e.code==="P2002"||e.meta?.code==="23505")return error(res,409,"Duplicate send request; check report.");next(e)}
}
async function latest(req,res,next){
 try{
 if(!validId(req.params.id))return error(res,400,"Invalid batch.");
 const [r]=await prisma.$queryRaw`SELECT run_id,created_at,mode FROM public.dct_batch_whatsapp_log WHERE batch_id=${req.params.id} ORDER BY created_at DESC,run_id DESC LIMIT 1`;
 return success(res,200,"Latest send report",r?{...await report(prisma,r.run_id),created_at:r.created_at,mode:r.mode}:null);
 }catch(e){next(e)}
}
module.exports={preview,send,latest};
