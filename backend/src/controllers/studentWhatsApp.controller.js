const {prisma}=require('../config/db');
const {success,error}=require('../utils/response');
const {parseForCountry,matchingUsers}=require('../utils/phoneIdentity');
const {whatsappPolicy}=require('../utils/whatsappAdminPolicy');

async function inspect(db,id) {
  const student=await db.user.findFirst({where:{id,role:'STUDENT'},select:{id:true,name:true,phone:true,is_active:true,international_profile:{select:{country_code:true,dial_code:true}}}});
  if(!student)return null;
  const [canonical]=await db.$queryRaw`SELECT public.dct_whatsapp_destination(${student.phone}::text,${student.international_profile?.country_code??null}::text,${student.international_profile?.dial_code??null}::text) AS destination`;
  const destination=canonical?.destination??null;
  const [eligibility,consents,invitations]=await Promise.all([
    db.$queryRaw`SELECT public.dct_student_onboarding_can_activate(${id}::text) AS eligible`,
    db.$queryRaw`SELECT destination, consented_at, consent_source, revoked_at FROM public.dct_whatsapp_consent WHERE student_id=${id}`,
    db.$queryRaw`SELECT destination,status FROM public.dct_whatsapp_onboarding WHERE student_id=${id}`
  ]);
  let conflict=false;
  if(destination){
    const identity=parseForCountry(destination,student.international_profile?.country_code||'IN');
    const [users,otherConsent,otherQueue]=await Promise.all([
      matchingUsers(db,identity),
      db.$queryRaw`SELECT student_id FROM public.dct_whatsapp_consent WHERE destination=${destination} AND student_id<>${id} LIMIT 1`,
      db.$queryRaw`SELECT student_id FROM public.dct_whatsapp_onboarding WHERE destination=${destination} AND student_id<>${id} LIMIT 1`
    ]);
    conflict=users.length!==1||users[0].id!==id||otherConsent.length>0||otherQueue.length>0;
  }
  return {student_name:student.name,student_id:id,registered_phone:student.phone,international:Boolean(student.international_profile),
    country_code:student.international_profile?.country_code||'IN',
    ...whatsappPolicy({student,destination,eligible:eligibility[0]?.eligible,consent:consents[0],invitation:invitations[0],conflict})};
}
async function getStudentWhatsApp(req,res,next){
  try{
    const data=await inspect(prisma,req.params.id);
    return data?success(res,200,'WhatsApp status loaded.',data):error(res,404,'Student not found.');
  }catch(e){next(e);}
}
async function updateStudentWhatsApp(req,res,next){
  const body=req.body||{};
  const {action,destination,permission_verified,permission_source}=body;
  const sources=new Set(['WHATSAPP_REPLY','ADMISSION_CONVERSATION','SIGNED_CONSENT','PHONE_CONVERSATION']);
  if(!['activate','queue','deactivate'].includes(action))return error(res,400,'Invalid WhatsApp action.');
  if(action!=='deactivate'&&(permission_verified!==true||!sources.has(permission_source)))return error(res,400,'Confirm the student’s permission and select the source.');
  try{
    const id=req.params.id;
    const result=await prisma.$transaction(async tx=>{
      // Serialize concurrent admin operations and profile edits for this student.
      const lock=await tx.$queryRaw`SELECT id FROM public.users WHERE id=${id} AND role='STUDENT' FOR UPDATE`;
      if(!lock.length)return {status:404,message:'Student not found.'};
      const current=await inspect(tx,id);
      if(!current||destination!==current.destination)return {status:409,message:'Student number changed. Refresh and verify again.'};
      if(action==='activate'){
        if(current.status==='ACTIVE')return {data:current,message:'Already activated.'};
        if(!current.can_activate)return {status:409,message:'Activation blocked. Check number, enrollment or opt-out status.'};
        const source='Admin verified recurring WhatsApp consent ('+permission_source+'); admin '+req.user.id;
        // Conditional update prevents replacing a concurrent STOP on the same number.
        const changed=await tx.$executeRaw`INSERT INTO public.dct_whatsapp_consent AS c (student_id,destination,consent_source,consented_at,revoked_at) VALUES (${id},${destination},${source},now(),NULL) ON CONFLICT(student_id) DO UPDATE SET destination=EXCLUDED.destination,consent_source=EXCLUDED.consent_source,consented_at=EXCLUDED.consented_at,revoked_at=NULL WHERE c.destination<>EXCLUDED.destination OR c.revoked_at IS NULL`;
        if(!changed)return {status:409,message:'Student opted out. A fresh YES from the student is required.'};
        await tx.$executeRaw`UPDATE public.dct_whatsapp_onboarding SET status='CANCELLED',processed_at=now() WHERE student_id=${id} AND status='QUEUED'`;
      }else if(action==='queue'){
        if(!current.can_queue)return {status:409,message:'Invitation blocked: check existing invitation, consent, phone or enrollment.'};
        const source='Admin verified permission for one invitation ('+permission_source+')';
        const changed=await tx.$executeRaw`INSERT INTO public.dct_whatsapp_onboarding (student_id,destination,permission_by,permission_source) VALUES (${id},${destination},${req.user.id},${source}) ON CONFLICT DO NOTHING`;
        if(!changed)return {status:409,message:'An invitation already exists. Refresh to view status.'};
      }else{
        if(!current.can_deactivate)return {status:409,message:'There are no active updates or pending invitations to stop.'};
        await tx.$executeRaw`UPDATE public.dct_whatsapp_consent SET revoked_at=now() WHERE student_id=${id} AND revoked_at IS NULL`;
        await tx.$executeRaw`UPDATE public.dct_whatsapp_onboarding SET status='DECLINED',processed_at=now() WHERE student_id=${id} AND status<>'DECLINED'`;
      }
      return {data:await inspect(tx,id),message:action==='activate'?'WhatsApp updates activated.':action==='queue'?'Invitation queued.':'WhatsApp updates stopped.'};
    },{isolationLevel:'Serializable'});
    return result.status?error(res,result.status,result.message):success(res,200,result.message,result.data);
  }catch(e){
    if(['P2002','P2034'].includes(e.code)||e.meta?.code==='23505'||e.meta?.code==='40001')return error(res,409,'Another change occurred or the number is already linked. Refresh and retry.');
    return next(e);
  }
}
module.exports={getStudentWhatsApp,updateStudentWhatsApp};

