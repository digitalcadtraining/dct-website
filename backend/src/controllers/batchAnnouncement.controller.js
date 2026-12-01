const {prisma}=require("../config/db");
const {success,error}=require("../utils/response");
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const validBatch=s=>typeof s==="string"&&s.length>0&&s.length<=128;
async function audience(db,batchId) {
 return db.$queryRaw`SELECT DISTINCT u.id AS student_id,u.name AS student_name
 FROM public.enrollments e JOIN public.users u ON u.id=e.student_id
 WHERE e.batch_id=${batchId} AND e.payment_status::text='PAID'
 AND u.role::text='STUDENT' AND u.is_active=true AND u.is_verified=true
 ORDER BY u.name,u.id`;
}
async function batches(req,res,next){
 try{
 const rows=await prisma.$queryRaw`SELECT b.id,b.name,b.start_date,b.status::text AS status,c.name AS course_name
 FROM public.batches b JOIN public.courses c ON c.id=b.course_id
 WHERE b.status::text IN ('UPCOMING','ACTIVE','COMPLETED') ORDER BY b.start_date DESC,b.id`;
 return success(res,200,"Batches",rows);
 }catch(e){next(e)}
}
async function preview(req,res,next){
 try{
 if(!validBatch(req.params.batchId))return error(res,400,"Invalid batch.");
 const batch=await prisma.batch.findUnique({where:{id:req.params.batchId},select:{id:true,name:true,status:true}});
 if(!batch||!['UPCOMING','ACTIVE','COMPLETED'].includes(batch.status))return error(res,404,"Batch unavailable.");
 const rows=await audience(prisma,batch.id);
 return success(res,200,"Portal audience",{batch_id:batch.id,batch_name:batch.name,total:rows.length,students:rows});
 }catch(e){next(e)}
}
async function publish(req,res,next){
 try{
 const {id,batch_id,title,body,expected_count}=req.body||{};
 if(typeof id!=="string"||!uuid.test(id)||!validBatch(batch_id)||typeof title!=="string"||typeof body!=="string"||!title.trim()||title.trim().length>120||!body.trim()||body.trim().length>4000||!Number.isSafeInteger(expected_count)||expected_count<1)return error(res,400,"Invalid announcement. Preview a nonempty audience first.");
 const result=await prisma.$transaction(async tx=>{
 const [existing]=await tx.$queryRaw`SELECT id,batch_id,title,body,created_by FROM public.dct_batch_announcements WHERE id=${id}`;
 if(existing){
 if(existing.created_by!==req.user.id||existing.batch_id!==batch_id||existing.title!==title.trim()||existing.body!==body.trim())return {status:409,message:"Request ID already used. Start a new announcement."};
 return {id,duplicate:true};
 }
 const batch=await tx.batch.findUnique({where:{id:batch_id},select:{id:true,name:true,status:true}});
 if(!batch||!['UPCOMING','ACTIVE','COMPLETED'].includes(batch.status))return {status:404,message:"Batch unavailable."};
 const rows=await audience(tx,batch_id);
 if(rows.length!==expected_count)return {status:409,message:"Audience changed. Preview again before publishing."};
 await tx.$executeRaw`INSERT INTO public.dct_batch_announcements(id,batch_id,batch_name,title,body,created_by) VALUES (${id},${batch_id},${batch.name},${title.trim()},${body.trim()},${req.user.id})`;
 await tx.$executeRaw`INSERT INTO public.dct_announcement_recipients(announcement_id,student_id,student_name)
 SELECT ${id},r.student_id,r.student_name FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS r(student_id text,student_name text)`;
 return {id,total:rows.length,duplicate:false};
 },{isolationLevel:"Serializable"});
 if(result.status)return error(res,result.status,result.message);
 return success(res,result.duplicate?200:201,"Portal announcement published. WhatsApp not sent.",result);
 }catch(e){if(e.code==="P2034"||e.code==="P2002"||e.meta?.code==="23505"||e.meta?.code==="40001")return error(res,409,"Concurrent request. Refresh history or retry the same announcement.");next(e)}
}
async function history(req,res,next){
 try{
 const rows=await prisma.$queryRaw`SELECT a.id,a.batch_id,a.batch_name,a.title,a.created_at,
 count(r.student_id)::int AS total,count(r.opened_at)::int AS opened,count(r.acknowledged_at)::int AS acknowledged
 FROM public.dct_batch_announcements a LEFT JOIN public.dct_announcement_recipients r ON r.announcement_id=a.id
 GROUP BY a.id ORDER BY a.created_at DESC,a.id LIMIT 100`;
 return success(res,200,"Announcement history",rows);
 }catch(e){next(e)}
}
async function report(req,res,next){
 try{
 const [a]=await prisma.$queryRaw`SELECT id,batch_id,batch_name,title,body,created_at FROM public.dct_batch_announcements WHERE id=${req.params.id}`;
 if(!a)return error(res,404,"Announcement not found.");
 const rows=await prisma.$queryRaw`SELECT student_id,student_name,opened_at,acknowledged_at FROM public.dct_announcement_recipients WHERE announcement_id=${a.id} ORDER BY student_name,student_id`;
 return success(res,200,"Announcement report",{...a,students:rows,whatsapp_status:"NOT_SENT"});
 }catch(e){next(e)}
}
async function studentList(req,res,next){
 try{
 const rows=await prisma.$queryRaw`SELECT a.id,a.batch_name,a.title,a.created_at,r.opened_at,r.acknowledged_at FROM public.dct_announcement_recipients r JOIN public.dct_batch_announcements a ON a.id=r.announcement_id WHERE r.student_id=${req.user.id} ORDER BY a.created_at DESC,a.id`;
 return success(res,200,"Your announcements",rows);
 }catch(e){next(e)}
}
async function studentOpen(req,res,next){
 try{
 const result=await prisma.$transaction(async tx=>{
 const [r]=await tx.$queryRaw`UPDATE public.dct_announcement_recipients SET opened_at=coalesce(opened_at,now()) WHERE announcement_id=${req.params.id} AND student_id=${req.user.id} RETURNING opened_at,acknowledged_at`;
 if(!r)return null;
 const [a]=await tx.$queryRaw`SELECT id,batch_name,title,body,created_at FROM public.dct_batch_announcements WHERE id=${req.params.id}`;
 return {...a,...r};
 });
 if(!result)return error(res,404,"Announcement not available.");
 return success(res,200,"Announcement opened",result);
 }catch(e){next(e)}
}
async function studentAck(req,res,next){
 try{
 const [r]=await prisma.$queryRaw`UPDATE public.dct_announcement_recipients SET acknowledged_at=coalesce(acknowledged_at,now()) WHERE announcement_id=${req.params.id} AND student_id=${req.user.id} AND opened_at IS NOT NULL RETURNING acknowledged_at`;
 if(!r)return error(res,404,"Open your announcement first.");
 return success(res,200,"Acknowledged",r);
 }catch(e){next(e)}
}
module.exports={batches,preview,publish,history,report,studentList,studentOpen,studentAck};
